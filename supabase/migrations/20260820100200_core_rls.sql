-- =============================================================================
-- DersYap — Yetki yardımcıları ve RLS politikaları
-- =============================================================================
-- Kiracı izolasyonunun tamamı bu dosyaya dayanır. Buradaki bir hata, bir
-- kurumun başka bir kurumun öğrenci ve tahsilat verisini görmesi demektir.
--
-- Performans notu: politika ifadelerinde fonksiyon çağrıları (select ...) ile
-- sarmalanır. Böylece Postgres bunları satır başına değil, sorgu başına bir kez
-- değerlendirir (InitPlan). Sarmalamayan bir politika, 100 bin satırlık bir
-- yoklama tablosunda fonksiyonu 100 bin kez çağırır.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Platform yöneticileri
-- -----------------------------------------------------------------------------
-- DersYap ekibinin destek erişimi. Kiracı verisine erişim burada açıkça
-- kayıtlıdır; "gizli süper kullanıcı" yoktur.
create table private.platform_admins (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  granted_at  timestamptz not null default now(),
  note        text
);

-- -----------------------------------------------------------------------------
-- Yetki yardımcı fonksiyonları
-- -----------------------------------------------------------------------------
-- Hepsi SECURITY DEFINER: RLS'i atlayarak memberships tablosunu okurlar, aksi
-- halde "üyeliği okumak için üyeliği kontrol et" sonsuz döngüsü oluşur.
-- Her birinin gövdesinde auth.uid() kontrolü var; çağıran kullanıcı kendi
-- kimliği dışında bir şey soramaz.

-- Dizi (uuid[]) değil küme (setof uuid) döndürüyor. Sebep: bir dizi
-- döndüren fonksiyonu `x = any ((select fn()))` biçiminde çağırmak
-- Postgres'te çalışmıyor — `(select ...)` bir alt sorgu ifadesi olduğu için
-- ANY(subquery) olarak yorumlanıyor ve satır tipi uuid[] ile uuid
-- karşılaştırılamıyor. Küme döndürünce `x in (select fn())` hem tip olarak
-- doğru hem de satıra bağlı olmadığı için sorgu başına bir kez değerlendirilir.
create or replace function private.current_tenant_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.tenant_id
  from public.memberships m
  where m.user_id = (select auth.uid())
    and m.status = 'active'
    -- Yalnızca personel üyelikleri. Veli ve öğrenci hesapları bu listeye
    -- girmez; onların erişimi kendi çocuğu/kendisiyle sınırlı ayrı
    -- politikalarla tanımlanır.
    and m.member_type = 'staff';
$$;

comment on function private.current_tenant_ids() is
  'Oturumdaki kullanıcının personel olarak aktif üye olduğu kiracıların kimlikleri.';

create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.platform_admins pa
    where pa.user_id = (select auth.uid())
  );
$$;

create or replace function private.has_permission(p_tenant_id uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    join public.membership_roles mr on mr.membership_id = m.id
    join public.roles r on r.id = mr.role_id
    left join public.role_permissions rp
      on rp.role_id = r.id and rp.permission_code = p_permission
    where m.user_id = (select auth.uid())
      and m.tenant_id = p_tenant_id
      and m.status = 'active'
      -- Kurum sahibi rolü izin listesine bakılmaksızın yetkilidir.
      and (r.grants_all or rp.permission_code is not null)
  );
$$;

comment on function private.has_permission(uuid, text) is
  'Kullanıcının belirtilen kiracıda belirtilen izne sahip olup olmadığı.';

create or replace function private.shares_tenant_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.memberships m
    where m.user_id = p_user_id
      and m.status = 'active'
      and m.member_type = 'staff'
      and m.tenant_id in (select private.current_tenant_ids())
  );
$$;

comment on function private.shares_tenant_with(uuid) is
  'İki kullanıcının ortak bir kurumda çalışıp çalışmadığı. Profil görünürlüğü için.';

-- Modülü kapalı olan kiracının o modülün verisine erişmemesi gerekir; aksi
-- halde abonelik paketinden çıkarılan bir modülün verisi API üzerinden
-- okunmaya devam ederdi.
create or replace function private.is_module_enabled(p_tenant_id uuid, p_module text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.tenant_modules tm
    where tm.tenant_id = p_tenant_id
      and tm.module_code = p_module
      and tm.is_enabled
  );
$$;

-- Politika ifadelerinde çalışabilmeleri için authenticated rolünün bu
-- fonksiyonları çağırabilmesi gerekiyor. private şeması PostgREST'e açık
-- olmadığı için HTTP üzerinden doğrudan çağrılamazlar.
grant execute on function private.current_tenant_ids() to authenticated;
grant execute on function private.is_platform_admin() to authenticated;
grant execute on function private.has_permission(uuid, text) to authenticated;
grant execute on function private.shares_tenant_with(uuid) to authenticated;
grant execute on function private.is_module_enabled(uuid, text) to authenticated;

revoke execute on function private.current_tenant_ids() from anon;
revoke execute on function private.is_platform_admin() from anon;
revoke execute on function private.has_permission(uuid, text) from anon;
revoke execute on function private.shares_tenant_with(uuid) from anon;
revoke execute on function private.is_module_enabled(uuid, text) from anon;

-- =============================================================================
-- RLS etkinleştirme
-- =============================================================================
alter table public.tenant_types      enable row level security;
alter table public.modules           enable row level security;
alter table public.permissions       enable row level security;
alter table public.tenants           enable row level security;
alter table public.tenant_modules    enable row level security;
alter table public.branches          enable row level security;
alter table public.profiles          enable row level security;
alter table public.roles             enable row level security;
alter table public.role_permissions  enable row level security;
alter table public.memberships       enable row level security;
alter table public.membership_roles  enable row level security;
alter table public.invitations       enable row level security;
alter table public.audit_logs        enable row level security;

-- =============================================================================
-- Katalog tabloları: herkes okur, kimse yazamaz
-- =============================================================================
-- Bu tablolar platform kataloğudur; yalnızca migration (postgres rolü) yazar.
create policy tenant_types_read on public.tenant_types
  for select to authenticated using (is_active);

create policy modules_read on public.modules
  for select to authenticated using (is_active);

create policy permissions_read on public.permissions
  for select to authenticated using (true);

-- =============================================================================
-- tenants
-- =============================================================================
create policy tenants_select_member on public.tenants
  for select to authenticated
  using (
    id in (select private.current_tenant_ids())
    or (select private.is_platform_admin())
  );

-- Kurum oluşturma doğrudan INSERT ile değil, public.create_tenant() RPC'si
-- üzerinden yapılır: sahibi atamak, varsayılan rolleri ve modülleri kurmak
-- tek bir işlemde olmalı. Bu yüzden burada INSERT politikası yok.

create policy tenants_update_permitted on public.tenants
  for update to authenticated
  using ((select private.has_permission(id, 'core.tenant.update')))
  with check ((select private.has_permission(id, 'core.tenant.update')));

-- =============================================================================
-- tenant_modules
-- =============================================================================
create policy tenant_modules_select_member on public.tenant_modules
  for select to authenticated
  using (tenant_id in (select private.current_tenant_ids()));

create policy tenant_modules_write_permitted on public.tenant_modules
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'core.module.manage')))
  with check ((select private.has_permission(tenant_id, 'core.module.manage')));

-- =============================================================================
-- branches
-- =============================================================================
create policy branches_select_member on public.branches
  for select to authenticated
  using (tenant_id in (select private.current_tenant_ids()));

create policy branches_write_permitted on public.branches
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'core.branch.manage')))
  with check ((select private.has_permission(tenant_id, 'core.branch.manage')));

-- =============================================================================
-- profiles
-- =============================================================================
-- Kullanıcı kendi profilini ve aynı kurumda çalıştığı kişilerin profilini görür.
create policy profiles_select_visible on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or (select private.shares_tenant_with(id))
    or (select private.is_platform_admin())
  );

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Profil kaydı auth.users tetikleyicisi tarafından oluşturulur; kullanıcı
-- kendi profilini elle eklemez.

-- =============================================================================
-- roles
-- =============================================================================
-- Sistem şablonu roller (tenant_id null) herkese görünür: yeni kurum kurarken
-- hangi rollerin geleceğini göstermek gerekiyor.
create policy roles_select_visible on public.roles
  for select to authenticated
  using (
    tenant_id is null
    or tenant_id in (select private.current_tenant_ids())
  );

create policy roles_write_permitted on public.roles
  for all to authenticated
  using (
    tenant_id is not null
    and (select private.has_permission(tenant_id, 'core.role.manage'))
  )
  with check (
    tenant_id is not null
    and (select private.has_permission(tenant_id, 'core.role.manage'))
  );

-- =============================================================================
-- role_permissions
-- =============================================================================
create policy role_permissions_select_visible on public.role_permissions
  for select to authenticated
  using (
    exists (
      select 1 from public.roles r
      where r.id = public.role_permissions.role_id
        and (r.tenant_id is null or r.tenant_id in (select private.current_tenant_ids()))
    )
  );

create policy role_permissions_write_permitted on public.role_permissions
  for all to authenticated
  using (
    exists (
      select 1 from public.roles r
      where r.id = public.role_permissions.role_id
        and r.tenant_id is not null
        and (select private.has_permission(r.tenant_id, 'core.role.manage'))
    )
  )
  with check (
    exists (
      select 1 from public.roles r
      where r.id = public.role_permissions.role_id
        and r.tenant_id is not null
        and (select private.has_permission(r.tenant_id, 'core.role.manage'))
    )
  );

-- =============================================================================
-- memberships
-- =============================================================================
create policy memberships_select_member on public.memberships
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or tenant_id in (select private.current_tenant_ids())
  );

create policy memberships_write_permitted on public.memberships
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'core.member.manage')))
  with check ((select private.has_permission(tenant_id, 'core.member.manage')));

-- =============================================================================
-- membership_roles
-- =============================================================================
create policy membership_roles_select_visible on public.membership_roles
  for select to authenticated
  using (
    exists (
      select 1 from public.memberships m
      where m.id = public.membership_roles.membership_id
        and (m.user_id = (select auth.uid())
             or m.tenant_id in (select private.current_tenant_ids()))
    )
  );

create policy membership_roles_write_permitted on public.membership_roles
  for all to authenticated
  using (
    exists (
      select 1 from public.memberships m
      where m.id = public.membership_roles.membership_id
        and (select private.has_permission(m.tenant_id, 'core.member.manage'))
    )
  )
  with check (
    exists (
      select 1 from public.memberships m
      where m.id = public.membership_roles.membership_id
        and (select private.has_permission(m.tenant_id, 'core.member.manage'))
    )
  );

-- =============================================================================
-- invitations
-- =============================================================================
create policy invitations_select_permitted on public.invitations
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'core.member.manage')));

create policy invitations_write_permitted on public.invitations
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'core.member.manage')))
  with check ((select private.has_permission(tenant_id, 'core.member.manage')));

-- =============================================================================
-- audit_logs
-- =============================================================================
-- Okuma izne bağlı; yazma serbest ama yalnızca kendi kimliğiyle ve üye olduğu
-- kiracıya. Güncelleme ve silme politikası hiç tanımlanmadı: denetim kaydı
-- değiştirilemez, bu bilinçli bir eksikliktir.
create policy audit_logs_select_permitted on public.audit_logs
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'core.audit.read')));

create policy audit_logs_insert_own on public.audit_logs
  for insert to authenticated
  with check (
    actor_user_id = (select auth.uid())
    and tenant_id in (select private.current_tenant_ids())
  );

-- =============================================================================
-- Tablo düzeyi ayrıcalıklar
-- =============================================================================
-- RLS satırları sınırlar; grant'lar hangi işlemin hiç denenebileceğini sınırlar.
-- Katalog tablolarında yazma yetkisi hiç verilmiyor.
grant select on public.tenant_types, public.modules, public.permissions to authenticated;

grant select, update on public.tenants to authenticated;
grant select, insert, update, delete on public.tenant_modules to authenticated;
grant select, insert, update, delete on public.branches to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.roles to authenticated;
grant select, insert, update, delete on public.role_permissions to authenticated;
grant select, insert, update, delete on public.memberships to authenticated;
grant select, insert, update, delete on public.membership_roles to authenticated;
grant select, insert, update, delete on public.invitations to authenticated;
grant select, insert on public.audit_logs to authenticated;
