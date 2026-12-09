-- =============================================================================
-- DersYap — Hak ediş kuralları
-- =============================================================================
-- Önceden personel başına tek oran vardı. Müzik okulunda ücret derse
-- (enstrüman) ve süreye (30/45/60 dk) göre değişir; öğrenci gelmediğinde ya
-- da geç iptal ettiğinde öğretmene ödenip ödenmeyeceği kurumun kararıdır.
--
--   * payroll_rates: (personel, branş?, süre?) başına oran. En özel oran seçilir:
--     önce branş + süre, sonra branş, sonra süre, sonra genel oran.
--   * Aylık oran sabit tutar olarak eklenir (ders sayısından bağımsız).
--   * Ayarlar (payroll modülü): pay_on_no_show, pay_on_late_cancel.
-- =============================================================================

alter table public.payroll_rates
  drop constraint payroll_rates_staff_unique,
  add column subject_id uuid references public.subjects(id) on delete cascade,
  add column session_minutes integer,
  add constraint payroll_rates_minutes_valid check (session_minutes is null or session_minutes between 5 and 600),
  add constraint payroll_rates_subject_same_tenant_fk
    foreign key (subject_id, tenant_id) references public.subjects (id, tenant_id);

create unique index payroll_rates_rule_unique on public.payroll_rates (
  tenant_id, staff_id,
  coalesce(subject_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(session_minutes, 0),
  rate_type
);
create index payroll_rates_subject_idx on public.payroll_rates (subject_id);

insert into public.module_features
  (module_code, key, name, description, default_enabled, depends_on, requires_modules, sort_order)
values
  ('payroll', 'rate_rules', 'Branşa ve süreye göre oran',
   'Aynı öğretmene enstrüman/branş ve ders süresine göre farklı ders ücreti.',
   false, '{}', '{}', 20),
  ('payroll', 'session_details', 'Ders ders döküm',
   'Hak edişte öğretmenin ödenen derslerinin tek tek listesi.',
   true, '{}', '{}', 30)
on conflict (module_code, key) do nothing;

update public.tenant_types
set default_features = jsonb_set(default_features, '{payroll}',
      coalesce(default_features -> 'payroll', '{}'::jsonb) || '{"rate_rules": true}'::jsonb),
    default_settings = jsonb_set(default_settings, '{payroll}',
      coalesce(default_settings -> 'payroll', '{}'::jsonb) || '{"pay_on_no_show": true, "pay_on_late_cancel": true}'::jsonb)
where code = 'music_school';

-- -----------------------------------------------------------------------------
-- Ödenen ders satırları
-- -----------------------------------------------------------------------------
-- kind: completed (yapıldı) · no_show (öğrenci gelmedi) · late_cancel (öğrenci
-- geç iptal etti) · scheduled (planlı; yalnızca "planlananları say" ayarında).
create or replace function private.payroll_lines(
  p_tenant_id uuid,
  p_start     date,
  p_end       date,
  p_include_scheduled boolean default false
)
returns table (
  session_id  uuid,
  staff_id    uuid,
  group_name  text,
  starts_at   timestamptz,
  minutes     integer,
  kind        text,
  rate_id     uuid,
  rate_type   text,
  rate_amount numeric,
  line_amount numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  with cfg as (
    select t.timezone,
           coalesce((private.module_setting(t.id, 'payroll', 'pay_on_no_show'))::boolean, true) as pay_no_show,
           coalesce((private.module_setting(t.id, 'payroll', 'pay_on_late_cancel'))::boolean, true) as pay_late
    from public.tenants t where t.id = p_tenant_id
  ),
  sess as (
    select s.id, s.teacher_id, s.starts_at, s.ends_at, cg.name as group_name, c.subject_id,
           (extract(epoch from (s.ends_at - s.starts_at)) / 60)::integer as minutes,
           case
             when s.status = 'cancelled' then 'late_cancel'
             when s.status = 'scheduled' then 'scheduled'
             when exists (select 1 from public.attendance a where a.session_id = s.id)
                  and not exists (
                    select 1 from public.attendance a
                    where a.session_id = s.id and a.status in ('present', 'late', 'excused')
                  ) then 'no_show'
             else 'completed'
           end as kind
    from public.sessions s
    cross join cfg
    left join public.class_groups cg on cg.id = s.class_group_id
    left join public.courses c on c.id = cg.course_id
    where s.tenant_id = p_tenant_id
      and s.teacher_id is not null
      and s.starts_at >= (p_start::timestamp at time zone cfg.timezone)
      and s.starts_at < ((p_end + 1)::timestamp at time zone cfg.timezone)
      and (
        s.status = 'completed'
        or (p_include_scheduled and s.status = 'scheduled')
        or (s.status = 'cancelled' and s.is_late_cancel and s.cancelled_by_party = 'student' and cfg.pay_late)
      )
  )
  select se.id, se.teacher_id, se.group_name, se.starts_at, se.minutes, se.kind,
         r.id, r.rate_type, r.amount,
         case r.rate_type
           when 'per_session' then r.amount
           when 'hourly' then round(se.minutes / 60.0 * r.amount, 2)
           else 0
         end
  from sess se
  cross join cfg
  left join lateral (
    select pr.id, pr.rate_type, pr.amount
    from public.payroll_rates pr
    where pr.tenant_id = p_tenant_id
      and pr.staff_id = se.teacher_id
      and pr.rate_type in ('per_session', 'hourly')
      and pr.effective_from <= (se.starts_at at time zone cfg.timezone)::date
      and (pr.subject_id is null or pr.subject_id = se.subject_id)
      and (pr.session_minutes is null or pr.session_minutes = se.minutes)
    order by (pr.subject_id is not null) desc, (pr.session_minutes is not null) desc, pr.effective_from desc
    limit 1
  ) r on true
  where se.kind <> 'no_show' or cfg.pay_no_show;
$$;

revoke execute on function private.payroll_lines(uuid, date, date, boolean) from public, anon, authenticated;

drop function if exists public.payroll_earnings(uuid, date, date, boolean);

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
  with lines as (
    select * from private.payroll_lines(p_tenant_id, p_start, p_end, p_include_scheduled)
  ),
  per_staff as (
    select l.staff_id, count(*) as cnt,
           round(coalesce(sum(l.minutes), 0) / 60.0, 2) as hours,
           coalesce(sum(l.line_amount), 0) as session_total
    from lines l
    group by l.staff_id
  ),
  rates as (
    select pr.staff_id,
           count(*) as rate_count,
           min(pr.rate_type) as one_type,
           min(pr.amount) as one_amount,
           coalesce(sum(pr.amount) filter (where pr.rate_type = 'monthly'), 0) as monthly_total
    from public.payroll_rates pr
    where pr.tenant_id = p_tenant_id
    group by pr.staff_id
  )
  select st.id,
         (st.first_name || ' ' || st.last_name),
         case when ra.rate_count = 1 then ra.one_type else 'mixed' end,
         case when ra.rate_count = 1 then ra.one_amount else null end,
         coalesce(ps.cnt, 0),
         coalesce(ps.hours, 0),
         coalesce(ps.session_total, 0) + ra.monthly_total
  from rates ra
  join public.staff st on st.id = ra.staff_id and st.tenant_id = p_tenant_id and st.deleted_at is null
  left join per_staff ps on ps.staff_id = ra.staff_id
  order by st.first_name, st.last_name;
end;
$$;

revoke execute on function public.payroll_earnings(uuid, date, date, boolean) from public, anon;
grant execute on function public.payroll_earnings(uuid, date, date, boolean) to authenticated;

-- Bir öğretmenin dönemdeki ödenen dersleri (döküm).
create or replace function public.payroll_session_details(
  p_tenant_id uuid,
  p_staff_id  uuid,
  p_start     date,
  p_end       date,
  p_include_scheduled boolean default false
)
returns table (
  session_id  uuid,
  group_name  text,
  starts_at   timestamptz,
  minutes     integer,
  kind        text,
  rate_type   text,
  rate_amount numeric,
  line_amount numeric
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
    select l.session_id, l.group_name, l.starts_at, l.minutes, l.kind, l.rate_type, l.rate_amount, l.line_amount
    from private.payroll_lines(p_tenant_id, p_start, p_end, p_include_scheduled) l
    where l.staff_id = p_staff_id
    order by l.starts_at;
end;
$$;

revoke execute on function public.payroll_session_details(uuid, uuid, date, date, boolean) from public, anon;
grant execute on function public.payroll_session_details(uuid, uuid, date, date, boolean) to authenticated;
