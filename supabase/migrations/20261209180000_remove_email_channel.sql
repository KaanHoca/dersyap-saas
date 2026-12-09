-- =============================================================================
-- DersYap — E-posta bildirim kanalı kaldırılıyor
-- =============================================================================
-- Veliler yalnız WhatsApp'la (elle gönderim) bilgilendirilir. Sağlayıcıyla
-- giden kanal kalmadığı için gönderim kuyruğu RPC'leri de kaldırılır.
-- Hesap e-postaları (kayıt doğrulama, şifre sıfırlama) Supabase Auth'tadır;
-- bu değişiklikten etkilenmez. Canlıda e-posta kanallı kayıt yoktu.
--
-- messages.subject / recipient_email ve message_templates.subject kolonları
-- geriye dönük uyum için kalır; yeni kayıtlarda e-posta adresi yazılmaz.
-- =============================================================================

-- 1) Özellik kataloğu, kurum seçimleri ve kanal ayarı
delete from public.module_features where module_code = 'communication' and key = 'email';

update public.tenant_modules
set features = features - 'email'
where module_code = 'communication' and features ? 'email';

update public.tenant_modules
set settings = settings - 'default_channel'
where module_code = 'communication' and settings ? 'default_channel';

update public.tenant_types
set default_settings = default_settings #- '{communication,default_channel}'
where default_settings #> '{communication}' ? 'default_channel';

update public.modules
set description = 'Duyurular ve WhatsApp bildirimleri.'
where code = 'communication';

-- 2) Kanal kısıtları
do $$
begin
  if exists (select 1 from public.messages where channel <> 'whatsapp')
     or exists (select 1 from public.announcements where channel <> 'whatsapp') then
    raise exception 'WhatsApp dışı kanallı kayıt var; önce elle temizleyin.';
  end if;
end;
$$;

alter table public.announcements alter column channel set default 'whatsapp';
alter table public.announcements drop constraint announcements_channel_valid;
alter table public.announcements
  add constraint announcements_channel_valid check (channel = 'whatsapp');

alter table public.messages alter column channel set default 'whatsapp';
alter table public.messages drop constraint messages_channel_valid;
alter table public.messages
  add constraint messages_channel_valid check (channel = 'whatsapp');

alter table public.messages drop constraint messages_recipient_present;
alter table public.messages
  add constraint messages_recipient_present check (recipient_phone is not null);

-- 3) Otomatik bildirimler: kanal her zaman WhatsApp
create or replace function private.enqueue_event_message(
  p_tenant_id  uuid,
  p_event      text,
  p_student_id uuid,
  p_vars       jsonb,
  p_dedupe     text,
  p_session_id uuid default null,
  p_send_after timestamptz default now()
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_channel  text;
  v_subject  text;
  v_body     text;
  v_rcpt     record;
  v_count    integer := 0;
  v_vars     jsonb;
begin
  if not private.has_feature(p_tenant_id, 'communication.auto_notifications') then
    return 0;
  end if;

  v_channel := 'whatsapp';
  if not private.has_feature(p_tenant_id, 'communication.whatsapp') then
    return 0;
  end if;

  select mt.subject, mt.body into v_subject, v_body
  from public.message_templates mt
  where mt.tenant_id = p_tenant_id and mt.event_code = p_event and mt.is_active;
  if v_body is null then
    select d.subject, d.body into v_subject, v_body from private.default_message_template(p_event) d;
  end if;
  if v_body is null then
    return 0;
  end if;

  for v_rcpt in select * from private.student_recipients(p_student_id, v_channel) loop
    v_vars := p_vars
      || jsonb_build_object('alici', v_rcpt.name)
      || jsonb_build_object('kurum', (select t.name from public.tenants t where t.id = p_tenant_id));
    insert into public.messages (
      tenant_id, channel, event_code, student_id, guardian_id, session_id,
      recipient_name, recipient_phone, recipient_email, subject, body, send_after, dedupe_key
    )
    values (
      p_tenant_id, v_channel, p_event, p_student_id, v_rcpt.guardian_id, p_session_id,
      v_rcpt.name, v_rcpt.phone, null,
      private.render_message(v_subject, v_vars), private.render_message(v_body, v_vars),
      p_send_after, p_dedupe || ':' || coalesce(v_rcpt.guardian_id::text, 'self')
    )
    on conflict (tenant_id, dedupe_key) where dedupe_key is not null do nothing;
    if found then
      v_count := v_count + 1;
    end if;
  end loop;

  return v_count;
end;
$$;

revoke execute on function private.enqueue_event_message(uuid, text, uuid, jsonb, text, uuid, timestamptz) from public, anon, authenticated;

-- 4) Duyuru gönderimi: yalnız WhatsApp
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
  if p_channel <> 'whatsapp' or not private.has_feature(p_tenant_id, 'communication.whatsapp') then
    raise exception 'WhatsApp kanalı bu kurumda kapalı.' using errcode = 'P0001';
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
        v_rcpt.name, v_rcpt.phone, null,
        private.render_message(trim(p_title), v_vars),
        -- WhatsApp'ta yalnız metin gider: başlık kalın olarak metnin başına eklenir.
        '*' || private.render_message(trim(p_title), v_vars) || '*' || E'\n\n' || private.render_message(trim(p_body), v_vars),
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

-- 5) Sağlayıcı kuyruğu artık yok
drop function public.claim_queued_messages(integer, uuid, text[]);
drop function public.complete_message(uuid, boolean, text, text);
