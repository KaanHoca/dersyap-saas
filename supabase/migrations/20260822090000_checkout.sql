-- =============================================================================
-- Satın alma (checkout): siparişler ve kalemler
-- =============================================================================
-- Ödeme entegrasyonu henüz yok; sipariş "paid" olarak kaydedilir (taklit).
-- Fiyatlar SUNUCUDA hesaplanır (istemciye güvenilmez). KDV %20 sabit.
-- checkout_complete atomiktir: sipariş + kalemler + plan/eklenti uygulama +
-- modül aktivasyonu tek işlemde.
-- =============================================================================

create table public.orders (
  id            uuid primary key default public.uuid_generate_v7(),
  tenant_id     uuid not null references public.tenants(id) on delete cascade,
  order_no      text not null,
  plan_code     text references public.plans(code),
  billing_cycle text not null default 'monthly',
  status        text not null default 'paid',
  subtotal      numeric(12,2) not null default 0,
  tax_rate      numeric(5,4) not null default 0.20,
  tax_amount    numeric(12,2) not null default 0,
  total         numeric(12,2) not null default 0,
  currency      text not null default 'TRY',
  billing       jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  paid_at       timestamptz,
  created_by    uuid references auth.users(id) on delete set null,
  constraint orders_cycle_valid check (billing_cycle in ('monthly','yearly')),
  constraint orders_status_valid check (status in ('pending','paid','cancelled','refunded')),
  constraint orders_no_unique unique (tenant_id, order_no)
);
create index orders_tenant_idx on public.orders (tenant_id, created_at desc);

create table public.order_items (
  id         uuid primary key default public.uuid_generate_v7(),
  order_id   uuid not null references public.orders(id) on delete cascade,
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  kind       text not null,
  code       text,
  name       text not null,
  unit_price numeric(12,2) not null default 0,
  quantity   integer not null default 1,
  line_total numeric(12,2) not null default 0,
  constraint order_items_kind_valid check (kind in ('plan','addon'))
);
create index order_items_order_idx on public.order_items (order_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Görüntüleme: modül yönetimi yetkisi olanlar (satın alanlar). Yazma yalnız RPC.
create policy orders_select on public.orders
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'core.module.manage')));
create policy order_items_select on public.order_items
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'core.module.manage')));

grant select on public.orders to authenticated;
grant select on public.order_items to authenticated;

-- -----------------------------------------------------------------------------
-- checkout_complete: siparişi oluştur ve uygula (ödeme taklit)
-- -----------------------------------------------------------------------------
create or replace function public.checkout_complete(
  p_tenant_id uuid,
  p_plan_code text,
  p_cycle text,
  p_addons text[],
  p_billing jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan          public.plans%rowtype;
  v_plan_price    numeric(12,2);
  v_subtotal      numeric(12,2) := 0;
  v_tax_rate      numeric(5,4) := 0.20;
  v_seq           integer;
  v_order_no      text;
  v_order_id      uuid;
  v_addon         record;
  v_addon_price   numeric(12,2);
begin
  if not (select private.has_permission(p_tenant_id, 'core.module.manage')) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;
  if p_cycle not in ('monthly','yearly') then
    raise exception 'Geçersiz fatura dönemi.' using errcode = '22023';
  end if;

  select * into v_plan from public.plans where code = p_plan_code and is_active;
  if not found then
    raise exception 'Geçersiz plan: %', p_plan_code using errcode = '22023';
  end if;

  -- Plan fiyatı (yıllık yoksa aylık*10 varsayılır)
  v_plan_price := case when p_cycle = 'yearly'
                       then coalesce(v_plan.yearly_price, v_plan.monthly_price * 10)
                       else v_plan.monthly_price end;
  v_subtotal := v_plan_price;

  -- Sipariş numarası (kiracı bazlı sıralı)
  select count(*) + 1 into v_seq from public.orders where tenant_id = p_tenant_id;
  v_order_no := 'SIP-' || to_char(now(), 'YYMMDD') || '-' || lpad(v_seq::text, 4, '0');

  insert into public.orders (tenant_id, order_no, plan_code, billing_cycle, status, tax_rate, currency, billing, paid_at, created_by)
  values (p_tenant_id, v_order_no, p_plan_code, p_cycle, 'paid', v_tax_rate,
          (select currency from public.tenants where id = p_tenant_id),
          coalesce(p_billing, '{}'::jsonb), now(), (select auth.uid()))
  returning id into v_order_id;

  -- Plan kalemi
  insert into public.order_items (order_id, tenant_id, kind, code, name, unit_price, quantity, line_total)
  values (v_order_id, p_tenant_id, 'plan', v_plan.code, v_plan.name, v_plan_price, 1, v_plan_price);

  -- Eklenti kalemleri: yalnız gerçek eklenti, aktif ve plana dahil OLMAYANLAR
  for v_addon in
    select m.code, m.name, m.monthly_price
    from public.modules m
    where m.code = any(coalesce(p_addons, '{}'))
      and m.is_addon and m.is_active
      and not exists (
        select 1 from public.plan_modules pm
        where pm.plan_code = p_plan_code and pm.module_code = m.code
      )
  loop
    v_addon_price := case when p_cycle = 'yearly' then v_addon.monthly_price * 10 else v_addon.monthly_price end;
    v_subtotal := v_subtotal + v_addon_price;
    insert into public.order_items (order_id, tenant_id, kind, code, name, unit_price, quantity, line_total)
    values (v_order_id, p_tenant_id, 'addon', v_addon.code, v_addon.name, v_addon_price, 1, v_addon_price);
    -- Eklentiyi kiracıya tanımla
    insert into public.tenant_addons (tenant_id, module_code)
    values (p_tenant_id, v_addon.code)
    on conflict (tenant_id, module_code) do nothing;
  end loop;

  -- Sipariş toplamlarını yaz
  update public.orders
  set subtotal = v_subtotal,
      tax_amount = round(v_subtotal * v_tax_rate, 2),
      total = round(v_subtotal * (1 + v_tax_rate), 2)
  where id = v_order_id;

  -- Planı uygula ve aboneliği aktifleştir
  update public.tenants set plan_code = p_plan_code, status = 'active' where id = p_tenant_id;

  -- Hak edilen modülleri etkinleştir, hak edilmeyenleri kapat (senkron)
  insert into public.tenant_modules (tenant_id, module_code, is_enabled)
  select p_tenant_id, em.code, true from private.entitled_modules(p_tenant_id) as em(code)
  on conflict (tenant_id, module_code) do update set is_enabled = true, updated_at = now();
  perform public.reconcile_tenant_modules(p_tenant_id);

  return jsonb_build_object(
    'order_id', v_order_id,
    'order_no', v_order_no,
    'subtotal', v_subtotal,
    'tax_amount', round(v_subtotal * v_tax_rate, 2),
    'total', round(v_subtotal * (1 + v_tax_rate), 2)
  );
end;
$$;

revoke execute on function public.checkout_complete(uuid, text, text, text[], jsonb) from public, anon;
grant execute on function public.checkout_complete(uuid, text, text, text[], jsonb) to authenticated;
