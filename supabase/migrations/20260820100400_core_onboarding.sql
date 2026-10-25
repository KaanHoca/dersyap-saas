-- =============================================================================
-- DersYap — Kayıt ve kurum kurulum akışı
-- =============================================================================
-- Yeni bir kurumun ayağa kalkması altı ayrı yazma işlemi gerektiriyor: kurum
-- kaydı, modül aktivasyonu, rollerin kopyalanması, rol izinleri, varsayılan
-- şube ve sahibin üyeliği. Bunlar istemciden ayrı ayrı çağrılsaydı, ortada
-- kalan yarım kurulumlar kaçınılmaz olurdu (kurum var ama sahibi yok gibi).
-- Bu yüzden tek bir işlem içinde, tek fonksiyonda yapılıyor.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Slug üretimi
-- -----------------------------------------------------------------------------
-- Türkçe karakterler önce ASCII karşılığına çevriliyor, sonra küçültülüyor.
-- Sıra önemli: 'İ' harfi önce lower() görürse noktalı bir 'i̇' üretir ve
-- ardından gelen regex bunu siler; "İstanbul Eğitim" → "stanbul-egitim" olurdu.
create or replace function public.slugify(input text)
returns text
language sql
immutable
strict
parallel safe
as $$
  select trim(both '-' from
    regexp_replace(
      lower(translate(input, 'ğĞüÜşŞıİöÖçÇâÂîÎûÛ', 'gGuUsSiIoOcCaAiIuU')),
      '[^a-z0-9]+', '-', 'g'
    )
  );
$$;

comment on function public.slugify(text) is
  'Kurum adından URL uyumlu slug üretir. Türkçe karakterleri ASCII karşılığına çevirir.';

-- Slug çakışırsa sonuna sayı ekleyerek boşta olan ilk değeri bulur.
create or replace function private.unique_tenant_slug(p_base text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_base      text := public.slugify(p_base);
  v_candidate text;
  v_counter   integer := 1;
begin
  -- Slug kısıtı en az 3 karakter istiyor; kısa adlar için dolgu ekle.
  if v_base is null or length(v_base) < 3 then
    v_base := 'kurum-' || substr(replace(extensions.gen_random_uuid()::text, '-', ''), 1, 6);
  end if;

  v_base := substr(v_base, 1, 40);
  v_candidate := v_base;

  while exists (select 1 from public.tenants t where t.slug = v_candidate) loop
    v_counter := v_counter + 1;
    v_candidate := v_base || '-' || v_counter;
  end loop;

  return v_candidate;
end;
$$;

-- -----------------------------------------------------------------------------
-- Yeni kullanıcı → profil
-- -----------------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, first_name, last_name, phone)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'last_name', ''),
    new.raw_user_meta_data ->> 'phone'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- Kurum oluşturma
-- -----------------------------------------------------------------------------
create or replace function public.create_tenant(
  p_name        text,
  p_tenant_type text,
  p_slug        text default null,
  p_branch_name text default null
)
returns public.tenants
language plpgsql
security definer
set search_path = ''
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
    raise exception 'Kurum oluşturmak için oturum açmış olmanız gerekiyor.'
      using errcode = '28000';
  end if;

  if p_name is null or length(trim(p_name)) < 2 then
    raise exception 'Kurum adı en az 2 karakter olmalıdır.'
      using errcode = '22023';
  end if;

  select tt.default_modules into v_default_mods
  from public.tenant_types tt
  where tt.code = p_tenant_type and tt.is_active;

  if v_default_mods is null then
    raise exception 'Geçersiz kurum tipi: %', p_tenant_type
      using errcode = '22023';
  end if;

  v_slug := private.unique_tenant_slug(coalesce(nullif(trim(p_slug), ''), p_name));

  -- 1) Kurum kaydı. Deneme süresi 14 gün.
  insert into public.tenants (name, slug, tenant_type, status, trial_ends_at)
  values (trim(p_name), v_slug, p_tenant_type, 'trial', now() + interval '14 days')
  returning * into v_tenant;

  -- 2) Kurum tipinin varsayılan modülleri açılır. Çekirdek modüller listede
  --    olmasa bile eklenir; onlarsız platform çalışmaz.
  insert into public.tenant_modules (tenant_id, module_code)
  select v_tenant.id, m.code
  from public.modules m
  where m.is_active
    and (m.is_core or m.code = any (v_default_mods))
  on conflict do nothing;

  -- 3) Sistem rolleri kiracıya kopyalanır. Kopya olmasaydı kurum kendi
  --    rollerini düzenlediğinde tüm kiracıları etkilerdi.
  insert into public.roles (tenant_id, code, name, description, is_system, grants_all, sort_order)
  select v_tenant.id, r.code, r.name, r.description, r.is_system, r.grants_all, r.sort_order
  from public.roles r
  where r.tenant_id is null;

  -- 4) Şablon rollerin izinleri, yeni kopyalara aynen aktarılır.
  insert into public.role_permissions (role_id, permission_code)
  select new_role.id, rp.permission_code
  from public.roles new_role
  join public.roles tpl on tpl.tenant_id is null and tpl.code = new_role.code
  join public.role_permissions rp on rp.role_id = tpl.id
  where new_role.tenant_id = v_tenant.id;

  -- 5) Varsayılan şube. Tek şubeli kurumlar bunu hiç görmez ama tüm kayıtlar
  --    bir şubeye bağlanabilsin diye baştan var olması gerekiyor.
  insert into public.branches (tenant_id, name, code)
  values (v_tenant.id, coalesce(nullif(trim(p_branch_name), ''), 'Merkez'), 'merkez');

  -- 6) Kurucuyu sahip olarak ekle.
  insert into public.memberships (tenant_id, user_id, member_type, status, title)
  values (v_tenant.id, v_user_id, 'staff', 'active', 'Kurum Sahibi')
  returning id into v_membership_id;

  select r.id into v_owner_role_id
  from public.roles r
  where r.tenant_id = v_tenant.id and r.code = 'owner';

  insert into public.membership_roles (membership_id, role_id)
  values (v_membership_id, v_owner_role_id);

  -- 7) Girişte bu kuruma yönlendirilsin.
  update public.profiles
  set last_tenant_id = v_tenant.id
  where id = v_user_id;

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, changes)
  values (v_tenant.id, v_user_id, 'tenant.created', 'tenant', v_tenant.id,
          jsonb_build_object('name', v_tenant.name, 'slug', v_tenant.slug, 'type', p_tenant_type));

  return v_tenant;
end;
$$;

comment on function public.create_tenant(text, text, text, text) is
  'Yeni kurum oluşturur; modülleri, rolleri, varsayılan şubeyi ve sahibin üyeliğini tek işlemde kurar.';

revoke execute on function public.create_tenant(text, text, text, text) from public, anon;
grant execute on function public.create_tenant(text, text, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Davet kabulü
-- -----------------------------------------------------------------------------
-- Ham token yalnızca e-postadaki bağlantıda bulunur; veritabanında sha256
-- karşılığı saklanır. Böylece veritabanını okuyabilen biri davetleri
-- kullanamaz.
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

  -- Davet, gönderildiği e-posta adresine bağlıdır. Bağlantıyı ele geçiren
  -- başka bir hesap kabul edememeli.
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
  select v_membership.id, unnest(v_invitation.role_ids)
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
