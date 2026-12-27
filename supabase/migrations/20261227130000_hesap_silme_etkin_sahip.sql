-- =============================================================================
-- Hesap silme: sahiplik is_tenant_owner ile aynı tanımla
-- =============================================================================
-- 1) Sahiplik rol koduna ('owner') göre değil, tam yetkili role (grants_all)
--    göre belirlenir. Rol kodu, core.role.manage izni olan bir yönetici
--    tarafından değiştirilebiliyordu: gerçek sahibin rol kodunu değiştirip
--    kendi rolüne 'owner' veren biri "tek sahip" sayılıp hesabını silerek
--    kurumu silebilirdi. grants_all'u yalnız kurum sahibi verebilir/alabilir
--    (guard_roles, guard_membership_roles).
-- 2) Yalnız etkin üyelik sayılır: askıya alınmış ya da ayrılmış bir sahip,
--    artık yönetmediği kurumu silemez. Sahipleri etkin olmayan kurumların
--    temizliği ayrı iş (platform yönetimi).

create or replace function private.sole_owned_tenants(p_user_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct m.tenant_id
  from public.memberships m
  join public.membership_roles mr on mr.membership_id = m.id
  join public.roles r on r.id = mr.role_id and r.tenant_id = m.tenant_id and r.grants_all
  where m.user_id = p_user_id
    and m.status = 'active'
    and not exists (
      select 1
      from public.memberships m2
      join public.membership_roles mr2 on mr2.membership_id = m2.id
      join public.roles r2 on r2.id = mr2.role_id and r2.tenant_id = m2.tenant_id and r2.grants_all
      where m2.tenant_id = m.tenant_id
        and m2.user_id <> p_user_id
        and m2.status = 'active'
    );
$$;

revoke execute on function private.sole_owned_tenants(uuid) from public, anon, authenticated;
