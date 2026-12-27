-- =============================================================================
-- Rol ve üyeliklerin kurumu (ve üyeliğin kullanıcısı) istemciden değiştirilemez
-- =============================================================================
-- roles.tenant_id ve memberships.tenant_id istemciye açık UPDATE ile
-- değiştirilebiliyordu; RLS yalnız eski ve yeni kurumda izin arar. İki kurumda
-- izni olan biri (ör. kendi kurumunun sahibi + başka kurumda yönetici) kendi
-- kurumundaki tam yetkili rolü ve üyeliği öbür kuruma taşıyarak orada sahip
-- yetkisi edinebilirdi (is_tenant_owner, has_permission, sole_owned_tenants
-- r.tenant_id = m.tenant_id eşleşmesine güvenir). Uygulama bu sütunları hiç
-- güncellemiyor; kurum işlemleri security definer fonksiyonlarla yapılıyor
-- (current_user 'authenticated' değil), onlar etkilenmez.
-- memberships.user_id de sabit: bir üyeliği başka bir kullanıcıya devretmek
-- (rolleriyle birlikte) yalnız fonksiyonlar üzerinden olmalı.

create or replace function private.guard_tenant_bound_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    if new.tenant_id is distinct from old.tenant_id then
      raise exception 'Kaydın kurumu değiştirilemez.' using errcode = '42501';
    end if;
    if tg_table_name = 'memberships' and new.user_id is distinct from old.user_id then
      raise exception 'Üyeliğin kullanıcısı değiştirilemez.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists roles_tenant_bound on public.roles;
create trigger roles_tenant_bound
  before update on public.roles
  for each row execute function private.guard_tenant_bound_columns();

drop trigger if exists memberships_tenant_bound on public.memberships;
create trigger memberships_tenant_bound
  before update on public.memberships
  for each row execute function private.guard_tenant_bound_columns();
