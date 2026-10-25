-- =============================================================================
-- DersYap — Ders üretimi ve yoklama yardımcıları
-- =============================================================================

-- Oturumdaki kullanıcının belirli bir kurumdaki personel kaydı.
-- Öğretmene "yalnızca kendi dersleri" kuralını uygulamak için gerekli.
create or replace function private.current_staff_id(p_tenant_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id
  from public.staff s
  join public.memberships m on m.id = s.membership_id
  where m.user_id = (select auth.uid())
    and s.tenant_id = p_tenant_id
    and s.deleted_at is null
  limit 1;
$$;

grant execute on function private.current_staff_id(uuid) to authenticated;
revoke execute on function private.current_staff_id(uuid) from anon;

-- -----------------------------------------------------------------------------
-- Bir tarihin tatil olup olmadığı
-- -----------------------------------------------------------------------------
create or replace function public.is_holiday(p_tenant_id uuid, p_date date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.holidays h
    where h.blocks_sessions
      and (h.tenant_id = p_tenant_id or h.tenant_id is null)
      and (
        h.holiday_date = p_date
        -- Her yıl tekrarlayan tatillerde yıl değil, ay ve gün karşılaştırılır.
        or (h.is_recurring
            and extract(month from h.holiday_date) = extract(month from p_date)
            and extract(day from h.holiday_date) = extract(day from p_date))
      )
  );
$$;

-- -----------------------------------------------------------------------------
-- Tekrar kurallarından ders üretimi
-- -----------------------------------------------------------------------------
-- Dönem başında bir kez çalıştırılır. Tekrar çalıştırmak güvenlidir: aynı
-- kural ve saat için ikinci bir ders oluşmaz (sessions_series_slot_unique).
--
-- Çakışan dersler atlanır, iptal edilmez. Kurum "Salı 18:00'de A dersliği dolu"
-- uyarısını alıp kendi çözer; üretim işleminin tamamının başarısız olması
-- 40 dersten 39'unu da kaybettirir, bu kabul edilemez.
create or replace function public.generate_sessions_for_group(
  p_class_group_id uuid,
  p_from date default null,
  p_to   date default null
)
returns table (
  created  integer,
  holidays integer,
  conflicts integer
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

  -- Tek seferde en fazla bir yıllık üretim; kazara girilen 2050 tarihinin
  -- yüz binlerce satır oluşturmasını engeller.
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

      -- Ders saatleri kurumun yerel saatiyle tanımlanır; saklama her zaman
      -- timestamptz. Yaz saati uygulaması olan ülkelerde bu dönüşüm şart.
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
        -- unique_violation: bu kural için bu saatte ders zaten var (tekrar üretim).
        -- exclusion_violation: derslik veya öğretmen o saatte başka derste.
        when unique_violation then
          null;
        when exclusion_violation then
          v_conflicts := v_conflicts + 1;
      end;
    end loop;
  end loop;

  return query select v_created, v_holidays, v_conflicts;
end;
$$;

comment on function public.generate_sessions_for_group(uuid, date, date) is
  'Grubun tekrar kurallarından ders oturumları üretir. Tatilleri atlar, çakışanları sayar.';

grant execute on function public.generate_sessions_for_group(uuid, date, date) to authenticated;

-- -----------------------------------------------------------------------------
-- Yoklama listesi hazırlama
-- -----------------------------------------------------------------------------
-- Öğretmenin işini hızlandırmak için herkes "geldi" olarak açılır; öğretmen
-- yalnızca gelmeyenleri işaretler. Yirmi kişilik sınıfta yirmi tıklama yerine
-- iki tıklama.
create or replace function public.initialize_attendance(p_session_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session public.sessions;
  v_count   integer;
begin
  select * into v_session from public.sessions s where s.id = p_session_id;

  if v_session.id is null then
    raise exception 'Ders bulunamadı.' using errcode = '22023';
  end if;

  insert into public.attendance (tenant_id, session_id, student_id, status, recorded_by)
  select v_session.tenant_id, v_session.id, e.student_id, 'present', (select auth.uid())
  from public.enrollments e
  where e.class_group_id = v_session.class_group_id
    and e.status = 'active'
    -- Kayıt tarihi dersten sonraysa öğrenci o derste yoktu.
    and e.enrolled_at <= (v_session.starts_at at time zone 'UTC')::date
    and (e.left_at is null or e.left_at >= (v_session.starts_at at time zone 'UTC')::date)
  on conflict (session_id, student_id) do nothing;

  get diagnostics v_count = row_count;

  update public.sessions
  set attendance_taken_at = coalesce(attendance_taken_at, now())
  where id = p_session_id;

  return v_count;
end;
$$;

comment on function public.initialize_attendance(uuid) is
  'Derse kayıtlı öğrencileri yoklama listesine ekler. Varsayılan durum: geldi.';

grant execute on function public.initialize_attendance(uuid) to authenticated;
