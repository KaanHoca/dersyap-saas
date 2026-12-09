-- =============================================================================
-- DersYap — Bireysel ders raporları
-- =============================================================================
-- Grup doluluğu bireysel derste anlamsız (her grup 1/1). Müzik okulunun
-- baktığı göstergeler: öğretmen ve oda doluluğu (saat), iptal/telafi oranı,
-- bekleyen telafi, aktif bireysel öğrenci, paketi biten / bitmek üzere olanlar.
-- =============================================================================

-- Grup doluluğundan bireysel dersleri çıkar.
create or replace function public.get_reports_summary(p_tenant_id uuid)
returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'student_status', coalesce((
      select jsonb_object_agg(s.st, s.cnt)
      from (
        select status as st, count(*) as cnt
        from public.students
        where tenant_id = p_tenant_id and deleted_at is null
        group by status
      ) s
    ), '{}'::jsonb),
    'student_sources', coalesce((
      select jsonb_agg(jsonb_build_object('source', s.src, 'count', s.cnt) order by s.cnt desc)
      from (
        select coalesce(source, 'Belirtilmemiş') as src, count(*) as cnt
        from public.students
        where tenant_id = p_tenant_id and deleted_at is null
        group by coalesce(source, 'Belirtilmemiş')
      ) s
    ), '[]'::jsonb),
    'monthly_collection', coalesce((
      select jsonb_agg(jsonb_build_object('month', to_char(mc.m, 'YYYY-MM'), 'total', coalesce(mc.t, 0)) order by mc.m)
      from (
        select m.m, p.t
        from generate_series(
          date_trunc('month', current_date) - interval '5 months',
          date_trunc('month', current_date),
          interval '1 month'
        ) m(m)
        left join (
          select date_trunc('month', paid_at) as pm, sum(amount) as t
          from public.payments where tenant_id = p_tenant_id
          group by date_trunc('month', paid_at)
        ) p on p.pm = m.m
      ) mc
    ), '[]'::jsonb),
    'group_fill', coalesce((
      select jsonb_agg(jsonb_build_object('name', g.name, 'enrolled', g.enrolled, 'capacity', g.capacity))
      from (
        select cg.name, cg.capacity,
          (select count(*) from public.enrollments e where e.class_group_id = cg.id and e.status = 'active') as enrolled
        from public.class_groups cg
        where cg.tenant_id = p_tenant_id and cg.status = 'active' and cg.deleted_at is null
          and cg.group_type = 'group'
        order by enrolled desc
        limit 8
      ) g
    ), '[]'::jsonb),
    'attendance', (
      select jsonb_build_object(
        'present', count(*) filter (where a.status in ('present', 'late')),
        'total', count(*)
      )
      from public.attendance a
      join public.sessions ses on ses.id = a.session_id
      where a.tenant_id = p_tenant_id and ses.starts_at >= current_date - interval '30 days'
    )
  );
$$;
revoke execute on function public.get_reports_summary(uuid) from public, anon;
grant execute on function public.get_reports_summary(uuid) to authenticated;

create or replace function public.get_lesson_report(p_tenant_id uuid, p_from date, p_to date)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with t as (
    select tz.timezone,
           (p_from::timestamp at time zone tz.timezone) as from_ts,
           ((p_to + 1)::timestamp at time zone tz.timezone) as to_ts
    from public.tenants tz where tz.id = p_tenant_id
  ),
  s as (
    select se.*, cg.group_type, cg.lesson_fee,
           extract(epoch from (se.ends_at - se.starts_at)) / 3600.0 as hours
    from public.sessions se
    cross join t
    left join public.class_groups cg on cg.id = se.class_group_id
    where se.tenant_id = p_tenant_id
      and se.starts_at >= t.from_ts and se.starts_at < t.to_ts
  )
  select jsonb_build_object(
    'totals', (
      select jsonb_build_object(
        'sessions', count(*) filter (where s.status <> 'cancelled'),
        'completed', count(*) filter (where s.status = 'completed'),
        'cancelled', count(*) filter (where s.status = 'cancelled'),
        'late_cancel', count(*) filter (where s.status = 'cancelled' and s.is_late_cancel),
        'makeup', count(*) filter (where s.is_makeup and s.status <> 'cancelled'),
        'private_sessions', count(*) filter (where s.group_type = 'private' and s.status <> 'cancelled'),
        'hours', round(coalesce(sum(s.hours) filter (where s.status <> 'cancelled'), 0)::numeric, 1),
        'lesson_revenue', coalesce(sum(s.lesson_fee) filter (where s.status = 'completed'), 0)
      )
      from s
    ),
    'cancel_by_party', coalesce((
      select jsonb_object_agg(x.party, x.cnt)
      from (
        select coalesce(s.cancelled_by_party, 'unknown') as party, count(*) as cnt
        from s where s.status = 'cancelled'
        group by 1
      ) x
    ), '{}'::jsonb),
    'teacher_load', coalesce((
      select jsonb_agg(jsonb_build_object(
               'name', x.name, 'hours', x.hours, 'sessions', x.cnt, 'students', x.students
             ) order by x.hours desc)
      from (
        select st.full_name as name,
               round(sum(s.hours)::numeric, 1) as hours,
               count(*) as cnt,
               count(distinct e.student_id) as students
        from s
        join public.staff st on st.id = s.teacher_id
        left join public.enrollments e on e.class_group_id = s.class_group_id and e.status = 'active'
        where s.status <> 'cancelled'
        group by st.full_name
      ) x
    ), '[]'::jsonb),
    'room_load', coalesce((
      select jsonb_agg(jsonb_build_object('name', x.name, 'hours', x.hours, 'sessions', x.cnt) order by x.hours desc)
      from (
        select c.name, round(sum(s.hours)::numeric, 1) as hours, count(*) as cnt
        from s join public.classrooms c on c.id = s.classroom_id
        where s.status <> 'cancelled'
        group by c.name
      ) x
    ), '[]'::jsonb),
    'active_private_students', (
      select count(distinct e.student_id)
      from public.enrollments e
      join public.class_groups cg on cg.id = e.class_group_id
      where e.tenant_id = p_tenant_id and e.status = 'active'
        and cg.group_type = 'private' and cg.deleted_at is null
    ),
    'pending_makeups', (select count(*) from public.pending_makeups(p_tenant_id))
  );
$$;

revoke execute on function public.get_lesson_report(uuid, date, date) from public, anon;
grant execute on function public.get_lesson_report(uuid, date, date) to authenticated;
