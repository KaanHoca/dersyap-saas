-- =============================================================================
-- DersYap — Kurumun açık günleri ve öğretmen sabit izin günleri
-- =============================================================================
-- Kurumun açık olduğu günler zamanlama modülü ayarında tutulur
-- (scheduling.open_days, ör. "1,2,3,4,5,6"; 1 = Pazartesi). Kapalı gün herkes
-- için izinlidir. Öğretmenin ayrıca kendi sabit izin günleri olabilir
-- (staff.off_days). Haftalık çizelge bu günleri gri kapatır; çakışma kontrolü
-- bu günlere ders konursa uyarır (engellemez).
-- =============================================================================

alter table public.staff
  add column if not exists off_days smallint[] not null default '{}';

alter table public.staff
  drop constraint if exists staff_off_days_valid;
alter table public.staff
  add constraint staff_off_days_valid check (off_days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]);

-- -----------------------------------------------------------------------------
-- Çakışma kontrolü: önceki davranış + öğretmenin izin günü ve kurumun kapalı
-- olduğu gün uyarısı.
-- -----------------------------------------------------------------------------
create or replace function private.interval_conflicts(
  p_tenant_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_teacher_id uuid,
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
  v_gun         smallint;
  v_acik        text;
begin
  select t.timezone into v_timezone from public.tenants t where t.id = p_tenant_id;
  v_local_start := p_starts_at at time zone v_timezone;
  v_local_end   := p_ends_at at time zone v_timezone;
  v_gun := extract(isodow from v_local_start)::smallint;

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

    if exists (select 1 from public.staff st where st.id = p_teacher_id and v_gun = any (st.off_days)) then
      return query select 'availability'::text, 'Öğretmenin izin günü'::text;
    elsif exists (select 1 from public.staff_availability a where a.staff_id = p_teacher_id)
       and not exists (
         select 1 from public.staff_availability a
         where a.staff_id = p_teacher_id
           and a.day_of_week = v_gun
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

  -- Kurumun açık günleri (ayar yoksa her gün açık sayılır).
  v_acik := private.module_setting(p_tenant_id, 'scheduling', 'open_days') #>> '{}';
  if v_acik is not null and v_acik ~ '^[1-7](,[1-7])*$'
     and not (v_gun::text = any (string_to_array(v_acik, ','))) then
    return query select 'closed'::text, 'Kurum bu gün kapalı'::text;
  end if;

  if public.is_holiday(p_tenant_id, v_local_start::date) then
    return query select 'holiday'::text, 'Tatil günü'::text;
  end if;
end;
$$;
