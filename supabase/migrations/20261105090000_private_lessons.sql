-- =============================================================================
-- DersYap — Bireysel dersler ve ders işlemleri
-- =============================================================================
-- Müzik okulu gibi birebir ders veren kurumlar için:
--
--   * class_groups.group_type: 'group' (sınıf/grup) ya da 'private' (bireysel).
--     Bireysel ders tek kişilik bir gruptur; takvim, yoklama, hakediş, portal
--     RLS'i ve çakışma kısıtları olduğu gibi çalışır. Ekranda "grup" sözcüğü
--     bireysel kayıtta görünmez.
--   * Ders iptali (iptal eden taraf + geç iptal), telafi, erteleme.
--   * Kayıt sonlanınca / kural değişince gelecekteki planlı derslerin
--     temizlenmesi (önceden takvimde kalıyorlardı).
--   * Kayıt dondurma, öğretmen müsaitliği, deneme dersi, ileri ders üretimi.
--   * Kurum tipi şablonuna varsayılan özellik ve ayarlar.
--
-- Zaman hesapları (geç iptal, ileri üretim) SQL'de now() ile yapılır.
-- =============================================================================

-- =============================================================================
-- 1) Şema
-- =============================================================================
alter table public.class_groups
  add column group_type text not null default 'group',
  -- Bireysel derste ders başı ücret; ders başı faturalamada ve sihirbazda
  -- öneri olarak kullanılır.
  add column lesson_fee numeric(12,2),
  add constraint class_groups_type_valid check (group_type in ('group', 'private')),
  add constraint class_groups_lesson_fee_non_negative check (lesson_fee is null or lesson_fee >= 0);

create index class_groups_tenant_type_idx on public.class_groups (tenant_id, group_type)
  where deleted_at is null;

comment on column public.class_groups.group_type is
  'group: sınıf/grup dersi. private: bireysel ders (tek öğrencili kayıt kabı).';

alter table public.sessions
  -- Dersi kim iptal etti: öğrenci, öğretmen ya da kurum. Geç iptal ve telafi
  -- hakkı buna göre belirlenir.
  add column cancelled_by_party text,
  -- Öğrencinin, kurumun belirlediği süreden (late_cancel_hours) daha kısa
  -- süre kala yaptığı iptal. İptal anında SQL'de hesaplanır.
  add column is_late_cancel boolean not null default false,
  add constraint sessions_cancel_party_valid check (
    cancelled_by_party is null or cancelled_by_party in ('student', 'teacher', 'institution')
  );

-- Telafi bekleyen iptaller için.
create index sessions_cancelled_idx on public.sessions (tenant_id, starts_at)
  where status = 'cancelled';

alter table public.enrollments
  add column frozen_from  date,
  add column frozen_until date,
  add constraint enrollments_freeze_dates check (
    frozen_until is null or frozen_from is null or frozen_until >= frozen_from
  );

-- -----------------------------------------------------------------------------
-- Öğretmen müsaitliği
-- -----------------------------------------------------------------------------
create table public.staff_availability (
  id           uuid primary key default public.uuid_generate_v7(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  staff_id     uuid not null references public.staff(id) on delete cascade,
  day_of_week  smallint not null,
  start_time   time not null,
  end_time     time not null,
  created_at   timestamptz not null default now(),

  constraint staff_availability_day_valid check (day_of_week between 1 and 7),
  constraint staff_availability_time_ordered check (end_time > start_time),
  constraint staff_availability_staff_same_tenant_fk
    foreign key (staff_id, tenant_id) references public.staff (id, tenant_id)
);

create index staff_availability_staff_idx on public.staff_availability (staff_id, day_of_week);
create index staff_availability_tenant_idx on public.staff_availability (tenant_id);

comment on table public.staff_availability is
  'Öğretmenin haftalık müsait saatleri. Kayıt yoksa öğretmen her saatte müsait sayılır.';

alter table public.staff_availability enable row level security;

create policy staff_availability_select_member on public.staff_availability
  for select to authenticated
  using (tenant_id in (select private.current_tenant_ids()));

create policy staff_availability_write_permitted on public.staff_availability
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'hr.staff.manage')))
  with check ((select private.has_permission(tenant_id, 'hr.staff.manage')));

grant select, insert, update, delete on public.staff_availability to authenticated;

-- Deneme dersinin bağlandığı ders.
alter table public.leads
  add column trial_session_id uuid references public.sessions(id) on delete set null,
  add constraint leads_trial_session_same_tenant_fk
    foreign key (trial_session_id, tenant_id) references public.sessions (id, tenant_id);

create index leads_trial_session_idx on public.leads (trial_session_id);

-- =============================================================================
-- 2) Özellik kataloğu
-- =============================================================================
insert into public.module_features
  (module_code, key, name, description, default_enabled, depends_on, requires_modules, sort_order)
values
  ('academics', 'private_lessons', 'Bireysel dersler',
   'Birebir ders kaydı: öğrenci, enstrüman/branş, öğretmen ve haftalık saat tek adımda.',
   false, '{}', '{scheduling}', 70),
  ('academics', 'room_equipment', 'Oda donanımı',
   'Dersliklerde donanım listesi (piyano, davul seti, projeksiyon) ve ders yerleştirirken gösterimi.',
   true, '{academics.classrooms}', '{}', 80),
  ('academics', 'enrollment_freeze', 'Kayıt dondurma',
   'Öğrencinin kaydını bir tarih aralığı için dondurma; o aralıktaki dersler kaldırılır.',
   true, '{}', '{}', 90),

  ('scheduling', 'cancellation', 'İptal kaydı',
   'Ders iptalinde iptal eden taraf, gerekçe ve geç iptal takibi.',
   true, '{}', '{}', 30),
  ('scheduling', 'makeup', 'Telafi ve erteleme',
   'İptal edilen dersin telafisini planlama, dersi başka bir saate erteleme.',
   true, '{scheduling.cancellation}', '{}', 40),
  ('scheduling', 'lesson_notes', 'Ders notu',
   'Öğretmenin derste çalışılan konu ve sonraki derse ödev notu.',
   true, '{}', '{}', 50),
  ('scheduling', 'rolling_generation', 'Otomatik ileri ders üretimi',
   'Bitiş tarihi olmayan haftalık derslerin her gece belirli bir hafta ilerisine kadar üretilmesi.',
   false, '{}', '{}', 60),

  ('hr', 'availability', 'Öğretmen müsaitliği',
   'Öğretmenin haftalık müsait saatleri; ders yerleştirirken müsaitlik dışı uyarısı.',
   false, '{}', '{}', 30),

  ('crm', 'trial_lesson', 'Deneme dersi',
   'Adaya takvimde deneme dersi planlama.',
   true, '{academics.private_lessons}', '{scheduling}', 40)
on conflict (module_code, key) do nothing;

-- =============================================================================
-- 3) Yardımcılar
-- =============================================================================

-- Kurumun bir modül ayarı (tenant_modules.settings). Kayıt yoksa null; çağıran
-- varsayılanı coalesce ile verir (varsayılanlar src/lib/modules/settings.ts ile
-- aynı tutulmalı).
create or replace function private.module_setting(p_tenant_id uuid, p_module text, p_key text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select tm.settings -> p_key
  from public.tenant_modules tm
  where tm.tenant_id = p_tenant_id and tm.module_code = p_module;
$$;

grant execute on function private.module_setting(uuid, text, text) to authenticated;

-- Bir zaman aralığında ders çakışmaları. Öğretmen, oda ve (grubun aktif
-- öğrencileri üzerinden) öğrenci çakışmasını; öğretmenin müsaitliğini ve
-- tatili denetler. Engel değil bilgi döndürür: oda ve öğretmen çakışmasını
-- zaten exclusion kısıtları engelliyor; öğrenci çakışması ve müsaitlik
-- uyarıdır.
create or replace function private.interval_conflicts(
  p_tenant_id   uuid,
  p_starts_at   timestamptz,
  p_ends_at     timestamptz,
  p_teacher_id  uuid,
  p_classroom_id uuid,
  p_student_ids uuid[],
  p_exclude_session_id uuid default null
)
returns table (kind text, detail text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_timezone text;
  v_local_start timestamp;
  v_local_end   timestamp;
begin
  select t.timezone into v_timezone from public.tenants t where t.id = p_tenant_id;
  v_local_start := p_starts_at at time zone v_timezone;
  v_local_end   := p_ends_at at time zone v_timezone;

  if p_teacher_id is not null then
    return query
      select 'teacher'::text,
             coalesce(cg.name, 'Ders') || ' · ' ||
               to_char(s.starts_at at time zone v_timezone, 'HH24:MI') || '–' ||
               to_char(s.ends_at at time zone v_timezone, 'HH24:MI')
      from public.sessions s
      left join public.class_groups cg on cg.id = s.class_group_id
      where s.tenant_id = p_tenant_id
        and s.teacher_id = p_teacher_id
        and s.status <> 'cancelled'
        and (p_exclude_session_id is null or s.id <> p_exclude_session_id)
        and tstzrange(s.starts_at, s.ends_at) && tstzrange(p_starts_at, p_ends_at);

    -- Müsaitlik: öğretmenin hiç kaydı yoksa her saat müsait.
    if exists (select 1 from public.staff_availability a where a.staff_id = p_teacher_id)
       and not exists (
         select 1 from public.staff_availability a
         where a.staff_id = p_teacher_id
           and a.day_of_week = extract(isodow from v_local_start)
           and a.start_time <= v_local_start::time
           and a.end_time >= v_local_end::time
       ) then
      return query select 'availability'::text, 'Öğretmenin müsait saatleri dışında'::text;
    end if;
  end if;

  if p_classroom_id is not null then
    return query
      select 'classroom'::text,
             coalesce(cg.name, 'Ders') || ' · ' ||
               to_char(s.starts_at at time zone v_timezone, 'HH24:MI') || '–' ||
               to_char(s.ends_at at time zone v_timezone, 'HH24:MI')
      from public.sessions s
      left join public.class_groups cg on cg.id = s.class_group_id
      where s.tenant_id = p_tenant_id
        and s.classroom_id = p_classroom_id
        and s.status <> 'cancelled'
        and (p_exclude_session_id is null or s.id <> p_exclude_session_id)
        and tstzrange(s.starts_at, s.ends_at) && tstzrange(p_starts_at, p_ends_at);
  end if;

  if p_student_ids is not null and cardinality(p_student_ids) > 0 then
    return query
      select distinct 'student'::text,
             st.full_name || ': ' || coalesce(cg.name, 'Ders') || ' · ' ||
               to_char(s.starts_at at time zone v_timezone, 'HH24:MI') || '–' ||
               to_char(s.ends_at at time zone v_timezone, 'HH24:MI')
      from public.sessions s
      join public.class_groups cg on cg.id = s.class_group_id
      join public.enrollments e
        on e.class_group_id = s.class_group_id and e.status in ('active', 'frozen')
      join public.students st on st.id = e.student_id
      where s.tenant_id = p_tenant_id
        and e.student_id = any (p_student_ids)
        and s.status <> 'cancelled'
        and (p_exclude_session_id is null or s.id <> p_exclude_session_id)
        and tstzrange(s.starts_at, s.ends_at) && tstzrange(p_starts_at, p_ends_at);
  end if;

  if public.is_holiday(p_tenant_id, v_local_start::date) then
    return query select 'holiday'::text, 'Tatil günü'::text;
  end if;
end;
$$;

grant execute on function private.interval_conflicts(uuid, timestamptz, timestamptz, uuid, uuid, uuid[], uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Tek bir ders aralığı için çakışma önizlemesi (ders taşıma, telafi, ek ders).
-- -----------------------------------------------------------------------------
create or replace function public.check_session_conflicts(
  p_tenant_id      uuid,
  p_starts_at      timestamptz,
  p_ends_at        timestamptz,
  p_teacher_id     uuid default null,
  p_classroom_id   uuid default null,
  p_class_group_id uuid default null,
  p_student_ids    uuid[] default null,
  p_exclude_session_id uuid default null
)
returns table (kind text, detail text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_students uuid[];
begin
  if not (select private.has_permission(p_tenant_id, 'scheduling.session.read')) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;

  v_students := coalesce(p_student_ids, '{}');
  if p_class_group_id is not null then
    v_students := v_students || array(
      select e.student_id from public.enrollments e
      where e.class_group_id = p_class_group_id
        and e.tenant_id = p_tenant_id
        and e.status = 'active'
    );
  end if;

  return query
    select c.kind, c.detail
    from private.interval_conflicts(
      p_tenant_id, p_starts_at, p_ends_at, p_teacher_id, p_classroom_id,
      v_students, p_exclude_session_id
    ) c;
end;
$$;

-- -----------------------------------------------------------------------------
-- Haftalık bir saat için çakışma önizlemesi (bireysel ders sihirbazı).
-- -----------------------------------------------------------------------------
create or replace function public.check_slot_conflicts(
  p_tenant_id    uuid,
  p_day_of_week  smallint,
  p_start_time   time,
  p_end_time     time,
  p_from         date,
  p_to           date,
  p_teacher_id   uuid default null,
  p_classroom_id uuid default null,
  p_student_ids  uuid[] default null
)
returns table (on_date date, kind text, detail text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_timezone text;
  v_date     date;
begin
  if not (select private.has_permission(p_tenant_id, 'scheduling.session.read')) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;
  if p_to < p_from or p_to > p_from + 400 then
    raise exception 'Geçersiz tarih aralığı.' using errcode = '22023';
  end if;

  select t.timezone into v_timezone from public.tenants t where t.id = p_tenant_id;

  for v_date in
    select d::date from generate_series(p_from, p_to, interval '1 day') d
    where extract(isodow from d) = p_day_of_week
  loop
    return query
      select v_date, c.kind, c.detail
      from private.interval_conflicts(
        p_tenant_id,
        (v_date + p_start_time) at time zone v_timezone,
        (v_date + p_end_time) at time zone v_timezone,
        p_teacher_id, p_classroom_id, coalesce(p_student_ids, '{}'), null
      ) c;
  end loop;
end;
$$;

revoke execute on function public.check_session_conflicts(uuid, timestamptz, timestamptz, uuid, uuid, uuid, uuid[], uuid) from public, anon;
revoke execute on function public.check_slot_conflicts(uuid, smallint, time, time, date, date, uuid, uuid, uuid[]) from public, anon;
grant execute on function public.check_session_conflicts(uuid, timestamptz, timestamptz, uuid, uuid, uuid, uuid[], uuid) to authenticated;
grant execute on function public.check_slot_conflicts(uuid, smallint, time, time, date, date, uuid, uuid, uuid[]) to authenticated;

-- =============================================================================
-- 4) Ders üretimi: çakışan tarihleri de döndür, dondurulmuş aralığı atla
-- =============================================================================
drop function if exists public.generate_sessions_for_group(uuid, date, date);

create or replace function public.generate_sessions_for_group(
  p_class_group_id uuid,
  p_from date default null,
  p_to   date default null
)
returns table (
  created  integer,
  holidays integer,
  conflicts integer,
  conflict_dates date[]
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_group      public.class_groups;
  v_timezone   text;
  v_from       date;
  v_to         date;
  v_series     public.session_series;
  v_date       date;
  v_starts_at  timestamptz;
  v_ends_at    timestamptz;
  v_created    integer := 0;
  v_holidays   integer := 0;
  v_conflicts  integer := 0;
  v_conflict_dates date[] := '{}';
begin
  select * into v_group from public.class_groups g where g.id = p_class_group_id;

  if v_group.id is null then
    raise exception 'Sınıf/grup bulunamadı.' using errcode = '22023';
  end if;

  select t.timezone into v_timezone
  from public.tenants t where t.id = v_group.tenant_id;

  v_from := coalesce(p_from, v_group.start_date, current_date);
  v_to   := coalesce(p_to, v_group.end_date, v_from + interval '16 weeks');

  if v_to < v_from then
    raise exception 'Bitiş tarihi başlangıçtan önce olamaz.' using errcode = '22023';
  end if;

  if v_to > v_from + interval '1 year' then
    raise exception 'Ders üretimi en fazla bir yıllık aralık için yapılabilir.'
      using errcode = '22023';
  end if;

  for v_series in
    select * from public.session_series s
    where s.class_group_id = p_class_group_id and s.is_active
  loop
    for v_date in
      select d::date
      from generate_series(
        greatest(v_from, v_series.valid_from),
        least(v_to, coalesce(v_series.valid_until, v_to)),
        interval '1 day'
      ) d
      where extract(isodow from d) = v_series.day_of_week
    loop
      if public.is_holiday(v_group.tenant_id, v_date) then
        v_holidays := v_holidays + 1;
        continue;
      end if;

      -- Bireysel derste öğrencinin kaydı bu tarihte dondurulmuşsa ders yok.
      if v_group.group_type = 'private' and exists (
        select 1 from public.enrollments e
        where e.class_group_id = v_group.id
          and e.status = 'frozen'
          and v_date between coalesce(e.frozen_from, v_date) and coalesce(e.frozen_until, v_date)
      ) then
        continue;
      end if;

      v_starts_at := (v_date + v_series.start_time) at time zone v_timezone;
      v_ends_at   := (v_date + v_series.end_time) at time zone v_timezone;

      begin
        insert into public.sessions (
          tenant_id, class_group_id, branch_id, series_id,
          teacher_id, classroom_id, starts_at, ends_at, created_by
        )
        values (
          v_group.tenant_id,
          v_group.id,
          v_group.branch_id,
          v_series.id,
          coalesce(v_series.teacher_id, v_group.primary_teacher_id),
          coalesce(v_series.classroom_id, v_group.classroom_id),
          v_starts_at,
          v_ends_at,
          (select auth.uid())
        );
        v_created := v_created + 1;
      exception
        when unique_violation then
          null;
        when exclusion_violation then
          v_conflicts := v_conflicts + 1;
          v_conflict_dates := v_conflict_dates || v_date;
      end;
    end loop;
  end loop;

  return query select v_created, v_holidays, v_conflicts, v_conflict_dates;
end;
$$;

comment on function public.generate_sessions_for_group(uuid, date, date) is
  'Grubun tekrar kurallarından ders oturumları üretir. Tatilleri ve dondurulmuş bireysel kayıtları atlar, çakışan tarihleri döndürür.';

revoke execute on function public.generate_sessions_for_group(uuid, date, date) from public, anon;
grant execute on function public.generate_sessions_for_group(uuid, date, date) to authenticated;

-- =============================================================================
-- 5) Bireysel ders kaydı
-- =============================================================================
-- Tek işlemde: (gerekirse) program, bireysel grup, kayıt, haftalık kural ve
-- dersler. Öğrenci başına beş ekran adımını bire indirir.
--
-- SECURITY DEFINER: danışma rolü program oluşturma iznine sahip değil ama
-- bireysel kayıt açabilmeli. İzinler içeride açıkça denetlenir; tüm kimlikler
-- kurum tutarlılığı için bileşik yabancı anahtarlarla korunur.
create or replace function public.create_private_lesson(
  p_student_id   uuid,
  p_subject_id   uuid,
  p_teacher_id   uuid,
  p_day_of_week  smallint,
  p_start_time   time,
  p_end_time     time,
  p_start_date   date,
  p_end_date     date default null,
  p_classroom_id uuid default null,
  p_course_id    uuid default null,
  p_lesson_fee   numeric default null,
  p_name         text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student   public.students;
  v_subject   public.subjects;
  v_course_id uuid := p_course_id;
  v_group_id  uuid;
  v_minutes   integer;
  v_weeks     integer;
  v_to        date;
begin
  select * into v_student from public.students s
  where s.id = p_student_id and s.deleted_at is null;
  if v_student.id is null then
    raise exception 'Öğrenci bulunamadı.' using errcode = '22023';
  end if;

  if not (select private.has_permission(v_student.tenant_id, 'academics.enrollment.manage'))
     or not (select private.has_permission(v_student.tenant_id, 'scheduling.session.manage')) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;
  if not private.has_feature(v_student.tenant_id, 'academics.private_lessons') then
    raise exception 'Bireysel ders özelliği bu kurumda kapalı.' using errcode = 'P0001';
  end if;

  if p_day_of_week not between 1 and 7 or p_end_time <= p_start_time then
    raise exception 'Gün veya saat geçersiz.' using errcode = '22023';
  end if;
  if p_end_date is not null and p_end_date < p_start_date then
    raise exception 'Bitiş tarihi başlangıçtan önce olamaz.' using errcode = '22023';
  end if;

  v_minutes := (extract(epoch from (p_end_time - p_start_time)) / 60)::integer;

  select * into v_subject from public.subjects
  where id = p_subject_id and tenant_id = v_student.tenant_id;
  if v_subject.id is null then
    raise exception 'Branş/enstrüman bulunamadı.' using errcode = '22023';
  end if;

  -- Program verilmediyse branşın bireysel programı (yoksa oluşturulur).
  if v_course_id is null then
    select c.id into v_course_id
    from public.courses c
    where c.tenant_id = v_student.tenant_id
      and c.subject_id = p_subject_id
      and c.is_active
      and coalesce(c.custom_fields ->> 'private', 'false') = 'true'
    order by c.created_at
    limit 1;

    if v_course_id is null then
      insert into public.courses (tenant_id, subject_id, name, session_minutes, custom_fields)
      values (v_student.tenant_id, p_subject_id, v_subject.name || ' (Bireysel)',
              greatest(5, least(600, v_minutes)), '{"private": "true"}'::jsonb)
      returning id into v_course_id;
    end if;
  end if;

  insert into public.class_groups (
    tenant_id, branch_id, course_id, name, group_type,
    primary_teacher_id, classroom_id, start_date, end_date, capacity, status, lesson_fee
  )
  values (
    v_student.tenant_id, v_student.branch_id, v_course_id,
    coalesce(nullif(trim(p_name), ''), v_student.full_name || ' · ' || v_subject.name),
    'private', p_teacher_id, p_classroom_id, p_start_date, p_end_date, 1, 'active', p_lesson_fee
  )
  returning id into v_group_id;

  insert into public.enrollments (tenant_id, student_id, class_group_id, status, enrolled_at, created_by)
  values (v_student.tenant_id, p_student_id, v_group_id, 'active', p_start_date, (select auth.uid()));

  insert into public.session_series (
    tenant_id, class_group_id, teacher_id, classroom_id,
    day_of_week, start_time, end_time, valid_from, valid_until
  )
  values (
    v_student.tenant_id, v_group_id, p_teacher_id, p_classroom_id,
    p_day_of_week, p_start_time, p_end_time, p_start_date, p_end_date
  );

  -- Bitişi olmayan kayıtta ileri üretim ayarı kadar (varsayılan 8 hafta).
  v_weeks := coalesce((private.module_setting(v_student.tenant_id, 'scheduling', 'rolling_weeks'))::integer, 8);
  v_to := coalesce(p_end_date, p_start_date + v_weeks * 7);
  if v_to > p_start_date + 365 then
    v_to := p_start_date + 365;
  end if;

  perform public.generate_sessions_for_group(v_group_id, p_start_date, v_to);

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, changes)
  values (v_student.tenant_id, (select auth.uid()), 'private_lesson.created', 'class_group', v_group_id,
          jsonb_build_object('student_id', p_student_id, 'subject_id', p_subject_id, 'teacher_id', p_teacher_id));

  return v_group_id;
end;
$$;

revoke execute on function public.create_private_lesson(uuid, uuid, uuid, smallint, time, time, date, date, uuid, uuid, numeric, text) from public, anon;
grant execute on function public.create_private_lesson(uuid, uuid, uuid, smallint, time, time, date, date, uuid, uuid, numeric, text) to authenticated;

-- =============================================================================
-- 6) Kural ve kayıt değişikliklerinde gelecekteki derslerin temizlenmesi
-- =============================================================================
-- Silinen dersler: yalnızca belirtilen tarihten sonraki, hâlâ planlı ve
-- yoklaması alınmamış dersler. Geçmiş, yapılmış ya da iptal kaydı tutulan
-- derslere dokunulmaz.

-- Haftalık kuralı bir tarihten itibaren sonlandırır.
create or replace function public.end_session_series(
  p_series_id uuid,
  p_from      date default current_date
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_series   public.session_series;
  v_timezone text;
  v_deleted  integer;
begin
  select * into v_series from public.session_series s where s.id = p_series_id;
  if v_series.id is null then
    raise exception 'Ders kuralı bulunamadı.' using errcode = '22023';
  end if;

  select t.timezone into v_timezone from public.tenants t where t.id = v_series.tenant_id;

  update public.session_series
  set valid_until = greatest(valid_from, p_from - 1),
      is_active = (p_from > valid_from)
  where id = p_series_id;

  delete from public.sessions s
  where s.series_id = p_series_id
    and s.status = 'scheduled'
    and s.attendance_taken_at is null
    and s.starts_at >= (p_from::timestamp at time zone v_timezone);

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

-- Haftalık saati değiştirir: eski kural p_from'dan itibaren biter, yenisi
-- başlar ve dersleri üretilir.
create or replace function public.replace_session_series(
  p_series_id    uuid,
  p_from         date,
  p_day_of_week  smallint,
  p_start_time   time,
  p_end_time     time,
  p_teacher_id   uuid default null,
  p_classroom_id uuid default null
)
returns table (created integer, conflicts integer, conflict_dates date[])
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_series public.session_series;
  v_group  public.class_groups;
  v_weeks  integer;
  v_to     date;
begin
  select * into v_series from public.session_series s where s.id = p_series_id;
  if v_series.id is null then
    raise exception 'Ders kuralı bulunamadı.' using errcode = '22023';
  end if;
  select * into v_group from public.class_groups g where g.id = v_series.class_group_id;

  perform public.end_session_series(p_series_id, p_from);

  insert into public.session_series (
    tenant_id, class_group_id, teacher_id, classroom_id,
    day_of_week, start_time, end_time, valid_from, valid_until
  )
  values (
    v_series.tenant_id, v_series.class_group_id, p_teacher_id, p_classroom_id,
    p_day_of_week, p_start_time, p_end_time, p_from, v_group.end_date
  );

  v_weeks := coalesce((private.module_setting(v_series.tenant_id, 'scheduling', 'rolling_weeks'))::integer, 8);
  v_to := coalesce(v_group.end_date, p_from + v_weeks * 7);
  if v_to > p_from + 365 then
    v_to := p_from + 365;
  end if;

  return query
    select g.created, g.conflicts, g.conflict_dates
    from public.generate_sessions_for_group(v_series.class_group_id, p_from, v_to) g;
end;
$$;

-- Öğrencinin kaydını sonlandırır. Bireysel derste grubun gelecekteki
-- dersleri kaldırılır, kuralları biter ve grup tamamlanır.
create or replace function public.end_enrollment(
  p_enrollment_id uuid,
  p_left_at       date default current_date,
  p_reason        text default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_enrollment public.enrollments;
  v_group      public.class_groups;
  v_series     record;
begin
  select * into v_enrollment from public.enrollments e where e.id = p_enrollment_id;
  if v_enrollment.id is null then
    raise exception 'Kayıt bulunamadı.' using errcode = '22023';
  end if;

  update public.enrollments
  set status = 'left',
      left_at = greatest(p_left_at, enrolled_at),
      leave_reason = coalesce(nullif(trim(p_reason), ''), leave_reason)
  where id = p_enrollment_id;

  select * into v_group from public.class_groups g where g.id = v_enrollment.class_group_id;

  if v_group.group_type = 'private' then
    for v_series in
      select s.id from public.session_series s
      where s.class_group_id = v_group.id and s.is_active
    loop
      perform public.end_session_series(v_series.id, greatest(p_left_at, v_enrollment.enrolled_at) + 1);
    end loop;

    -- Kurala bağlı olmayan planlı dersler (telafi, ek ders) de kalkar.
    delete from public.sessions s
    where s.class_group_id = v_group.id
      and s.status = 'scheduled'
      and s.attendance_taken_at is null
      and s.starts_at >= ((greatest(p_left_at, v_enrollment.enrolled_at) + 1)::timestamp
                          at time zone (select t.timezone from public.tenants t where t.id = v_group.tenant_id));

    update public.class_groups
    set status = 'completed',
        end_date = greatest(coalesce(start_date, p_left_at), p_left_at)
    where id = v_group.id;
  end if;
end;
$$;

-- Kaydı bir tarih aralığı için dondurur. Bireysel derste aralıktaki planlı
-- dersler kaldırılır; grup dersinde öğrenci o aralıkta yoklama listesine
-- girmez (initialize_attendance yalnızca aktif kayıtları alır).
create or replace function public.freeze_enrollment(
  p_enrollment_id uuid,
  p_from          date,
  p_until         date
)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_enrollment public.enrollments;
  v_group      public.class_groups;
  v_timezone   text;
  v_deleted    integer := 0;
begin
  if p_until < p_from then
    raise exception 'Bitiş tarihi başlangıçtan önce olamaz.' using errcode = '22023';
  end if;

  select * into v_enrollment from public.enrollments e where e.id = p_enrollment_id;
  if v_enrollment.id is null or v_enrollment.status not in ('active', 'frozen') then
    raise exception 'Aktif kayıt bulunamadı.' using errcode = '22023';
  end if;

  update public.enrollments
  set status = 'frozen', frozen_from = p_from, frozen_until = p_until
  where id = p_enrollment_id;

  select * into v_group from public.class_groups g where g.id = v_enrollment.class_group_id;
  select t.timezone into v_timezone from public.tenants t where t.id = v_group.tenant_id;

  if v_group.group_type = 'private' then
    delete from public.sessions s
    where s.class_group_id = v_group.id
      and s.status = 'scheduled'
      and s.attendance_taken_at is null
      and s.starts_at >= (p_from::timestamp at time zone v_timezone)
      and s.starts_at < ((p_until + 1)::timestamp at time zone v_timezone);
    get diagnostics v_deleted = row_count;
  end if;

  return v_deleted;
end;
$$;

-- Dondurmayı kaldırır; bireysel derste bugünden itibaren dersler yeniden üretilir.
create or replace function public.unfreeze_enrollment(p_enrollment_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_enrollment public.enrollments;
  v_group      public.class_groups;
  v_weeks      integer;
begin
  select * into v_enrollment from public.enrollments e where e.id = p_enrollment_id;
  if v_enrollment.id is null or v_enrollment.status <> 'frozen' then
    raise exception 'Dondurulmuş kayıt bulunamadı.' using errcode = '22023';
  end if;

  update public.enrollments
  set status = 'active', frozen_from = null, frozen_until = null
  where id = p_enrollment_id;

  select * into v_group from public.class_groups g where g.id = v_enrollment.class_group_id;
  if v_group.group_type = 'private' then
    v_weeks := coalesce((private.module_setting(v_group.tenant_id, 'scheduling', 'rolling_weeks'))::integer, 8);
    perform public.generate_sessions_for_group(
      v_group.id, current_date,
      least(coalesce(v_group.end_date, current_date + v_weeks * 7), current_date + 365)
    );
  end if;
end;
$$;

-- =============================================================================
-- 7) İptal, telafi, erteleme
-- =============================================================================

-- Dersi iptal eder. Geç iptal yalnızca öğrenci iptalinde ve dersin başlamasına
-- late_cancel_hours'tan (varsayılan 24) az kaldıysa işaretlenir.
create or replace function public.cancel_session(
  p_session_id uuid,
  p_party      text,
  p_reason     text default null
)
returns public.sessions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session public.sessions;
  v_hours   numeric;
begin
  if p_party not in ('student', 'teacher', 'institution') then
    raise exception 'İptal eden taraf geçersiz.' using errcode = '22023';
  end if;

  select * into v_session from public.sessions s where s.id = p_session_id;
  if v_session.id is null then
    raise exception 'Ders bulunamadı.' using errcode = '22023';
  end if;
  if v_session.status not in ('scheduled', 'postponed') then
    raise exception 'Yalnızca planlı ders iptal edilebilir.' using errcode = '22023';
  end if;

  v_hours := coalesce((private.module_setting(v_session.tenant_id, 'scheduling', 'late_cancel_hours'))::numeric, 24);

  update public.sessions
  set status = 'cancelled',
      cancelled_at = now(),
      cancelled_by = (select auth.uid()),
      cancel_reason = nullif(trim(p_reason), ''),
      cancelled_by_party = p_party,
      is_late_cancel = (p_party = 'student' and v_session.starts_at - now() < make_interval(hours => v_hours::integer))
  where id = p_session_id
  returning * into v_session;

  if v_session.id is null then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;

  return v_session;
end;
$$;

-- İptali geri alır. Saat bu arada dolduysa exclusion kısıtı engeller.
create or replace function public.restore_session(p_session_id uuid)
returns public.sessions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session public.sessions;
begin
  update public.sessions
  set status = 'scheduled',
      cancelled_at = null,
      cancelled_by = null,
      cancel_reason = null,
      cancelled_by_party = null,
      is_late_cancel = false
  where id = p_session_id
    and status = 'cancelled'
    and not exists (
      select 1 from public.sessions m
      where m.makeup_of_session_id = p_session_id and m.status <> 'cancelled'
    )
  returning * into v_session;

  if v_session.id is null then
    raise exception 'Ders geri alınamadı (telafisi planlanmış olabilir).' using errcode = '22023';
  end if;
  return v_session;
end;
$$;

-- İptal edilen dersin telafisini planlar.
create or replace function public.create_makeup_session(
  p_session_id   uuid,
  p_starts_at    timestamptz,
  p_ends_at      timestamptz,
  p_teacher_id   uuid default null,
  p_classroom_id uuid default null
)
returns public.sessions
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_original public.sessions;
  v_makeup   public.sessions;
begin
  select * into v_original from public.sessions s where s.id = p_session_id;
  if v_original.id is null then
    raise exception 'Ders bulunamadı.' using errcode = '22023';
  end if;
  if v_original.status <> 'cancelled' then
    raise exception 'Yalnızca iptal edilmiş dersin telafisi planlanabilir.' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.sessions m
    where m.makeup_of_session_id = p_session_id and m.status <> 'cancelled'
  ) then
    raise exception 'Bu dersin telafisi zaten planlanmış.' using errcode = '22023';
  end if;
  if p_ends_at <= p_starts_at then
    raise exception 'Bitiş başlangıçtan sonra olmalı.' using errcode = '22023';
  end if;

  insert into public.sessions (
    tenant_id, class_group_id, branch_id, teacher_id, classroom_id,
    starts_at, ends_at, topic, is_makeup, makeup_of_session_id, created_by
  )
  values (
    v_original.tenant_id, v_original.class_group_id, v_original.branch_id,
    coalesce(p_teacher_id, v_original.teacher_id),
    coalesce(p_classroom_id, v_original.classroom_id),
    p_starts_at, p_ends_at, v_original.topic, true, v_original.id, (select auth.uid())
  )
  returning * into v_makeup;

  return v_makeup;
end;
$$;

-- Dersi başka bir saate erteler: iptal (gerekçe "Ertelendi") + telafi, tek işlem.
create or replace function public.postpone_session(
  p_session_id   uuid,
  p_party        text,
  p_starts_at    timestamptz,
  p_ends_at      timestamptz,
  p_teacher_id   uuid default null,
  p_classroom_id uuid default null,
  p_reason       text default null
)
returns public.sessions
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform public.cancel_session(p_session_id, p_party, coalesce(nullif(trim(p_reason), ''), 'Ertelendi'));
  -- Erteleme önceden haber verilerek yapılır; geç iptal sayılmaz.
  update public.sessions set is_late_cancel = false where id = p_session_id;
  return public.create_makeup_session(p_session_id, p_starts_at, p_ends_at, p_teacher_id, p_classroom_id);
end;
$$;

-- Telafi bekleyen dersler: iptal edilmiş, telafi hakkı doğurmuş ve telafisi
-- henüz planlanmamış. Telafi hakkı: öğretmen/kurum iptalinde her zaman;
-- öğrenci iptalinde geç değilse ve makeup_on_student_cancel açıksa.
create or replace function public.pending_makeups(p_tenant_id uuid)
returns table (
  session_id     uuid,
  class_group_id uuid,
  group_name     text,
  group_type     text,
  teacher_id     uuid,
  starts_at      timestamptz,
  ends_at        timestamptz,
  cancelled_by_party text,
  cancel_reason  text,
  makeup_deadline date
)
language sql
stable
security invoker
set search_path = ''
as $$
  select s.id, s.class_group_id, cg.name, cg.group_type, s.teacher_id, s.starts_at, s.ends_at,
         s.cancelled_by_party, s.cancel_reason,
         ((s.starts_at at time zone t.timezone)::date
           + coalesce((private.module_setting(p_tenant_id, 'scheduling', 'makeup_valid_days'))::integer, 30))
  from public.sessions s
  join public.class_groups cg on cg.id = s.class_group_id
  join public.tenants t on t.id = s.tenant_id
  where s.tenant_id = p_tenant_id
    and s.status = 'cancelled'
    and cg.deleted_at is null
    and (
      s.cancelled_by_party in ('teacher', 'institution')
      or (s.cancelled_by_party = 'student'
          and not s.is_late_cancel
          and coalesce((private.module_setting(p_tenant_id, 'scheduling', 'makeup_on_student_cancel'))::boolean, true))
    )
    and not exists (
      select 1 from public.sessions m
      where m.makeup_of_session_id = s.id and m.status <> 'cancelled'
    )
    -- İptal kaydı tutulmayan eski iptaller listeye girmez.
    and s.cancelled_by_party is not null
  order by s.starts_at;
$$;

revoke execute on function public.end_session_series(uuid, date) from public, anon;
revoke execute on function public.replace_session_series(uuid, date, smallint, time, time, uuid, uuid) from public, anon;
revoke execute on function public.end_enrollment(uuid, date, text) from public, anon;
revoke execute on function public.freeze_enrollment(uuid, date, date) from public, anon;
revoke execute on function public.unfreeze_enrollment(uuid) from public, anon;
revoke execute on function public.cancel_session(uuid, text, text) from public, anon;
revoke execute on function public.restore_session(uuid) from public, anon;
revoke execute on function public.create_makeup_session(uuid, timestamptz, timestamptz, uuid, uuid) from public, anon;
revoke execute on function public.postpone_session(uuid, text, timestamptz, timestamptz, uuid, uuid, text) from public, anon;
revoke execute on function public.pending_makeups(uuid) from public, anon;

grant execute on function public.end_session_series(uuid, date) to authenticated;
grant execute on function public.replace_session_series(uuid, date, smallint, time, time, uuid, uuid) to authenticated;
grant execute on function public.end_enrollment(uuid, date, text) to authenticated;
grant execute on function public.freeze_enrollment(uuid, date, date) to authenticated;
grant execute on function public.unfreeze_enrollment(uuid) to authenticated;
grant execute on function public.cancel_session(uuid, text, text) to authenticated;
grant execute on function public.restore_session(uuid) to authenticated;
grant execute on function public.create_makeup_session(uuid, timestamptz, timestamptz, uuid, uuid) to authenticated;
grant execute on function public.postpone_session(uuid, text, timestamptz, timestamptz, uuid, uuid, text) to authenticated;
grant execute on function public.pending_makeups(uuid) to authenticated;

-- =============================================================================
-- 8) Deneme dersi
-- =============================================================================
-- Adaydan (henüz öğrenci değilse) "aday" durumlu öğrenci kaydı, tek seferlik
-- bireysel grup ve tek ders oluşturur; adayı "deneme" aşamasına alır.
create or replace function public.create_trial_lesson(
  p_lead_id      uuid,
  p_subject_id   uuid,
  p_teacher_id   uuid,
  p_starts_at    timestamptz,
  p_ends_at      timestamptz,
  p_classroom_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lead       public.leads;
  v_subject    public.subjects;
  v_student_id uuid;
  v_course_id  uuid;
  v_group_id   uuid;
  v_session_id uuid;
  v_first      text;
  v_last       text;
  v_timezone   text;
begin
  select * into v_lead from public.leads l where l.id = p_lead_id and l.deleted_at is null;
  if v_lead.id is null then
    raise exception 'Aday bulunamadı.' using errcode = '22023';
  end if;
  if not (select private.has_permission(v_lead.tenant_id, 'crm.lead.manage'))
     or not (select private.has_permission(v_lead.tenant_id, 'scheduling.session.manage')) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;
  if not private.has_feature(v_lead.tenant_id, 'crm.trial_lesson') then
    raise exception 'Deneme dersi özelliği bu kurumda kapalı.' using errcode = 'P0001';
  end if;
  if p_ends_at <= p_starts_at then
    raise exception 'Bitiş başlangıçtan sonra olmalı.' using errcode = '22023';
  end if;

  select * into v_subject from public.subjects
  where id = p_subject_id and tenant_id = v_lead.tenant_id;
  if v_subject.id is null then
    raise exception 'Branş/enstrüman bulunamadı.' using errcode = '22023';
  end if;

  select t.timezone into v_timezone from public.tenants t where t.id = v_lead.tenant_id;

  v_student_id := v_lead.converted_student_id;
  if v_student_id is null then
    v_first := split_part(trim(v_lead.full_name), ' ', 1);
    v_last  := nullif(trim(substr(trim(v_lead.full_name), length(v_first) + 1)), '');
    insert into public.students (tenant_id, branch_id, first_name, last_name, phone, email, status, source, created_by)
    values (v_lead.tenant_id, v_lead.branch_id, v_first, coalesce(v_last, '-'),
            v_lead.phone, v_lead.email, 'prospect', v_lead.source, (select auth.uid()))
    returning id into v_student_id;
  end if;

  select c.id into v_course_id
  from public.courses c
  where c.tenant_id = v_lead.tenant_id and c.subject_id = p_subject_id and c.is_active
    and coalesce(c.custom_fields ->> 'private', 'false') = 'true'
  order by c.created_at limit 1;
  if v_course_id is null then
    insert into public.courses (tenant_id, subject_id, name, session_minutes, custom_fields)
    values (v_lead.tenant_id, p_subject_id, v_subject.name || ' (Bireysel)',
            greatest(5, least(600, (extract(epoch from (p_ends_at - p_starts_at)) / 60)::integer)),
            '{"private": "true"}'::jsonb)
    returning id into v_course_id;
  end if;

  insert into public.class_groups (
    tenant_id, branch_id, course_id, name, group_type, primary_teacher_id, classroom_id,
    start_date, end_date, capacity, status
  )
  values (
    v_lead.tenant_id, v_lead.branch_id, v_course_id,
    'Deneme · ' || v_lead.full_name || ' · ' || v_subject.name,
    'private', p_teacher_id, p_classroom_id,
    (p_starts_at at time zone v_timezone)::date, (p_starts_at at time zone v_timezone)::date, 1, 'active'
  )
  returning id into v_group_id;

  insert into public.enrollments (tenant_id, student_id, class_group_id, status, enrolled_at, created_by)
  values (v_lead.tenant_id, v_student_id, v_group_id, 'active',
          (p_starts_at at time zone v_timezone)::date, (select auth.uid()));

  insert into public.sessions (
    tenant_id, class_group_id, branch_id, teacher_id, classroom_id, starts_at, ends_at, topic, created_by
  )
  values (
    v_lead.tenant_id, v_group_id, v_lead.branch_id, p_teacher_id, p_classroom_id,
    p_starts_at, p_ends_at, 'Deneme dersi', (select auth.uid())
  )
  returning id into v_session_id;

  update public.leads
  set status = case when status in ('new', 'contacted') then 'trial' else status end,
      converted_student_id = v_student_id,
      trial_session_id = v_session_id
  where id = p_lead_id;

  return v_session_id;
end;
$$;

revoke execute on function public.create_trial_lesson(uuid, uuid, uuid, timestamptz, timestamptz, uuid) from public, anon;
grant execute on function public.create_trial_lesson(uuid, uuid, uuid, timestamptz, timestamptz, uuid) to authenticated;

-- =============================================================================
-- 9) İleri ders üretimi (gecelik)
-- =============================================================================
-- Otomatik ileri üretim özelliği açık kurumlarda, bitişi olmayan ya da
-- bitişi ileride olan grupların derslerini rolling_weeks hafta ilerisine
-- kadar üretir. Süresi geçmiş dondurmaları da kaldırır.
create or replace function private.extend_rolling_sessions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant  record;
  v_group   record;
  v_weeks   integer;
  v_total   integer := 0;
  v_created integer;
begin
  -- Süresi biten dondurmalar.
  update public.enrollments
  set status = 'active', frozen_from = null, frozen_until = null
  where status = 'frozen' and frozen_until < current_date;

  for v_tenant in
    select t.id from public.tenants t
    where t.deleted_at is null
      and private.has_feature(t.id, 'scheduling.rolling_generation')
  loop
    v_weeks := coalesce((private.module_setting(v_tenant.id, 'scheduling', 'rolling_weeks'))::integer, 8);

    for v_group in
      select g.id, g.end_date from public.class_groups g
      where g.tenant_id = v_tenant.id
        and g.deleted_at is null
        and g.status in ('planned', 'active')
        and (g.end_date is null or g.end_date >= current_date)
        and exists (select 1 from public.session_series s where s.class_group_id = g.id and s.is_active)
    loop
      select g.created into v_created
      from public.generate_sessions_for_group(
        v_group.id, current_date,
        least(coalesce(v_group.end_date, current_date + v_weeks * 7), current_date + v_weeks * 7)
      ) g;
      v_total := v_total + coalesce(v_created, 0);
    end loop;
  end loop;

  return v_total;
end;
$$;

revoke execute on function private.extend_rolling_sessions() from public, anon, authenticated;

-- pg_cron varsa her gece 03:15 (UTC) çalıştır. Yoksa (yerel geliştirme) atla.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    execute 'create extension if not exists pg_cron';
    execute $cron$select cron.schedule('dersyap-extend-rolling-sessions', '15 3 * * *',
      'select private.extend_rolling_sessions()')$cron$;
  end if;
exception when others then
  raise notice 'pg_cron kurulamadı: %', sqlerrm;
end;
$$;

-- =============================================================================
-- 10) Kurum tipi şablonu: varsayılan özellik ve ayarlar
-- =============================================================================
alter table public.tenant_types
  -- {"modül": {"anahtar": true|false}} — yeni kurumun tenant_modules.features'ına yazılır.
  add column default_features jsonb not null default '{}'::jsonb,
  -- {"modül": {"ayar": değer}} — yeni kurumun tenant_modules.settings'ine yazılır.
  add column default_settings jsonb not null default '{}'::jsonb;

update public.tenant_types
set description = 'Enstrüman ve ses eğitimi; bireysel ve grup dersleri veren müzik okulları.',
    default_modules = '{"core","students","academics","scheduling","finance","hr","payroll"}',
    terminology = '{"class_group":"Grup","session":"Ders","course":"Enstrüman Programı","classroom":"Oda/Stüdyo","subject":"Enstrüman"}',
    default_features = '{
      "academics":  {"private_lessons": true, "capacity": false, "group_dates": false},
      "scheduling": {"rolling_generation": true},
      "hr":         {"availability": true},
      "students":   {"school_info": false}
    }'::jsonb,
    default_settings = '{
      "scheduling": {"rolling_weeks": 8, "late_cancel_hours": 24, "makeup_valid_days": 30, "makeup_on_student_cancel": true},
      "payroll":    {"default_rate_type": "per_session"}
    }'::jsonb
where code = 'music_school';

update public.tenant_types
set default_features = '{
      "academics":  {"private_lessons": true, "capacity": false},
      "scheduling": {"rolling_generation": true}
    }'::jsonb,
    default_settings = '{"scheduling": {"rolling_weeks": 8}}'::jsonb
where code = 'private_tutor';

update public.tenant_types
set default_features = '{"academics": {"private_lessons": true}}'::jsonb
where code in ('art_school', 'driving_school', 'language_school');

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
  v_type          public.tenant_types;
begin
  if v_user_id is null then
    raise exception 'Kurum oluşturmak için oturum açmış olmanız gerekiyor.' using errcode = '28000';
  end if;
  if p_name is null or length(trim(p_name)) < 2 then
    raise exception 'Kurum adı en az 2 karakter olmalıdır.' using errcode = '22023';
  end if;

  select * into v_type
  from public.tenant_types tt where tt.code = p_tenant_type and tt.is_active;
  if v_type.code is null then
    raise exception 'Geçersiz kurum tipi: %', p_tenant_type using errcode = '22023';
  end if;

  v_slug := private.unique_tenant_slug(coalesce(nullif(trim(p_slug), ''), p_name));

  -- Yeni kurum: 14 gün trial + varsayılan Başlangıç planı.
  insert into public.tenants (name, slug, tenant_type, status, trial_ends_at, plan_code)
  values (trim(p_name), v_slug, p_tenant_type, 'trial', now() + interval '14 days', 'baslangic')
  returning * into v_tenant;

  -- Varsayılan modüller; kurum tipinin özellik ve ayar şablonuyla.
  insert into public.tenant_modules (tenant_id, module_code, features, settings)
  select v_tenant.id, m.code,
         coalesce(v_type.default_features -> m.code, '{}'::jsonb),
         coalesce(v_type.default_settings -> m.code, '{}'::jsonb)
  from public.modules m
  where m.is_active and (m.is_core or m.code = any (v_type.default_modules))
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

revoke execute on function public.create_tenant(text, text, text, text) from public, anon;
grant execute on function public.create_tenant(text, text, text, text) to authenticated;
