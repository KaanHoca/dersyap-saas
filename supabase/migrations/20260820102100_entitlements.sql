-- =============================================================================
-- DersYap — Entitlement (hak) katmanı: planlar, eklentiler, limitler
-- =============================================================================
-- Amaç: müşterinin modül havuzundan seçtiği içeriğe göre erişim ve (ileride)
-- fiyat üretmek. Katmanlar:
--   plans / plan_modules  → taban planlar ve kapsadıkları modüller
--   modules.is_addon      → ayrı satılabilen eklenti modüller ve fiyatları
--   tenants.plan_code     → kiracının planı
--   tenant_addons         → kiracının satın aldığı ekstra modüller
--   entitled_modules()    → kiracının hakkı olan modül kümesi
--
-- Ödeme henüz yok: trial'da tüm modüller açık (tam denemeli); trial sonrası
-- erişim plan + eklentilerle sınırlanır. Faturalama geldiğinde eklenti açma
-- işlemi ödemeye bağlanacak; mekanizma şimdiden hazır.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Planlar (platform kataloğu)
-- -----------------------------------------------------------------------------
create table public.plans (
  code           text primary key,
  name           text not null,
  description    text,
  monthly_price  numeric(10,2) not null default 0,
  yearly_price   numeric(10,2),
  -- Boyut limitleri (null = sınırsız). Fiyatın "boyuta göre" ayağı.
  max_students   integer,
  max_branches   integer,
  max_staff      integer,
  is_active      boolean not null default true,
  -- Self-serviste seçilebilir mi (sales-only planlar gizlenir).
  is_public      boolean not null default true,
  sort_order     integer not null default 0,
  created_at     timestamptz not null default now()
);

comment on table public.plans is
  'Taban abonelik planları. plan_modules ile kapsam, tenants.plan_code ile atama.';

create table public.plan_modules (
  plan_code    text not null references public.plans(code) on delete cascade,
  module_code  text not null references public.modules(code) on delete cascade,
  primary key (plan_code, module_code)
);
create index plan_modules_module_idx on public.plan_modules (module_code);

-- -----------------------------------------------------------------------------
-- Modüllere eklenti/fiyat bilgisi
-- -----------------------------------------------------------------------------
alter table public.modules
  add column is_addon boolean not null default false,
  add column monthly_price numeric(10,2) not null default 0;

comment on column public.modules.is_addon is
  'Plana dahil olmasa da ayrı satın alınabilen eklenti modül mü.';

-- -----------------------------------------------------------------------------
-- Kiracının planı ve eklentileri
-- -----------------------------------------------------------------------------
alter table public.tenants
  add column plan_code text references public.plans(code);

create table public.tenant_addons (
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  module_code  text not null references public.modules(code) on delete cascade,
  added_at     timestamptz not null default now(),
  primary key (tenant_id, module_code)
);
create index tenant_addons_module_idx on public.tenant_addons (module_code);

-- -----------------------------------------------------------------------------
-- Hak çözümü: kiracının erişebileceği modül kümesi
-- -----------------------------------------------------------------------------
-- Trial'da her aktif modül açık (tam deneme). Aksi halde: çekirdek + planın
-- modülleri + kiracının eklentileri + hepsinin bağımlılıkları (recursive).
create or replace function private.entitled_modules(p_tenant_id uuid)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  with recursive tenant as (
    select status, plan_code from public.tenants where id = p_tenant_id
  ),
  base as (
    -- Trial: hepsi
    select m.code
    from public.modules m, tenant t
    where t.status = 'trial' and m.is_active
    union
    -- Çekirdek her zaman
    select m.code from public.modules m where m.is_core and m.is_active
    union
    -- Planın modülleri (trial değilse)
    select pm.module_code
    from public.plan_modules pm, tenant t
    where t.status <> 'trial' and pm.plan_code = t.plan_code
    union
    -- Kiracının eklentileri (trial değilse)
    select ta.module_code
    from public.tenant_addons ta, tenant t
    where t.status <> 'trial' and ta.tenant_id = p_tenant_id
  ),
  -- Bağımlılıkları da ekle (recursive: bir modül açıksa gereksinimleri de açık)
  expanded as (
    select code from base
    union
    select dep
    from expanded e
    join public.modules m on m.code = e.code
    cross join lateral unnest(m.depends_on) as dep
  )
  select distinct code from expanded;
$$;

grant execute on function private.entitled_modules(uuid) to authenticated;

-- Bir modül kiracıya hak edilmiş mi?
create or replace function private.is_module_entitled(p_tenant_id uuid, p_module text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from private.entitled_modules(p_tenant_id) c where c = p_module);
$$;
grant execute on function private.is_module_entitled(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Uzlaştırma: hak edilmeyen aktivasyonları kapat
-- -----------------------------------------------------------------------------
-- Plan değişince ya da trial bitince, artık hak edilmeyen modüllerin
-- aktivasyonunu (tenant_modules.is_enabled) kapatır. Çekirdek korunur.
create or replace function public.reconcile_tenant_modules(p_tenant_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.has_permission(p_tenant_id, 'core.module.manage')) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;
  update public.tenant_modules tm
  set is_enabled = false, updated_at = now()
  where tm.tenant_id = p_tenant_id
    and tm.is_enabled
    and tm.module_code not in (select private.entitled_modules(p_tenant_id));
end;
$$;
revoke execute on function public.reconcile_tenant_modules(uuid) from public, anon;
grant execute on function public.reconcile_tenant_modules(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.plans enable row level security;
alter table public.plan_modules enable row level security;
alter table public.tenant_addons enable row level security;

-- Planlar herkese görünür (fiyat sayfası, marketplace).
create policy plans_read on public.plans for select to authenticated using (is_active);
create policy plan_modules_read on public.plan_modules for select to authenticated using (true);

-- Kiracı kendi eklentilerini görür; yönetim core.module.manage ile.
create policy tenant_addons_select on public.tenant_addons
  for select to authenticated
  using (tenant_id in (select private.current_tenant_ids()));
create policy tenant_addons_write on public.tenant_addons
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'core.module.manage')))
  with check ((select private.has_permission(tenant_id, 'core.module.manage')));

grant select on public.plans, public.plan_modules to authenticated;
grant select, insert, update, delete on public.tenant_addons to authenticated;
