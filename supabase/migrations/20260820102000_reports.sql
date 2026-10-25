-- =============================================================================
-- DersYap — Rapor toplama fonksiyonu
-- =============================================================================
-- Yönetim panosu için tek çağrıda birkaç analitik döndürür. security invoker:
-- RLS devrede, yalnızca kurumun kendi verisi. Derived tablo kolonları alias'la
-- nitelendirildi (aksi halde "status" belirsiz kalıyor).
-- =============================================================================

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
grant execute on function public.get_reports_summary(uuid) to authenticated;
