-- =============================================================================
-- Rol ve üyeliklerin kimliği (id) de istemciden değiştirilemez
-- =============================================================================
-- membership_roles, yetki kontrolleri ve sole_owned_tenants rol/üyeliği id ile
-- bağlar; id'nin istemci UPDATE'iyle değişmesi bu bağları başka kayıtlara
-- kaydırma yolu açabilir. Uygulama id'yi hiç güncellemiyor.

create or replace function private.guard_tenant_bound_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    if new.id is distinct from old.id then
      raise exception 'Kaydın kimliği değiştirilemez.' using errcode = '42501';
    end if;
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
