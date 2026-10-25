-- =============================================================================
-- Öğretmen Hak Ediş (payroll)
-- =============================================================================
-- Ücret oranı personel başına tek satır (per_session / hourly / monthly). Hak
-- ediş, tamamlanmış derslerden (sessions) dönemsel olarak hesaplanır.
create table public.payroll_rates (
  id             uuid primary key default public.uuid_generate_v7(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  staff_id       uuid not null references public.staff(id) on delete cascade,
  rate_type      text not null default 'per_session',
  amount         numeric(10,2) not null default 0,
  effective_from date not null default current_date,
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint payroll_rates_type_valid check (rate_type in ('per_session','hourly','monthly')),
  constraint payroll_rates_amount_positive check (amount >= 0),
  constraint payroll_rates_staff_unique unique (tenant_id, staff_id)
);
create index payroll_rates_staff_idx on public.payroll_rates (staff_id);

create trigger payroll_rates_set_updated_at before update on public.payroll_rates
  for each row execute function private.set_updated_at();

alter table public.payroll_rates enable row level security;
create policy payroll_rates_select on public.payroll_rates
  for select to authenticated using ((select private.has_permission(tenant_id, 'payroll.earning.read')));
create policy payroll_rates_write on public.payroll_rates
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'payroll.rate.manage')))
  with check ((select private.has_permission(tenant_id, 'payroll.rate.manage')));
grant select, insert, update, delete on public.payroll_rates to authenticated;

-- Dönemsel hak ediş hesabı. Tamamlanmış dersler baz alınır.
create or replace function public.payroll_earnings(p_tenant_id uuid, p_start date, p_end date)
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
      and s.status = 'completed'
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
grant execute on function public.payroll_earnings(uuid, date, date) to authenticated;
revoke execute on function public.payroll_earnings(uuid, date, date) from anon;
