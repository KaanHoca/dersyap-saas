-- =============================================================================
-- DersYap — SMS kanalı kaldırılıyor
-- =============================================================================
-- SMS sağlayıcısı (Netgsm) kullanılmayacak. Mesaj kanalları: e-posta (Resend)
-- ve WhatsApp (elle gönderim). Canlıda SMS kanallı mesaj/duyuru yoktu.
-- =============================================================================

-- 1) Özellik kataloğu ve kurum seçimleri
delete from public.module_features where module_code = 'communication' and key = 'sms';

update public.tenant_modules
set features = features - 'sms'
where module_code = 'communication' and features ? 'sms';

-- Otomatik bildirim kanalı SMS seçilmişse WhatsApp'a döner.
update public.tenant_modules
set settings = jsonb_set(settings, '{default_channel}', '"whatsapp"')
where module_code = 'communication' and settings ->> 'default_channel' = 'sms';

update public.tenant_types
set default_settings = jsonb_set(default_settings, '{communication,default_channel}', '"whatsapp"')
where default_settings #>> '{communication,default_channel}' = 'sms';

-- 2) Katalog metinleri
update public.modules
set description = 'Duyuru, mesajlaşma, WhatsApp ve e-posta bildirimleri.'
where code = 'communication';

update public.permissions
set name = 'Mesaj gönder', description = 'Duyuru ve bildirim mesajları.'
where code = 'communication.message.send';

-- 3) Kanal kısıtları
-- SMS kanallı kayıt kalmışsa kısıt eklenemez; migration anlaşılır bir mesajla
-- durur (canlıda 2026-12-09'da hiç yoktu).
do $$
begin
  if exists (select 1 from public.messages where channel = 'sms')
     or exists (select 1 from public.announcements where channel = 'sms') then
    raise exception 'SMS kanallı kayıt var; önce elle temizleyin.';
  end if;
end;
$$;

alter table public.announcements drop constraint announcements_channel_valid;
alter table public.announcements
  add constraint announcements_channel_valid check (channel in ('email', 'whatsapp'));

alter table public.messages drop constraint messages_channel_valid;
alter table public.messages
  add constraint messages_channel_valid check (channel in ('email', 'whatsapp'));

alter table public.messages drop constraint messages_recipient_present;
alter table public.messages
  add constraint messages_recipient_present check (
    (channel = 'email' and recipient_email is not null)
    or (channel = 'whatsapp' and recipient_phone is not null)
  );

-- 4) Duyuru gönderimi: yalnız e-posta ve WhatsApp
create or replace function public.send_announcement(
  p_tenant_id      uuid,
  p_title          text,
  p_body           text,
  p_audience       text,
  p_channel        text,
  p_class_group_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id      uuid;
  v_count   integer := 0;
  v_student record;
  v_rcpt    record;
  v_vars    jsonb;
  v_kurum   text;
begin
  if not (select private.has_permission(p_tenant_id, 'communication.announcement.manage'))
     or not (select private.has_permission(p_tenant_id, 'communication.message.send')) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;
  if not private.has_feature(p_tenant_id, 'communication.announcements') then
    raise exception 'Duyurular bu kurumda kapalı.' using errcode = 'P0001';
  end if;
  if p_channel not in ('email', 'whatsapp')
     or not private.has_feature(p_tenant_id, 'communication.' || p_channel) then
    raise exception 'Bu kanal kullanılamıyor.' using errcode = 'P0001';
  end if;
  if p_audience = 'group' and p_class_group_id is null then
    raise exception 'Grup seçin.' using errcode = '22023';
  end if;

  select t.name into v_kurum from public.tenants t where t.id = p_tenant_id;

  insert into public.announcements (tenant_id, title, body, audience, class_group_id, channel, created_by)
  values (p_tenant_id, trim(p_title), trim(p_body), p_audience,
          case when p_audience = 'group' then p_class_group_id end, p_channel, (select auth.uid()))
  returning id into v_id;

  for v_student in
    select distinct st.id, st.full_name
    from public.students st
    where st.tenant_id = p_tenant_id
      and st.deleted_at is null
      and st.status = 'active'
      and (p_audience <> 'group' or exists (
        select 1 from public.enrollments e
        where e.student_id = st.id and e.class_group_id = p_class_group_id and e.status = 'active'
      ))
  loop
    for v_rcpt in
      select * from private.student_recipients(v_student.id, p_channel) r
      where p_audience <> 'all_students' or r.guardian_id is null
    loop
      v_vars := jsonb_build_object('alici', v_rcpt.name, 'ogrenci', v_student.full_name, 'kurum', v_kurum);
      insert into public.messages (
        tenant_id, channel, announcement_id, student_id, guardian_id,
        recipient_name, recipient_phone, recipient_email, subject, body, created_by, dedupe_key
      )
      values (
        p_tenant_id, p_channel, v_id, v_student.id, v_rcpt.guardian_id,
        v_rcpt.name, v_rcpt.phone, v_rcpt.email,
        private.render_message(trim(p_title), v_vars), private.render_message(trim(p_body), v_vars),
        (select auth.uid()),
        -- Kardeşlerin ortak velisine aynı duyuru bir kez gider.
        'announcement:' || v_id || ':' || coalesce(v_rcpt.guardian_id::text, v_student.id::text)
      )
      on conflict (tenant_id, dedupe_key) where dedupe_key is not null do nothing;
      if found then
        v_count := v_count + 1;
      end if;
    end loop;
  end loop;

  update public.announcements set recipient_count = v_count where id = v_id;
  return v_id;
end;
$$;

revoke execute on function public.send_announcement(uuid, text, text, text, text, uuid) from public, anon;
grant execute on function public.send_announcement(uuid, text, text, text, text, uuid) to authenticated;

-- 5) Gönderim kuyruğu: sağlayıcıyla giden tek kanal e-posta
create or replace function public.claim_queued_messages(
  p_limit     integer default 50,
  p_tenant_id uuid default null,
  p_channels  text[] default array['email']
)
returns setof public.messages
language sql
security definer
set search_path = ''
as $$
  update public.messages m
  set attempts = m.attempts + 1
  where m.id in (
    select q.id from public.messages q
    where q.status = 'queued'
      and q.channel = 'email'
      and q.channel = any (p_channels)
      and q.send_after <= now()
      and q.attempts < 5
      and (p_tenant_id is null or q.tenant_id = p_tenant_id)
    order by q.send_after
    limit least(greatest(p_limit, 1), 500)
    for update skip locked
  )
  returning m.*;
$$;

revoke execute on function public.claim_queued_messages(integer, uuid, text[]) from public, anon, authenticated;
grant execute on function public.claim_queued_messages(integer, uuid, text[]) to service_role;
