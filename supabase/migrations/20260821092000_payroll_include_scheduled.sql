-- =============================================================================
-- payroll_earnings: "planlanan dersleri de say" ayarı için parametre
-- =============================================================================
-- p_include_scheduled true ise tamamlanan + planlanan dersler; false ise yalnız
-- tamamlanan dersler baz alınır. Varsayılanlı olduğu için 3 argümanlı eski
-- çağrılar da çalışmaya devam eder.
drop function if exists public.payroll_earnings(uuid, date, date);

create or replace function public.payroll_earnings(
  p_tenant_id uuid,
  p_start date,
  p_end date,
  p_include_scheduled boolean default false
)
returns table (
  staff_id      uuid,
  staff_name    text,
  rate_type     text,
  amount        numeric,
  session_count bigint,
  total_hours   numeric,
  earning       numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.has_permission(p_tenant_id, 'payroll.earning.read')) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;
  return query
  with sess as (
    select s.teacher_id,
           count(*) as cnt,
           coalesce(sum(extract(epoch from (s.ends_at - s.starts_at)) / 3600.0), 0) as hours
    from public.sessions s
    where s.tenant_id = p_tenant_id
      and s.teacher_id is not null
      and (s.status = 'completed' or (p_include_scheduled and s.status = 'scheduled'))
      and s.starts_at >= p_start::timestamptz
      and s.starts_at < (p_end + 1)::timestamptz
    group by s.teacher_id
  )
  select
    st.id,
    (st.first_name || ' ' || st.last_name),
    pr.rate_type,
    pr.amount,
    coalesce(se.cnt, 0),
    round(coalesce(se.hours, 0), 2),
    case pr.rate_type
      when 'per_session' then coalesce(se.cnt, 0) * pr.amount
      when 'hourly'      then round(coalesce(se.hours, 0) * pr.amount, 2)
      when 'monthly'     then pr.amount
      else 0
    end
  from public.payroll_rates pr
  join public.staff st on st.id = pr.staff_id and st.tenant_id = p_tenant_id and st.deleted_at is null
  left join sess se on se.teacher_id = pr.staff_id
  order by st.first_name, st.last_name;
end;
$$;

revoke execute on function public.payroll_earnings(uuid, date, date, boolean) from public, anon;
grant execute on function public.payroll_earnings(uuid, date, date, boolean) to authenticated;
