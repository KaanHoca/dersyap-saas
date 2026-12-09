-- =============================================================================
-- DersYap — İletişim: duyurular, mesaj kuyruğu, otomatik bildirimler
-- =============================================================================
-- communication modülü katalogda ve menüde vardı; şeması yoktu.
--
--   message_templates : kurumun olay şablonları (yoksa yerleşik metin kullanılır).
--   announcements     : elle gönderilen duyurular (tüm veliler / bir grup).
--   messages          : giden kutusu. Her mesaj tek alıcı, tek kanal.
--                       queued → sent | failed | cancelled. WhatsApp kanalı
--                       "manual": görevli bağlantıyı açıp gönderir, işaretler.
--
-- Olay → mesaj üretimi veritabanında (tetikleyici + gecelik görev); gönderim
-- uygulama tarafında (/api/mesajlar/isle) sağlayıcıya göre yapılır. SMS ve
-- e-posta sağlayıcısı yapılandırılmamışsa mesajlar kuyrukta bekler.
-- =============================================================================

-- =============================================================================
-- 1) Özellikler
-- =============================================================================
insert into public.module_features
  (module_code, key, name, description, default_enabled, depends_on, requires_modules, sort_order)
values
  ('communication', 'announcements', 'Duyurular',
   'Velilere ya da bir gruba toplu duyuru.', true, '{}', '{}', 10),
  ('communication', 'auto_notifications', 'Otomatik bildirimler',
   'Ders iptali, telafi, ders hatırlatma, paket hakkı azaldı ve gecikmiş taksit bildirimleri.', true, '{}', '{}', 20),
  ('communication', 'sms', 'SMS kanalı',
   'Mesajların SMS sağlayıcısıyla gönderimi (sağlayıcı ayarı gerekir).', false, '{}', '{}', 30),
  ('communication', 'email', 'E-posta kanalı',
   'Mesajların e-postayla gönderimi (e-posta sağlayıcısı gerekir).', true, '{}', '{}', 40),
  ('communication', 'whatsapp', 'WhatsApp (elle)',
   'Mesajı hazır metinle WhatsApp''ta açıp görevlinin göndermesi.', true, '{}', '{}', 50)
on conflict (module_code, key) do nothing;

-- Müzik okulu ve özel ders şablonlarına iletişim modülü.
update public.tenant_types
set default_modules = array_append(default_modules, 'communication')
where code in ('music_school', 'private_tutor')
  and not ('communication' = any (default_modules));

update public.tenant_types
set default_settings = default_settings || '{"communication": {"default_channel": "whatsapp", "reminder_hours_before": 24, "overdue_reminder_days": 3, "recipient": "guardian"}}'::jsonb
where code in ('music_school', 'private_tutor');

-- =============================================================================
-- 2) Tablolar
-- =============================================================================
create table public.message_templates (
  id          uuid primary key default public.uuid_generate_v7(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  -- session_cancelled · makeup_scheduled · lesson_reminder · package_low ·
  -- installment_overdue. Null: serbest şablon (duyuru taslağı).
  event_code  text,
  name        text not null,
  subject     text,
  body        text not null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint message_templates_event_valid check (event_code is null or event_code in (
    'session_cancelled', 'makeup_scheduled', 'lesson_reminder', 'package_low', 'installment_overdue'
  )),
  constraint message_templates_body_length check (length(body) between 1 and 2000)
);

create unique index message_templates_event_unique
  on public.message_templates (tenant_id, event_code) where event_code is not null;
create index message_templates_tenant_idx on public.message_templates (tenant_id);

create table public.announcements (
  id             uuid primary key default public.uuid_generate_v7(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  title          text not null,
  body           text not null,
  -- all_guardians: tüm aktif öğrencilerin velileri · group: bir grubun velileri
  -- · all_students: öğrencilerin kendisi.
  audience       text not null default 'all_guardians',
  class_group_id uuid references public.class_groups(id) on delete set null,
  channel        text not null,
  recipient_count integer not null default 0,
  created_at     timestamptz not null default now(),
  created_by     uuid references auth.users(id) on delete set null,

  constraint announcements_audience_valid check (audience in ('all_guardians', 'group', 'all_students')),
  constraint announcements_channel_valid check (channel in ('sms', 'email', 'whatsapp')),
  constraint announcements_group_consistent check ((audience = 'group') = (class_group_id is not null)),
  constraint announcements_body_length check (length(body) between 1 and 2000),
  constraint announcements_id_tenant_key unique (id, tenant_id),
  constraint announcements_group_same_tenant_fk
    foreign key (class_group_id, tenant_id) references public.class_groups (id, tenant_id)
);

create index announcements_tenant_idx on public.announcements (tenant_id, created_at desc);
create index announcements_group_idx on public.announcements (class_group_id);

create table public.messages (
  id              uuid primary key default public.uuid_generate_v7(),
  tenant_id       uuid not null references public.tenants(id) on delete cascade,
  channel         text not null,
  event_code      text,
  announcement_id uuid references public.announcements(id) on delete set null,
  student_id      uuid references public.students(id) on delete set null,
  guardian_id     uuid references public.guardians(id) on delete set null,
  session_id      uuid references public.sessions(id) on delete set null,
  recipient_name  text,
  recipient_phone text,
  recipient_email text,
  subject         text,
  body            text not null,
  status          text not null default 'queued',
  -- Bu zamandan önce gönderilmez (hatırlatmalar).
  send_after      timestamptz not null default now(),
  attempts        integer not null default 0,
  last_error      text,
  provider_ref    text,
  sent_at         timestamptz,
  -- Aynı olay için ikinci mesajı engeller (ör. "reminder:<ders>:<öğrenci>").
  dedupe_key      text,
  created_at      timestamptz not null default now(),
  created_by      uuid references auth.users(id) on delete set null,

  constraint messages_channel_valid check (channel in ('sms', 'email', 'whatsapp')),
  constraint messages_status_valid check (status in ('queued', 'sent', 'failed', 'cancelled')),
  constraint messages_recipient_present check (
    (channel = 'email' and recipient_email is not null)
    or (channel in ('sms', 'whatsapp') and recipient_phone is not null)
  ),
  constraint messages_announcement_same_tenant_fk
    foreign key (announcement_id, tenant_id) references public.announcements (id, tenant_id),
  constraint messages_student_same_tenant_fk
    foreign key (student_id, tenant_id) references public.students (id, tenant_id),
  constraint messages_guardian_same_tenant_fk
    foreign key (guardian_id, tenant_id) references public.guardians (id, tenant_id),
  constraint messages_session_same_tenant_fk
    foreign key (session_id, tenant_id) references public.sessions (id, tenant_id)
);

create unique index messages_dedupe_unique on public.messages (tenant_id, dedupe_key)
  where dedupe_key is not null;
create index messages_tenant_created_idx on public.messages (tenant_id, created_at desc);
create index messages_queue_idx on public.messages (send_after) where status = 'queued';
create index messages_student_idx on public.messages (student_id);
create index messages_guardian_idx on public.messages (guardian_id);
create index messages_session_idx on public.messages (session_id);
create index messages_announcement_idx on public.messages (announcement_id);

create trigger message_templates_set_updated_at before update on public.message_templates
  for each row execute function private.set_updated_at();

-- =============================================================================
-- 3) RLS
-- =============================================================================
alter table public.message_templates enable row level security;
alter table public.announcements     enable row level security;
alter table public.messages          enable row level security;

create policy message_templates_select on public.message_templates
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'communication.announcement.manage'))
         and (select private.is_module_enabled(tenant_id, 'communication')));
create policy message_templates_write on public.message_templates
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'communication.announcement.manage'))
         and (select private.is_module_enabled(tenant_id, 'communication')))
  with check ((select private.has_permission(tenant_id, 'communication.announcement.manage'))
              and (select private.is_module_enabled(tenant_id, 'communication')));

create policy announcements_select on public.announcements
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'communication.announcement.manage'))
         and (select private.is_module_enabled(tenant_id, 'communication')));
-- Yazma yalnız send_announcement RPC'si üzerinden.

create policy messages_select on public.messages
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'communication.message.send'))
         and (select private.is_module_enabled(tenant_id, 'communication')));
-- Durum güncellemesi (WhatsApp'ta gönderildi, iptal, yeniden dene) gönderim
-- izniyle; içerik değişmez (bkz. guard tetikleyicisi).
create policy messages_update on public.messages
  for update to authenticated
  using ((select private.has_permission(tenant_id, 'communication.message.send'))
         and (select private.is_module_enabled(tenant_id, 'communication')))
  with check ((select private.has_permission(tenant_id, 'communication.message.send'))
              and (select private.is_module_enabled(tenant_id, 'communication')));

grant select, insert, update, delete on public.message_templates to authenticated;
grant select on public.announcements to authenticated;
grant select, update on public.messages to authenticated;

-- İstemci yalnız durum kolonlarını değiştirebilir.
create or replace function private.guard_message_update()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user = 'authenticated' and (
       new.tenant_id is distinct from old.tenant_id
    or new.channel is distinct from old.channel
    or new.body is distinct from old.body
    or new.subject is distinct from old.subject
    or new.recipient_phone is distinct from old.recipient_phone
    or new.recipient_email is distinct from old.recipient_email
    or new.student_id is distinct from old.student_id
    or new.guardian_id is distinct from old.guardian_id
  ) then
    raise exception 'Mesajın içeriği ve alıcısı değiştirilemez.' using errcode = '42501';
  end if;
  if current_user = 'authenticated' and new.status not in ('queued', 'sent', 'cancelled') then
    raise exception 'Geçersiz mesaj durumu.' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger messages_guard_update
  before update on public.messages
  for each row execute function private.guard_message_update();

-- =============================================================================
-- 4) Şablon ve alıcı çözümü
-- =============================================================================

-- Yerleşik metinler. Kurum kendi şablonunu yazınca o kullanılır.
create or replace function private.default_message_template(p_event text)
returns table (subject text, body text)
language sql
immutable
set search_path = ''
as $$
  select t.subject, t.body from (values
    ('session_cancelled', '{{kurum}}: ders iptali',
     'Merhaba {{alici}}, {{ogrenci}} için {{tarih}} {{saat}} tarihli {{ders}} dersi iptal edilmiştir. {{not}}'),
    ('makeup_scheduled', '{{kurum}}: telafi dersi',
     'Merhaba {{alici}}, {{ogrenci}} için {{ders}} telafi dersi {{tarih}} {{saat}} olarak planlanmıştır.'),
    ('lesson_reminder', '{{kurum}}: ders hatırlatma',
     'Merhaba {{alici}}, {{ogrenci}} için {{ders}} dersi {{tarih}} {{saat}}. Görüşmek üzere!'),
    ('package_low', '{{kurum}}: ders paketi',
     'Merhaba {{alici}}, {{ogrenci}} için "{{paket}}" paketinde {{kalan}} ders hakkı kaldı.'),
    ('installment_overdue', '{{kurum}}: ödeme hatırlatma',
     'Merhaba {{alici}}, {{ogrenci}} için {{vade}} vadeli {{tutar}} tutarındaki ödeme gecikmiştir. Bilginize.')
  ) as t(event, subject, body)
  where t.event = p_event;
$$;

-- {{anahtar}} yer tutucularını doldurur; bilinmeyen anahtarlar boş kalır.
create or replace function private.render_message(p_text text, p_vars jsonb)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_out text := p_text;
  v_key text;
  v_val text;
begin
  if v_out is null then
    return null;
  end if;
  for v_key, v_val in select * from jsonb_each_text(p_vars) loop
    v_out := replace(v_out, '{{' || v_key || '}}', coalesce(v_val, ''));
  end loop;
  v_out := regexp_replace(v_out, '\{\{[a-z_]+\}\}', '', 'g');
  return btrim(regexp_replace(v_out, '\s+', ' ', 'g'));
end;
$$;

-- Bir öğrencinin mesaj alıcıları: ayara göre veli (birincil ya da mali
-- sorumlu), öğrencinin kendisi ya da ikisi. Kanala uygun iletişim bilgisi
-- olmayan alıcı dönmez.
create or replace function private.student_recipients(p_student_id uuid, p_channel text)
returns table (guardian_id uuid, name text, phone text, email text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_student public.students;
  v_mode    text;
begin
  select * into v_student from public.students s where s.id = p_student_id and s.deleted_at is null;
  if v_student.id is null then
    return;
  end if;
  v_mode := coalesce(private.module_setting(v_student.tenant_id, 'communication', 'recipient') #>> '{}', 'guardian');

  if v_mode in ('guardian', 'both') then
    return query
      select g.id, g.full_name, g.phone, g.email
      from public.student_guardians sg
      join public.guardians g on g.id = sg.guardian_id and g.deleted_at is null
      where sg.student_id = p_student_id
        and (sg.is_primary or sg.is_financially_responsible)
        and ((p_channel = 'email' and g.email is not null)
             or (p_channel <> 'email' and g.phone is not null))
      order by sg.is_primary desc
      limit 1;
  end if;

  if v_mode in ('student', 'both')
     or (v_mode = 'guardian' and not exists (
       select 1 from public.student_guardians sg
       join public.guardians g on g.id = sg.guardian_id and g.deleted_at is null
       where sg.student_id = p_student_id
         and ((p_channel = 'email' and g.email is not null)
              or (p_channel <> 'email' and g.phone is not null))
     )) then
    if (p_channel = 'email' and v_student.email is not null)
       or (p_channel <> 'email' and v_student.phone is not null) then
      return query select null::uuid, v_student.full_name, v_student.phone, v_student.email;
    end if;
  end if;
end;
$$;

-- Bir olay için öğrencinin alıcılarına mesaj kuyruğa ekler. Otomatik
-- bildirim kapalıysa ya da modül kapalıysa hiçbir şey yapmaz.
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

  v_channel := coalesce(private.module_setting(p_tenant_id, 'communication', 'default_channel') #>> '{}', 'whatsapp');
  if not private.has_feature(p_tenant_id, 'communication.' || v_channel) then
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
      v_rcpt.name, v_rcpt.phone, v_rcpt.email,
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

revoke execute on function private.student_recipients(uuid, text) from public, anon, authenticated;
revoke execute on function private.enqueue_event_message(uuid, text, uuid, jsonb, text, uuid, timestamptz) from public, anon, authenticated;

-- Dersin öğrencileri için ortak değişkenler.
create or replace function private.session_message_vars(p_session_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'ders', coalesce(sb.name, cg.name),
    'tarih', to_char(s.starts_at at time zone t.timezone, 'DD.MM.YYYY'),
    'saat', to_char(s.starts_at at time zone t.timezone, 'HH24:MI'),
    'ogretmen', st.full_name,
    'not', coalesce(s.cancel_reason, '')
  )
  from public.sessions s
  join public.tenants t on t.id = s.tenant_id
  left join public.class_groups cg on cg.id = s.class_group_id
  left join public.courses c on c.id = cg.course_id
  left join public.subjects sb on sb.id = c.subject_id
  left join public.staff st on st.id = s.teacher_id
  where s.id = p_session_id;
$$;

revoke execute on function private.session_message_vars(uuid) from public, anon, authenticated;

-- =============================================================================
-- 5) Olay tetikleyicileri
-- =============================================================================

-- Ders iptal edildi / telafi planlandı. Geçmiş dersler için bildirim yok.
create or replace function private.on_session_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_vars  jsonb;
  v_event text;
  v_rec   record;
begin
  if not private.is_module_enabled(new.tenant_id, 'communication') then
    return null;
  end if;
  if new.starts_at < now() then
    return null;
  end if;

  if tg_op = 'UPDATE' and new.status = 'cancelled' and old.status <> 'cancelled' then
    v_event := 'session_cancelled';
  elsif tg_op = 'INSERT' and new.is_makeup then
    v_event := 'makeup_scheduled';
  else
    return null;
  end if;

  v_vars := private.session_message_vars(new.id);

  for v_rec in
    select e.student_id, st.full_name
    from public.enrollments e
    join public.students st on st.id = e.student_id
    where e.class_group_id = new.class_group_id
      and e.status = 'active'
  loop
    perform private.enqueue_event_message(
      new.tenant_id, v_event, v_rec.student_id,
      v_vars || jsonb_build_object('ogrenci', v_rec.full_name),
      v_event || ':' || new.id || ':' || v_rec.student_id,
      new.id
    );
  end loop;

  return null;
end;
$$;

create trigger sessions_notify_cancel
  after update of status on public.sessions
  for each row
  when (new.status = 'cancelled' and old.status is distinct from 'cancelled')
  execute function private.on_session_notify();

create trigger sessions_notify_makeup
  after insert on public.sessions
  for each row
  when (new.is_makeup)
  execute function private.on_session_notify();

-- Paket hakkı eşiğe indi.
create or replace function private.on_package_usage_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_package   public.student_packages;
  v_remaining integer;
  v_threshold integer;
begin
  select * into v_package from public.student_packages p where p.id = new.student_package_id;
  if v_package.id is null or not private.is_module_enabled(v_package.tenant_id, 'communication') then
    return null;
  end if;

  v_remaining := v_package.lesson_count - private.package_used(v_package.id);
  v_threshold := coalesce((private.module_setting(v_package.tenant_id, 'lesson_packages', 'low_balance_threshold'))::integer, 1);

  if v_remaining <= v_threshold and v_remaining >= 0 then
    perform private.enqueue_event_message(
      v_package.tenant_id, 'package_low', v_package.student_id,
      jsonb_build_object(
        'ogrenci', (select s.full_name from public.students s where s.id = v_package.student_id),
        'paket', v_package.name,
        'kalan', v_remaining::text
      ),
      'package_low:' || v_package.id || ':' || v_remaining
    );
  end if;
  return null;
end;
$$;

create trigger package_usages_notify
  after insert on public.package_usages
  for each row
  when (new.quantity > 0)
  execute function private.on_package_usage_notify();

-- =============================================================================
-- 6) Zamanlanmış bildirimler (gecelik + saatlik)
-- =============================================================================
-- Ders hatırlatma: önümüzdeki reminder_hours_before saat içindeki dersler;
-- mesaj dersten o kadar saat önce gönderilmek üzere kuyruğa girer.
-- Gecikmiş taksit: vadesi overdue_reminder_days gün geçmiş açık taksitler.
create or replace function private.enqueue_scheduled_messages()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant record;
  v_rec    record;
  v_hours  integer;
  v_days   integer;
  v_total  integer := 0;
begin
  for v_tenant in
    select t.id, t.timezone from public.tenants t
    where t.deleted_at is null
      and private.has_feature(t.id, 'communication.auto_notifications')
  loop
    v_hours := coalesce((private.module_setting(v_tenant.id, 'communication', 'reminder_hours_before'))::integer, 24);
    v_days  := coalesce((private.module_setting(v_tenant.id, 'communication', 'overdue_reminder_days'))::integer, 3);

    if v_hours > 0 then
      for v_rec in
        select s.id as session_id, s.starts_at, e.student_id, st.full_name
        from public.sessions s
        join public.enrollments e on e.class_group_id = s.class_group_id and e.status = 'active'
        join public.students st on st.id = e.student_id and st.deleted_at is null
        where s.tenant_id = v_tenant.id
          and s.status = 'scheduled'
          and s.starts_at > now()
          and s.starts_at <= now() + make_interval(hours => v_hours + 1)
      loop
        v_total := v_total + private.enqueue_event_message(
          v_tenant.id, 'lesson_reminder', v_rec.student_id,
          private.session_message_vars(v_rec.session_id) || jsonb_build_object('ogrenci', v_rec.full_name),
          'lesson_reminder:' || v_rec.session_id || ':' || v_rec.student_id,
          v_rec.session_id,
          greatest(now(), v_rec.starts_at - make_interval(hours => v_hours))
        );
      end loop;
    end if;

    if private.is_module_enabled(v_tenant.id, 'finance') and v_days > 0 then
      for v_rec in
        select i.id, i.due_date, i.amount - i.paid_amount as open_amount, fc.student_id, st.full_name
        from public.installments i
        join public.fee_contracts fc on fc.id = i.contract_id and fc.deleted_at is null and fc.status = 'active'
        join public.students st on st.id = fc.student_id and st.deleted_at is null
        where i.tenant_id = v_tenant.id
          and i.paid_amount < i.amount
          and i.due_date = (now() at time zone v_tenant.timezone)::date - v_days
      loop
        v_total := v_total + private.enqueue_event_message(
          v_tenant.id, 'installment_overdue', v_rec.student_id,
          jsonb_build_object(
            'ogrenci', v_rec.full_name,
            'vade', to_char(v_rec.due_date, 'DD.MM.YYYY'),
            'tutar', to_char(v_rec.open_amount, 'FM999G999G990D00') || ' ₺'
          ),
          'installment_overdue:' || v_rec.id
        );
      end loop;
    end if;
  end loop;

  return v_total;
end;
$$;

revoke execute on function private.enqueue_scheduled_messages() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    execute 'create extension if not exists pg_cron';
    execute $cron$select cron.schedule('dersyap-enqueue-messages', '5 * * * *',
      'select private.enqueue_scheduled_messages()')$cron$;
  end if;
exception when others then
  raise notice 'pg_cron kurulamadı: %', sqlerrm;
end;
$$;

-- =============================================================================
-- 7) Duyuru gönderimi
-- =============================================================================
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
  if p_channel not in ('sms', 'email', 'whatsapp')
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

-- Gönderim kuyruğu (yalnız sunucu, service_role): sırası gelmiş mesajları
-- kilitleyerek alır; aynı mesajı iki işleyici almaz.
create or replace function public.claim_queued_messages(
  p_limit     integer default 50,
  p_tenant_id uuid default null,
  -- Yalnız sağlayıcısı yapılandırılmış kanallar alınır; diğerleri kuyrukta bekler.
  p_channels  text[] default array['sms', 'email']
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
      and q.channel in ('sms', 'email')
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

create or replace function public.complete_message(
  p_message_id   uuid,
  p_success      boolean,
  p_provider_ref text default null,
  p_error        text default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.messages
  set status = case when p_success then 'sent'
                    when attempts >= 5 then 'failed'
                    else 'queued' end,
      sent_at = case when p_success then now() else sent_at end,
      provider_ref = coalesce(p_provider_ref, provider_ref),
      last_error = case when p_success then null else left(p_error, 500) end,
      -- Başarısızlıkta bir sonraki deneme biraz ileri.
      send_after = case when p_success then send_after else now() + make_interval(mins => 5 * attempts) end
  where id = p_message_id;
$$;

revoke execute on function public.claim_queued_messages(integer, uuid, text[]) from public, anon, authenticated;
revoke execute on function public.complete_message(uuid, boolean, text, text) from public, anon, authenticated;
grant execute on function public.claim_queued_messages(integer, uuid, text[]) to service_role;
grant execute on function public.complete_message(uuid, boolean, text, text) to service_role;
