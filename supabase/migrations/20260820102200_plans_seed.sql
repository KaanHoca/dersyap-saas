-- =============================================================================
-- DersYap — Plan kataloğu ve eklenti fiyatları (seed)
-- =============================================================================
-- Fiyatlar yer tutucu; süper-admin panelinden güncellenecek. Sektör paketleri
-- bu planların üstüne (varsayılan eklenti seti) oturur.
-- =============================================================================

insert into public.plans (code, name, description, monthly_price, yearly_price, max_students, max_branches, max_staff, sort_order) values
  ('baslangic',   'Başlangıç',   'Küçük kurslar için çekirdek: öğrenci, eğitim yapısı, takvim ve yoklama.', 499,  4990,  50,   1,  5,  10),
  ('profesyonel', 'Profesyonel', 'Büyüyen kurumlar için: finans, ölçme-değerlendirme ve raporlar dahil.',   999,  9990,  300,  3,  25, 20),
  ('kurumsal',    'Kurumsal',    'Çok şubeli kurumlar için sınırsız kapsam ve tüm modüller.',              1999, 19990, null, null, null, 30);

-- Plan → modül kapsamı
insert into public.plan_modules (plan_code, module_code) values
  -- Başlangıç: çekirdek + takvim/yoklama
  ('baslangic', 'core'), ('baslangic', 'students'), ('baslangic', 'academics'), ('baslangic', 'scheduling'),
  -- Profesyonel: + finans, performans, raporlar
  ('profesyonel', 'core'), ('profesyonel', 'students'), ('profesyonel', 'academics'), ('profesyonel', 'scheduling'),
  ('profesyonel', 'finance'), ('profesyonel', 'performance'), ('profesyonel', 'reports'),
  -- Kurumsal: hepsi
  ('kurumsal', 'core'), ('kurumsal', 'students'), ('kurumsal', 'academics'), ('kurumsal', 'scheduling'),
  ('kurumsal', 'finance'), ('kurumsal', 'performance'), ('kurumsal', 'reports'),
  ('kurumsal', 'portal'), ('kurumsal', 'communication'), ('kurumsal', 'hr');

-- Eklenti modüller ve aylık fiyatları (plan dışıysa ayrı alınabilir)
update public.modules set is_addon = true, monthly_price = 199 where code = 'finance';
update public.modules set is_addon = true, monthly_price = 149 where code = 'performance';
update public.modules set is_addon = true, monthly_price = 99  where code = 'reports';
update public.modules set is_addon = true, monthly_price = 129 where code = 'portal';
update public.modules set is_addon = true, monthly_price = 149 where code = 'communication';
update public.modules set is_addon = true, monthly_price = 129 where code = 'hr';

-- Mevcut kiracılara varsayılan plan (demo dahil). Trial'da erişim zaten tam;
-- plan trial sonrası için geçerli.
update public.tenants set plan_code = 'baslangic' where plan_code is null;

-- create_tenant yeni kiracıya varsayılan plan atasın.
create or replace function public.create_tenant(
  p_name        text,
  p_tenant_type text,
  p_slug        text default null,
  p_branch_name text default null
)
returns public.tenants
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id       uuid := (select auth.uid());
  v_tenant        public.tenants;
  v_slug          text;
  v_membership_id uuid;
  v_owner_role_id uuid;
  v_default_mods  text[];
begin
  if v_user_id is null then
    raise exception 'Kurum oluşturmak için oturum açmış olmanız gerekiyor.' using errcode = '28000';
  end if;
  if p_name is null or length(trim(p_name)) < 2 then
    raise exception 'Kurum adı en az 2 karakter olmalıdır.' using errcode = '22023';
  end if;

  select tt.default_modules into v_default_mods
  from public.tenant_types tt where tt.code = p_tenant_type and tt.is_active;
  if v_default_mods is null then
    raise exception 'Geçersiz kurum tipi: %', p_tenant_type using errcode = '22023';
  end if;

  v_slug := private.unique_tenant_slug(coalesce(nullif(trim(p_slug), ''), p_name));

  -- Yeni kurum: 14 gün trial + varsayılan Başlangıç planı.
  insert into public.tenants (name, slug, tenant_type, status, trial_ends_at, plan_code)
  values (trim(p_name), v_slug, p_tenant_type, 'trial', now() + interval '14 days', 'baslangic')
  returning * into v_tenant;

  insert into public.tenant_modules (tenant_id, module_code)
  select v_tenant.id, m.code
  from public.modules m
  where m.is_active and (m.is_core or m.code = any (v_default_mods))
  on conflict do nothing;

  insert into public.roles (tenant_id, code, name, description, is_system, grants_all, sort_order)
  select v_tenant.id, r.code, r.name, r.description, r.is_system, r.grants_all, r.sort_order
  from public.roles r where r.tenant_id is null;

  insert into public.role_permissions (role_id, permission_code)
  select new_role.id, rp.permission_code
  from public.roles new_role
  join public.roles tpl on tpl.tenant_id is null and tpl.code = new_role.code
  join public.role_permissions rp on rp.role_id = tpl.id
  where new_role.tenant_id = v_tenant.id;

  insert into public.branches (tenant_id, name, code)
  values (v_tenant.id, coalesce(nullif(trim(p_branch_name), ''), 'Merkez'), 'merkez');

  insert into public.memberships (tenant_id, user_id, member_type, status, title)
  values (v_tenant.id, v_user_id, 'staff', 'active', 'Kurum Sahibi')
  returning id into v_membership_id;

  select r.id into v_owner_role_id
  from public.roles r where r.tenant_id = v_tenant.id and r.code = 'owner';
  insert into public.membership_roles (membership_id, role_id)
  values (v_membership_id, v_owner_role_id);

  update public.profiles set last_tenant_id = v_tenant.id where id = v_user_id;

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, changes)
  values (v_tenant.id, v_user_id, 'tenant.created', 'tenant', v_tenant.id,
          jsonb_build_object('name', v_tenant.name, 'slug', v_tenant.slug, 'type', p_tenant_type));

  return v_tenant;
end;
$$;
