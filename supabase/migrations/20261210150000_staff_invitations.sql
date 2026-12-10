-- =============================================================================
-- DersYap — Personel davetleri (öğretmen kendi hesabıyla girer)
-- =============================================================================
-- Kurum yöneticisi bir personel kaydı için davet bağlantısı oluşturur ve
-- bağlantıyı WhatsApp'tan ya da kopyalayarak iletir (e-posta gönderilmez).
-- Personel bağlantıyı açar, davet edilen e-postayla giriş yapar ya da hesap
-- açar; kabul edince kuruma üye olur ve personel kaydı hesabına bağlanır
-- (staff.membership_id). Öğretmen bundan sonra yalnız kendi çizelgesini görür.
--
-- Bağlantıdaki anahtar veritabanında yalnız SHA-256 özetiyle tutulur.
-- =============================================================================

alter table public.invitations
  add column if not exists staff_id uuid references public.staff (id) on delete cascade;

create index if not exists invitations_staff_id_idx
  on public.invitations (staff_id) where staff_id is not null;

-- -----------------------------------------------------------------------------
-- Davet oluştur: anahtarı bir kez döndürür.
-- -----------------------------------------------------------------------------
create or replace function public.invite_staff(
  p_staff_id uuid,
  p_email text,
  p_role_code text default 'teacher'
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff  public.staff;
  v_email  text := lower(trim(coalesce(p_email, '')));
  v_role   uuid;
  v_tam    boolean;
  v_token  text;
begin
  select * into v_staff from public.staff s
  where s.id = p_staff_id and s.deleted_at is null and s.status <> 'left';
  if v_staff.id is null then
    raise exception 'Personel bulunamadı.' using errcode = '22023';
  end if;

  if not (select private.has_permission(v_staff.tenant_id, 'core.member.manage')) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;

  if v_staff.membership_id is not null then
    raise exception 'Bu personelin zaten bir hesabı var.' using errcode = 'P0001';
  end if;

  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 254 then
    raise exception 'Geçerli bir e-posta adresi girin.' using errcode = '22023';
  end if;

  if p_role_code = 'owner' then
    raise exception 'Kurum sahibi rolüyle davet gönderilemez.' using errcode = '22023';
  end if;

  select r.id, r.grants_all into v_role, v_tam from public.roles r
  where r.tenant_id = v_staff.tenant_id and r.code = p_role_code;
  if v_role is null then
    raise exception 'Rol bulunamadı.' using errcode = '22023';
  end if;

  -- invitations_roles_guard tetikleyicisi bu kontrolü yalnız current_user =
  -- 'authenticated' iken yapar; bu fonksiyon SECURITY DEFINER olduğundan
  -- burada tekrarlanır: tam yetkili rol yalnız kurum sahibinden.
  if v_tam and not (select private.is_tenant_owner(v_staff.tenant_id)) then
    raise exception 'Tam yetkili rolle davet yalnızca kurum sahibinden gönderilebilir.' using errcode = '42501';
  end if;

  -- Aynı personelin bekleyen eski davetleri geçersiz olur.
  update public.invitations
  set revoked_at = now()
  where staff_id = v_staff.id and accepted_at is null and revoked_at is null;

  v_token := encode(extensions.gen_random_bytes(24), 'hex');

  insert into public.invitations (
    tenant_id, email, role_ids, branch_id, invited_by, token_hash, expires_at, staff_id
  )
  values (
    v_staff.tenant_id, v_email, array[v_role], v_staff.branch_id, (select auth.uid()),
    encode(extensions.digest(v_token, 'sha256'), 'hex'), now() + interval '7 days', v_staff.id
  );

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, changes)
  values (v_staff.tenant_id, (select auth.uid()), 'invitation.created', 'staff', v_staff.id,
          jsonb_build_object('email', v_email, 'role', p_role_code));

  return v_token;
end;
$$;

-- -----------------------------------------------------------------------------
-- Bekleyen daveti iptal et.
-- -----------------------------------------------------------------------------
create or replace function public.revoke_staff_invite(p_staff_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant uuid;
begin
  select s.tenant_id into v_tenant from public.staff s where s.id = p_staff_id;
  if v_tenant is null then
    raise exception 'Personel bulunamadı.' using errcode = '22023';
  end if;
  if not (select private.has_permission(v_tenant, 'core.member.manage')) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;

  update public.invitations
  set revoked_at = now()
  where staff_id = p_staff_id and accepted_at is null and revoked_at is null;

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id)
  values (v_tenant, (select auth.uid()), 'invitation.revoked', 'staff', p_staff_id);
end;
$$;

-- -----------------------------------------------------------------------------
-- Davet önizlemesi: bağlantıyı açan kişiye (oturumsuz da) kurum adını ve
-- davetin hangi e-postaya yapıldığını gösterir. Anahtarı bilmeyen bir şey
-- göremez.
-- -----------------------------------------------------------------------------
create or replace function public.invitation_preview(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'tenant_name', t.name,
    'tenant_slug', t.slug,
    'email', i.email,
    'staff_name', s.full_name,
    'role_name', (select r.name from public.roles r where r.id = i.role_ids[1]),
    'status', case
      when i.accepted_at is not null then 'used'
      when i.revoked_at is not null then 'revoked'
      when i.expires_at <= now() then 'expired'
      else 'valid'
    end
  )
  from public.invitations i
  join public.tenants t on t.id = i.tenant_id
  left join public.staff s on s.id = i.staff_id
  where length(coalesce(p_token, '')) between 16 and 200
    and i.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
$$;

-- -----------------------------------------------------------------------------
-- Daveti kabul et: önceki davranış + personel kaydını hesaba bağlama.
-- -----------------------------------------------------------------------------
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

  -- Personel kaydı arşivlendiyse / ayrıldıysa davet geçersizdir.
  if v_invitation.staff_id is not null and not exists (
    select 1 from public.staff s
    where s.id = v_invitation.staff_id and s.deleted_at is null and s.status <> 'left'
  ) then
    raise exception 'Bu davet artık geçerli değil. Kurumunuzla iletişime geçin.' using errcode = '22023';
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

  if v_invitation.staff_id is not null then
    -- Bu hesap başka bir personel kaydına bağlıysa o bağ korunur.
    if not exists (
      select 1 from public.staff s
      where s.membership_id = v_membership.id and s.id <> v_invitation.staff_id
    ) then
      update public.staff
      set membership_id = v_membership.id,
          email = coalesce(nullif(email, ''), v_user_email),
          updated_at = now()
      where id = v_invitation.staff_id
        and tenant_id = v_invitation.tenant_id
        and deleted_at is null
        and membership_id is null;
    end if;
  end if;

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

-- -----------------------------------------------------------------------------
-- Personel arşivlenince ya da ayrılınca bekleyen davetleri iptal edilir.
-- -----------------------------------------------------------------------------
create or replace function private.revoke_staff_invites_on_leave()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted_at is not null or new.status = 'left' then
    update public.invitations
    set revoked_at = now()
    where staff_id = new.id and accepted_at is null and revoked_at is null;
  end if;
  return new;
end;
$$;

drop trigger if exists staff_revoke_invites on public.staff;
create trigger staff_revoke_invites
  after update of deleted_at, status on public.staff
  for each row execute function private.revoke_staff_invites_on_leave();

-- -----------------------------------------------------------------------------
-- Oturumdaki kullanıcının e-postasına yapılmış bekleyen davetler (yalnız kurum
-- ve rol adı). E-posta doğrulaması davet bağlantısının açıldığı tarayıcıdan
-- başka bir yerde yapılırsa kullanıcı kurum açma ekranına düşer; orada
-- uyarılır ve bağlantıyı yeniden açması istenir.
-- -----------------------------------------------------------------------------
create or replace function public.my_pending_invitations()
returns table (tenant_name text, role_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select t.name, (select r.name from public.roles r where r.id = i.role_ids[1])
  from public.invitations i
  join public.tenants t on t.id = i.tenant_id
  where i.accepted_at is null
    and i.revoked_at is null
    and i.expires_at > now()
    and lower(i.email) = (select lower(u.email) from auth.users u where u.id = (select auth.uid()));
$$;

revoke all on function public.my_pending_invitations() from public, anon;
grant execute on function public.my_pending_invitations() to authenticated;

revoke all on function public.invite_staff(uuid, text, text) from public, anon;
revoke all on function public.revoke_staff_invite(uuid) from public, anon;
revoke all on function public.invitation_preview(text) from public;
grant execute on function public.invite_staff(uuid, text, text) to authenticated;
grant execute on function public.revoke_staff_invite(uuid) to authenticated;
grant execute on function public.invitation_preview(text) to anon, authenticated;
