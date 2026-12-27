-- =============================================================================
-- Hesap silme
-- =============================================================================
-- Kullanıcı kendi hesabını siler. Tek sahibi olduğu kurumlar (başka etkin
-- sahibi olmayan) tüm verisiyle birlikte silinir: sahipsiz kişisel veri
-- kalmaz (Kaan'ın kararı, 2026-12-27). Başka kurumlardaki üyelikleri,
-- auth.users silinince cascade ile kalkar; iş tablolarındaki created_by gibi
-- alanlar null olur, kayıtlar kurumda kalır.

-- Kullanıcının tek sahibi olduğu kurumlar.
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
  join public.roles r on r.id = mr.role_id and r.code = 'owner'
  where m.user_id = p_user_id
    and not exists (
      select 1
      from public.memberships m2
      join public.membership_roles mr2 on mr2.membership_id = m2.id
      join public.roles r2 on r2.id = mr2.role_id and r2.code = 'owner'
      where m2.tenant_id = m.tenant_id
        and m2.user_id <> p_user_id
        and m2.status = 'active'
    );
$$;

revoke execute on function private.sole_owned_tenants(uuid) from public, anon, authenticated;

-- Silme ekranında gösterilecek özet: hesapla birlikte silinecek kurumlar.
create or replace function public.account_deletion_preview()
returns table (
  tenant_id     uuid,
  tenant_name   text,
  student_count bigint,
  member_count  bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id,
         t.name,
         (select count(*) from public.students s where s.tenant_id = t.id and s.deleted_at is null),
         (select count(*) from public.memberships m where m.tenant_id = t.id and m.status = 'active')
  from public.tenants t
  where (select auth.uid()) is not null
    and t.id in (select private.sole_owned_tenants((select auth.uid())))
  order by t.name;
$$;

revoke execute on function public.account_deletion_preview() from public, anon;
grant execute on function public.account_deletion_preview() to authenticated;

-- Hesabı siler. Onay için hesabın e-posta adresi yazılmalı. Platform
-- yöneticisi hesabı buradan silinemez (yönetim erişimi kazara kaybolmasın).
create or replace function public.delete_my_account(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_email   text;
  v_tenants uuid[];
begin
  if v_uid is null then
    raise exception 'Oturum gerekli.' using errcode = '42501';
  end if;

  -- Yeniden doğrulama veritabanında: son 5 dakikada şifreyle giriş yapılmış
  -- olmalı (JWT amr). Sunucu eylemi silmeden hemen önce şifreyi doğrulayıp
  -- yeni oturum aldığı için meşru akış geçer; yalnız ele geçirilmiş bir
  -- oturumla API'den doğrudan çağrı geçemez.
  if not exists (
    select 1
    from jsonb_array_elements(coalesce((select auth.jwt()) -> 'amr', '[]'::jsonb)) a
    where a ->> 'method' = 'password'
      and (a ->> 'timestamp')::bigint > extract(epoch from now())::bigint - 300
  ) then
    raise exception 'Güvenlik için şifrenizi yeniden girin.' using errcode = '42501';
  end if;

  if exists (select 1 from private.platform_admins pa where pa.user_id = v_uid) then
    raise exception 'Platform yöneticisi hesabı buradan silinemez.' using errcode = 'P0001';
  end if;

  select u.email into v_email from auth.users u where u.id = v_uid;
  if v_email is null or lower(trim(coalesce(p_email, ''))) <> lower(v_email) then
    raise exception 'E-posta adresi hesabınızla eşleşmiyor.' using errcode = '22023';
  end if;

  v_tenants := array(select private.sole_owned_tenants(v_uid));

  if cardinality(v_tenants) > 0 then
    update public.profiles set last_tenant_id = null where last_tenant_id = any (v_tenants);
    delete from public.tenants where id = any (v_tenants);
  end if;

  -- profiles, memberships ve auth tabloları cascade ile silinir.
  delete from auth.users where id = v_uid;
end;
$$;

revoke execute on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;
