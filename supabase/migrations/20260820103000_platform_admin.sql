-- =============================================================================
-- Platform (süper-admin) yönetim katmanı
-- =============================================================================
-- DersYap ekibinin kiracılar-arası yönetim erişimi. private.platform_admins ve
-- private.is_platform_admin() çekirdekte tanımlı; burada bunların üzerine
-- güvenli RPC'ler kuruyoruz. Panel bu RPC'leri normal (RLS'li) istemciyle
-- çağırır; her fonksiyon gövdesinde is_platform_admin() denetimi vardır, yani
-- "gizli süper kullanıcı" yok — erişim açıkça kayıtlı yöneticilere bağlı.

-- reconcile_tenant_modules guard'ı: platform admin de çalıştırabilsin (panelden
-- plan/statü değişince hakları uyumlar; platform admin kiracı üyesi değildir).
create or replace function public.reconcile_tenant_modules(p_tenant_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (
    (select private.has_permission(p_tenant_id, 'core.module.manage'))
    or (select private.is_platform_admin())
  ) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;
  update public.tenant_modules tm
  set is_enabled = false, updated_at = now()
  where tm.tenant_id = p_tenant_id
    and tm.is_enabled
    and tm.module_code not in (select private.entitled_modules(p_tenant_id));
end;
$$;

-- -----------------------------------------------------------------------------
-- Sayfa geçidi: oturumdaki kullanıcı platform yöneticisi mi?
-- (private.is_platform_admin() PostgREST'e kapalı; public sarmalayıcı gerekli.)
-- -----------------------------------------------------------------------------
create or replace function public.am_i_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_platform_admin();
$$;

-- -----------------------------------------------------------------------------
-- Kiracı listesi: sayımlar + plan adı ile birlikte
-- -----------------------------------------------------------------------------
create or replace function public.admin_tenants()
returns table (
  id uuid,
  slug text,
  name text,
  status text,
  plan_code text,
  plan_name text,
  student_count bigint,
  staff_count bigint,
  addon_count bigint,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Yetkisiz erişim.' using errcode = '42501';
  end if;
  return query
    select
      t.id, t.slug, t.name, t.status, t.plan_code, p.name,
      (select count(*) from public.students s where s.tenant_id = t.id and s.deleted_at is null),
      (select count(*) from public.staff st where st.tenant_id = t.id and st.deleted_at is null),
      (select count(*) from public.tenant_addons ta where ta.tenant_id = t.id),
      t.created_at
    from public.tenants t
    left join public.plans p on p.code = t.plan_code
    order by t.created_at;
end;
$$;

-- -----------------------------------------------------------------------------
-- Platform özeti: kiracı sayıları + tahmini aylık yinelenen gelir (MRR)
-- MRR yalnızca 'active' kiracılar için: plan ücreti + eklenti ücretleri.
-- -----------------------------------------------------------------------------
create or replace function public.admin_platform_summary()
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result json;
begin
  if not private.is_platform_admin() then
    raise exception 'Yetkisiz erişim.' using errcode = '42501';
  end if;
  select json_build_object(
    'tenant_total', (select count(*) from public.tenants),
    'trial',        (select count(*) from public.tenants where status = 'trial'),
    'active',       (select count(*) from public.tenants where status = 'active'),
    'inactive',     (select count(*) from public.tenants where status in ('past_due','suspended','cancelled')),
    'mrr', (
      select coalesce(sum(
        coalesce(pl.monthly_price, 0)
        + coalesce((
            select sum(m.monthly_price)
            from public.tenant_addons ta
            join public.modules m on m.code = ta.module_code
            where ta.tenant_id = t.id
          ), 0)
      ), 0)
      from public.tenants t
      left join public.plans pl on pl.code = t.plan_code
      where t.status = 'active'
    )
  ) into result;
  return result;
end;
$$;

-- -----------------------------------------------------------------------------
-- Kiracı planını değiştir (+ hakları uyumla)
-- -----------------------------------------------------------------------------
create or replace function public.admin_set_tenant_plan(p_tenant_id uuid, p_plan_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Yetkisiz erişim.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.plans where code = p_plan_code and is_active) then
    raise exception 'Geçersiz plan: %', p_plan_code using errcode = '22023';
  end if;
  update public.tenants set plan_code = p_plan_code where id = p_tenant_id;
  perform public.reconcile_tenant_modules(p_tenant_id);
end;
$$;

-- -----------------------------------------------------------------------------
-- Kiracı statüsünü değiştir (+ hakları uyumla)
-- -----------------------------------------------------------------------------
create or replace function public.admin_set_tenant_status(p_tenant_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Yetkisiz erişim.' using errcode = '42501';
  end if;
  if p_status not in ('trial','active','past_due','suspended','cancelled') then
    raise exception 'Geçersiz statü: %', p_status using errcode = '22023';
  end if;
  update public.tenants set status = p_status where id = p_tenant_id;
  perform public.reconcile_tenant_modules(p_tenant_id);
end;
$$;

-- -----------------------------------------------------------------------------
-- Plan fiyat/limit güncelle
-- -----------------------------------------------------------------------------
create or replace function public.admin_update_plan(
  p_code text,
  p_monthly numeric,
  p_yearly numeric,
  p_max_students int,
  p_max_branches int,
  p_max_staff int
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Yetkisiz erişim.' using errcode = '42501';
  end if;
  update public.plans set
    monthly_price = p_monthly,
    yearly_price  = p_yearly,
    max_students  = p_max_students,
    max_branches  = p_max_branches,
    max_staff     = p_max_staff
  where code = p_code;
end;
$$;

-- -----------------------------------------------------------------------------
-- Eklenti modül fiyatı güncelle
-- -----------------------------------------------------------------------------
create or replace function public.admin_set_module_price(p_code text, p_monthly numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Yetkisiz erişim.' using errcode = '42501';
  end if;
  update public.modules set monthly_price = p_monthly where code = p_code and is_addon;
end;
$$;

-- Yürütme yetkileri: fonksiyonlar kendi içinde platform-admin denetimi yapar.
grant execute on function public.am_i_platform_admin() to authenticated;
grant execute on function public.admin_tenants() to authenticated;
grant execute on function public.admin_platform_summary() to authenticated;
grant execute on function public.admin_set_tenant_plan(uuid, text) to authenticated;
grant execute on function public.admin_set_tenant_status(uuid, text) to authenticated;
grant execute on function public.admin_update_plan(text, numeric, numeric, int, int, int) to authenticated;
grant execute on function public.admin_set_module_price(text, numeric) to authenticated;

revoke execute on function public.am_i_platform_admin() from anon;
revoke execute on function public.admin_tenants() from anon;
revoke execute on function public.admin_platform_summary() from anon;

-- Kurucu/demo hesabını platform yöneticisi yap (paneli kullanılabilir kılmak için).
insert into private.platform_admins (user_id, note)
values ('44444444-4444-4444-8444-444444444444', 'Kurucu / demo hesabı')
on conflict (user_id) do nothing;
