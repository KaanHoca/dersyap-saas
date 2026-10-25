-- =============================================================================
-- DersYap — Güvenlik sertleştirmesi
-- =============================================================================
-- Commit sonrası güvenlik taramasında çıkan bulguların kapatılması:
--
--   1. Kurum satırı doğrudan güncellenebiliyordu (plan_code, status dahil):
--      ödeme sihirbazı atlanıp ücretli plan açılabiliyordu.
--   2. tenant_addons / tenant_modules istemciden yazılabiliyordu: ücretli
--      eklenti bedavaya açılabiliyordu.
--   3. Deneme süresi bitişi hiçbir yerde uygulanmıyordu: status 'trial'
--      kaldıkça tüm modüller sonsuza dek açıktı.
--   4. Rol atamasında rolün aynı kuruma ait olduğu denetlenmiyordu; şablon
--      (tenant_id null) "owner" rolü bir üyeliğe bağlanıp tam yetki alınabiliyordu.
--      Üye yönetimi izni olan biri kendine sahip rolünü verebiliyordu.
--   5. Kiracılar arası referanslar (student_guardians.student_id gibi) başka
--      kurumun kaydına işaret edebiliyordu.
--   6. Personel kendi kaydının tüm kolonlarını güncelleyebiliyordu.
-- =============================================================================

-- =============================================================================
-- 1) Kurum satırı: yalnız profil kolonları istemciden güncellenebilir
-- =============================================================================
-- status, plan_code, trial_ends_at, slug, tenant_type, deleted_at yalnızca
-- SECURITY DEFINER RPC'ler (checkout_complete, admin_*) üzerinden değişir.
revoke update on public.tenants from authenticated;
grant update (
  name, legal_name, email, phone, website, logo_url,
  tax_office, tax_number, address, city, district, postal_code,
  timezone, locale, currency, settings, updated_at
) on public.tenants to authenticated;

-- =============================================================================
-- 2) Modül ve eklenti tablolarına doğrudan yazma kapalı
-- =============================================================================
-- Yazma yolu: public.set_module_enabled / public.set_module_config (özellik
-- katmanı migration'ı) ve public.remove_tenant_addon (aşağıda). Eklenti
-- eklemek yalnızca checkout_complete ile mümkün.
drop policy if exists tenant_modules_write_permitted on public.tenant_modules;
revoke insert, update, delete on public.tenant_modules from authenticated;

drop policy if exists tenant_addons_write on public.tenant_addons;
revoke insert, update, delete on public.tenant_addons from authenticated;

-- =============================================================================
-- 3) Hak çözümü: deneme süresi ve askıya alma uygulanır
-- =============================================================================
-- Deneme yalnızca süresi dolmamışsa her şeyi açar. Plan ve eklentiler yalnızca
-- aboneliği geçerli kurumda (active / past_due) sayılır; askıya alınmış ya da
-- iptal edilmiş kurumda yalnızca çekirdek kalır.
create or replace function private.entitled_modules(p_tenant_id uuid)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  with recursive tenant as (
    select status, plan_code, trial_ends_at from public.tenants where id = p_tenant_id
  ),
  base as (
    select m.code
    from public.modules m, tenant t
    where m.is_active
      and t.status = 'trial'
      and t.trial_ends_at > now()
    union
    select m.code from public.modules m where m.is_core and m.is_active
    union
    select pm.module_code
    from public.plan_modules pm, tenant t
    where t.status in ('active', 'past_due') and pm.plan_code = t.plan_code
    union
    select ta.module_code
    from public.tenant_addons ta, tenant t
    where t.status in ('active', 'past_due') and ta.tenant_id = p_tenant_id
  ),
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

-- Modül verisine erişim artık hem aktivasyona hem hakka bağlı: deneme bitince
-- ya da plan düşünce, reconcile çalışmamış olsa bile veri kapanır.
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
  )
  and exists (
    select 1 from private.entitled_modules(p_tenant_id) c where c = p_module
  );
$$;

-- Eklenti kaldırma (iptal). Ekleme yalnızca ödeme sonrası checkout_complete'te.
create or replace function public.remove_tenant_addon(p_tenant_id uuid, p_module text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.has_permission(p_tenant_id, 'core.module.manage')) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;

  delete from public.tenant_addons
  where tenant_id = p_tenant_id and module_code = p_module;

  perform public.reconcile_tenant_modules(p_tenant_id);
end;
$$;

revoke execute on function public.remove_tenant_addon(uuid, text) from public, anon;
grant execute on function public.remove_tenant_addon(uuid, text) to authenticated;

-- =============================================================================
-- 4) Roller: kurum tutarlılığı ve sahip yetkisinin korunması
-- =============================================================================

-- İzin denetimi yalnızca üyeliğin kendi kurumuna ait rolleri sayar. Şablon
-- roller (tenant_id null) ya da başka kurumun rolü hiçbir koşulda yetki vermez.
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
    join public.roles r on r.id = mr.role_id and r.tenant_id = m.tenant_id
    left join public.role_permissions rp
      on rp.role_id = r.id and rp.permission_code = p_permission
    where m.user_id = (select auth.uid())
      and m.tenant_id = p_tenant_id
      and m.status = 'active'
      and (r.grants_all or rp.permission_code is not null)
  );
$$;

-- Oturumdaki kullanıcı bu kurumda tam yetkili (grants_all) rol taşıyor mu?
create or replace function private.is_tenant_owner(p_tenant_id uuid)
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
    join public.roles r on r.id = mr.role_id and r.tenant_id = m.tenant_id
    where m.user_id = (select auth.uid())
      and m.tenant_id = p_tenant_id
      and m.status = 'active'
      and r.grants_all
  );
$$;

grant execute on function private.is_tenant_owner(uuid) to authenticated;

-- Tetikleyiciler yalnızca istemci yolunu (RLS altında authenticated rolü)
-- denetler. SECURITY DEFINER RPC'ler (create_tenant, accept_invitation)
-- fonksiyon sahibi olarak çalışır ve kendi kontrollerini yapar. Tetikleyici
-- fonksiyonları bu yüzden SECURITY INVOKER: definer olsalardı current_user
-- her zaman sahip olur, istemci yolu hiç ayırt edilemezdi.

-- membership_roles: rol aynı kurumdan olmalı; tam yetkili rolü yalnızca sahip
-- verebilir ya da geri alabilir.
create or replace function private.guard_membership_roles()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_row         public.membership_roles := case when tg_op = 'DELETE' then old else new end;
  v_tenant_id   uuid;
  v_role_tenant uuid;
  v_grants_all  boolean;
begin
  select m.tenant_id into v_tenant_id
  from public.memberships m where m.id = v_row.membership_id;

  select r.tenant_id, r.grants_all into v_role_tenant, v_grants_all
  from public.roles r where r.id = v_row.role_id;

  if tg_op <> 'DELETE' and v_role_tenant is distinct from v_tenant_id then
    raise exception 'Rol bu kuruma ait değil.' using errcode = '42501';
  end if;

  if current_user = 'authenticated'
     and v_grants_all
     and not (select private.is_tenant_owner(v_tenant_id)) then
    raise exception 'Tam yetkili rolü yalnızca kurum sahibi atayabilir veya kaldırabilir.'
      using errcode = '42501';
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger membership_roles_guard
  before insert or update or delete on public.membership_roles
  for each row execute function private.guard_membership_roles();

-- roles: tam yetkili rol yalnızca sahip tarafından oluşturulur, verilir ya da silinir.
create or replace function private.guard_roles()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_tenant_id uuid := case when tg_op = 'DELETE' then old.tenant_id else new.tenant_id end;
begin
  if current_user = 'authenticated'
     and (
       (tg_op = 'INSERT' and new.grants_all)
       or (tg_op = 'UPDATE' and new.grants_all is distinct from old.grants_all)
       or (tg_op = 'DELETE' and old.grants_all)
     )
     and not (select private.is_tenant_owner(v_tenant_id)) then
    raise exception 'Tam yetkili rolü yalnızca kurum sahibi yönetebilir.'
      using errcode = '42501';
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger roles_guard
  before insert or update or delete on public.roles
  for each row execute function private.guard_roles();

-- memberships: sahibin üyeliğine (askıya alma, silme, kurum değiştirme)
-- yalnızca başka bir sahip dokunabilir.
create or replace function private.guard_owner_membership()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user = 'authenticated'
     and exists (
       select 1
       from public.membership_roles mr
       join public.roles r on r.id = mr.role_id and r.tenant_id = old.tenant_id
       where mr.membership_id = old.id and r.grants_all
     )
     and not (select private.is_tenant_owner(old.tenant_id)) then
    raise exception 'Kurum sahibinin üyeliğini yalnızca kurum sahibi değiştirebilir.'
      using errcode = '42501';
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger memberships_owner_guard
  before update or delete on public.memberships
  for each row execute function private.guard_owner_membership();

-- invitations: davetteki roller aynı kurumdan olmalı; tam yetkili rolle davet
-- yalnızca sahipten çıkabilir. Kabul anında da süzülür (aşağıda).
create or replace function private.guard_invitation_roles()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if exists (
    select 1 from unnest(new.role_ids) rid
    left join public.roles r on r.id = rid
    where r.id is null or r.tenant_id is distinct from new.tenant_id
  ) then
    raise exception 'Davetteki roller bu kuruma ait değil.' using errcode = '42501';
  end if;

  if current_user = 'authenticated'
     and exists (
       select 1 from public.roles r
       where r.id = any (new.role_ids) and r.grants_all
     )
     and not (select private.is_tenant_owner(new.tenant_id)) then
    raise exception 'Tam yetkili rolle davet yalnızca kurum sahibinden gönderilebilir.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger invitations_roles_guard
  before insert or update of role_ids, tenant_id on public.invitations
  for each row execute function private.guard_invitation_roles();

-- accept_invitation: rolleri davetin kurumuyla süz. Tetikleyiciler yazım
-- anında denetliyor; burada da süzmek eski ya da elle yazılmış davetlere karşı.
create or replace function public.accept_invitation(p_token text)
returns public.memberships
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id       uuid := (select auth.uid());
  v_user_email    text;
  v_invitation    public.invitations;
  v_membership    public.memberships;
  v_token_hash    text;
begin
  if v_user_id is null then
    raise exception 'Daveti kabul etmek için oturum açmanız gerekiyor.'
      using errcode = '28000';
  end if;

  select u.email into v_user_email from auth.users u where u.id = v_user_id;

  v_token_hash := encode(extensions.digest(p_token, 'sha256'), 'hex');

  select * into v_invitation
  from public.invitations i
  where i.token_hash = v_token_hash
    and i.accepted_at is null
    and i.revoked_at is null
    and i.expires_at > now();

  if v_invitation.id is null then
    raise exception 'Davet bulunamadı, süresi dolmuş veya daha önce kullanılmış.'
      using errcode = '22023';
  end if;

  if lower(v_invitation.email) is distinct from lower(v_user_email) then
    raise exception 'Bu davet % adresine gönderilmiş.', v_invitation.email
      using errcode = '42501';
  end if;

  insert into public.memberships (tenant_id, user_id, branch_id, member_type, status)
  values (v_invitation.tenant_id, v_user_id, v_invitation.branch_id, 'staff', 'active')
  on conflict (tenant_id, user_id) do update
    set status = 'active', updated_at = now()
  returning * into v_membership;

  insert into public.membership_roles (membership_id, role_id)
  select v_membership.id, r.id
  from public.roles r
  where r.id = any (v_invitation.role_ids)
    and r.tenant_id = v_invitation.tenant_id
  on conflict do nothing;

  update public.invitations
  set accepted_at = now(), accepted_by = v_user_id
  where id = v_invitation.id;

  update public.profiles
  set last_tenant_id = v_invitation.tenant_id
  where id = v_user_id;

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id)
  values (v_invitation.tenant_id, v_user_id, 'invitation.accepted', 'membership', v_membership.id);

  return v_membership;
end;
$$;

revoke execute on function public.accept_invitation(text) from public, anon;
grant execute on function public.accept_invitation(text) to authenticated;

-- =============================================================================
-- 5) Kiracılar arası referanslar: bileşik yabancı anahtarlar
-- =============================================================================
-- Her kiracı tablosundaki başka bir kiracı tablosuna işaret eden kolon, artık
-- (kolon, tenant_id) çiftiyle hedefin (id, tenant_id) çiftine bağlı. Böylece
-- A kurumundaki bir satır B kurumunun kaydına hiçbir yoldan işaret edemez.
--
-- Mevcut tek kolonlu FK'ler yerinde kalıyor: silme davranışlarını (cascade,
-- set null, restrict) onlar yönetiyor. Yenileri NO ACTION; ifade sonunda
-- denetlendikleri için cascade/set null ile çakışmazlar. Kolon null ise
-- (MATCH SIMPLE) denetim yapılmaz.
do $$
declare
  v_parent text;
  v_ref    record;
begin
  foreach v_parent in array array[
    'branches', 'students', 'guardians', 'memberships', 'staff', 'subjects',
    'courses', 'classrooms', 'class_groups', 'session_series', 'sessions',
    'fee_contracts', 'installments', 'exams', 'mock_exams',
    'transport_vehicles', 'transport_routes', 'library_books', 'orders'
  ] loop
    execute format(
      'alter table public.%1$I add constraint %1$s_id_tenant_key unique (id, tenant_id)',
      v_parent
    );
  end loop;

  for v_ref in
    select * from (values
      ('memberships',              'branch_id',            'branches'),
      ('invitations',              'branch_id',            'branches'),
      ('students',                 'branch_id',            'branches'),
      ('student_guardians',        'student_id',           'students'),
      ('student_guardians',        'guardian_id',          'guardians'),
      ('staff',                    'branch_id',            'branches'),
      ('staff',                    'membership_id',        'memberships'),
      ('student_documents',        'student_id',           'students'),
      ('courses',                  'subject_id',           'subjects'),
      ('classrooms',               'branch_id',            'branches'),
      ('class_groups',             'branch_id',            'branches'),
      ('class_groups',             'course_id',            'courses'),
      ('class_groups',             'primary_teacher_id',   'staff'),
      ('class_groups',             'classroom_id',         'classrooms'),
      ('class_group_teachers',     'class_group_id',       'class_groups'),
      ('class_group_teachers',     'staff_id',             'staff'),
      ('enrollments',              'student_id',           'students'),
      ('enrollments',              'class_group_id',       'class_groups'),
      ('session_series',           'class_group_id',       'class_groups'),
      ('session_series',           'teacher_id',           'staff'),
      ('session_series',           'classroom_id',         'classrooms'),
      ('sessions',                 'class_group_id',       'class_groups'),
      ('sessions',                 'branch_id',            'branches'),
      ('sessions',                 'series_id',            'session_series'),
      ('sessions',                 'teacher_id',           'staff'),
      ('sessions',                 'classroom_id',         'classrooms'),
      ('sessions',                 'makeup_of_session_id', 'sessions'),
      ('attendance',               'session_id',           'sessions'),
      ('attendance',               'student_id',           'students'),
      ('fee_contracts',            'student_id',           'students'),
      ('fee_contracts',            'class_group_id',       'class_groups'),
      ('fee_contracts',            'guardian_id',          'guardians'),
      ('installments',             'contract_id',          'fee_contracts'),
      ('payments',                 'contract_id',          'fee_contracts'),
      ('payments',                 'installment_id',       'installments'),
      ('payments',                 'student_id',           'students'),
      ('expenses',                 'branch_id',            'branches'),
      ('exams',                    'branch_id',            'branches'),
      ('exam_results',             'exam_id',              'exams'),
      ('exam_results',             'student_id',           'students'),
      ('leads',                    'branch_id',            'branches'),
      ('leads',                    'assigned_to',          'staff'),
      ('leads',                    'converted_student_id', 'students'),
      ('assignments',              'branch_id',            'branches'),
      ('assignments',              'class_group_id',       'class_groups'),
      ('assignments',              'subject_id',           'subjects'),
      ('mock_exams',               'branch_id',            'branches'),
      ('mock_exam_results',        'mock_exam_id',         'mock_exams'),
      ('mock_exam_results',        'student_id',           'students'),
      ('transport_vehicles',       'branch_id',            'branches'),
      ('transport_routes',         'branch_id',            'branches'),
      ('transport_routes',         'vehicle_id',           'transport_vehicles'),
      ('transport_route_students', 'route_id',             'transport_routes'),
      ('transport_route_students', 'student_id',           'students'),
      ('library_books',            'branch_id',            'branches'),
      ('library_loans',            'book_id',              'library_books'),
      ('library_loans',            'student_id',           'students'),
      ('guidance_sessions',        'branch_id',            'branches'),
      ('guidance_sessions',        'student_id',           'students'),
      ('guidance_sessions',        'counselor_id',         'staff'),
      ('payroll_rates',            'staff_id',             'staff'),
      ('order_items',              'order_id',             'orders')
    ) as t(child, col, parent)
  loop
    execute format(
      'alter table public.%1$I add constraint %4$I foreign key (%2$I, tenant_id) references public.%3$I (id, tenant_id)',
      v_ref.child, v_ref.col, v_ref.parent,
      left(v_ref.child || '_' || v_ref.col || '_same_tenant_fk', 63)
    );
  end loop;
end;
$$;

-- =============================================================================
-- 6) Personel kendi kaydını güncelleyemez
-- =============================================================================
-- Politika uygulamada kullanılmıyordu ve tüm kolonları (unvan, durum, şube)
-- açıyordu. Kendi iletişim bilgisini güncelleme ileride dar bir RPC ile gelir.
drop policy if exists staff_update_own on public.staff;

-- =============================================================================
-- Kiracı bağlamı: kurum dışı roller sayılmaz, hak edilmeyen modüller gelmez
-- =============================================================================
create or replace function public.get_tenant_context(p_slug text)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'tenant', jsonb_build_object(
      'id', t.id,
      'slug', t.slug,
      'name', t.name,
      'tenant_type', t.tenant_type,
      'logo_url', t.logo_url,
      'timezone', t.timezone,
      'locale', t.locale,
      'currency', t.currency,
      'status', t.status,
      'trial_ends_at', t.trial_ends_at,
      'trial_days_left', case
        when t.trial_ends_at is null then null
        else greatest(0, ceil(extract(epoch from (t.trial_ends_at - now())) / 86400))::int
      end,
      'settings', t.settings
    ),
    'terminology', coalesce(tt.terminology, '{}'::jsonb),
    'membership', jsonb_build_object(
      'id', m.id,
      'branch_id', m.branch_id,
      'member_type', m.member_type,
      'title', m.title
    ),
    'roles', coalesce((
      select jsonb_agg(jsonb_build_object('code', r.code, 'name', r.name, 'grants_all', r.grants_all)
                       order by r.sort_order)
      from public.membership_roles mr
      join public.roles r on r.id = mr.role_id and r.tenant_id = t.id
      where mr.membership_id = m.id
    ), '[]'::jsonb),
    'permissions', coalesce((
      select jsonb_agg(distinct p.code)
      from public.permissions p
      where exists (
        select 1
        from public.membership_roles mr
        join public.roles r on r.id = mr.role_id and r.tenant_id = t.id
        left join public.role_permissions rp
          on rp.role_id = r.id and rp.permission_code = p.code
        where mr.membership_id = m.id
          and (r.grants_all or rp.permission_code is not null)
      )
    ), '[]'::jsonb),
    'modules', coalesce((
      select jsonb_agg(jsonb_build_object(
               'code', mo.code,
               'name', mo.name,
               'icon', mo.icon,
               'base_route', mo.base_route,
               'category', mo.category,
               'settings', tm.settings
             ) order by mo.sort_order)
      from public.tenant_modules tm
      join public.modules mo on mo.code = tm.module_code
      where tm.tenant_id = t.id
        and tm.is_enabled
        and mo.is_active
        and tm.module_code in (select private.entitled_modules(t.id))
    ), '[]'::jsonb)
  )
  from public.tenants t
  join public.memberships m
    on m.tenant_id = t.id
   and m.user_id = (select auth.uid())
   and m.status = 'active'
  left join public.tenant_types tt on tt.code = t.tenant_type
  where t.slug = p_slug
    and t.deleted_at is null;
$$;
