-- =============================================================================
-- Standart ders ücreti ve öğretmen ücretinin geçmiş derslere işlemesi
-- =============================================================================
-- 1) Ders başı ücretli kurumda her derse tek tek ücret girmek gerekmesin:
--    kurumun ders paketleri ayarlarındaki `default_lesson_fee` (0 = yok),
--    derse ya da programa ücret girilmemişse dersin ücreti olur. Ücretsiz
--    yazılmış (amount null) eski ders kayıtları da hesapta bu ücretle görünür,
--    çünkü lesson_account_rows null tutarı güncel ücretle tamamlıyor.
--
-- 2) Öğretmenin ücreti eklendiği gün (effective_from = current_date) geçerli
--    oluyordu: kurulumdan önce girilen ya da geçmiş tarihli dersler hak edişte
--    0 TL görünüyordu. Artık ders tarihinde geçerli oran yoksa öğretmenin
--    (aynı branş/süre kuralına uyan) en eski oranı kullanılır; sonraki ücret
--    değişiklikleri yine kendi tarihinden itibaren geçerli.

create or replace function private.lesson_fee(p_class_group_id uuid)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    cg.lesson_fee,
    c.default_fee,
    nullif(
      case when jsonb_typeof(tm.settings -> 'default_lesson_fee') = 'number'
           then (tm.settings ->> 'default_lesson_fee')::numeric
      end,
      0
    )
  )
  from public.class_groups cg
  left join public.courses c on c.id = cg.course_id
  left join public.tenant_modules tm
    on tm.tenant_id = cg.tenant_id and tm.module_code = 'lesson_packages'
  where cg.id = p_class_group_id;
$$;

revoke execute on function private.lesson_fee(uuid) from public, anon, authenticated;

create or replace function private.payroll_lines(
  p_tenant_id uuid,
  p_start date,
  p_end date,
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
           (s.starts_at at time zone cfg.timezone)::date as day,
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
    -- Önce ders tarihinde geçerli oranlar (en özel kural, en yeni tarih);
    -- hiçbiri yoksa en özel kuraldaki en eski oran.
    select pr.id, pr.rate_type, pr.amount
    from public.payroll_rates pr
    where pr.tenant_id = p_tenant_id
      and pr.staff_id = se.teacher_id
      and pr.rate_type in ('per_session', 'hourly')
      and (pr.subject_id is null or pr.subject_id = se.subject_id)
      and (pr.session_minutes is null or pr.session_minutes = se.minutes)
    order by (pr.effective_from <= se.day) desc,
             (pr.subject_id is not null) desc,
             (pr.session_minutes is not null) desc,
             case when pr.effective_from <= se.day then pr.effective_from end desc nulls last,
             pr.effective_from asc
    limit 1
  ) r on true
  where se.kind <> 'no_show' or cfg.pay_no_show;
$$;

revoke execute on function private.payroll_lines(uuid, date, date, boolean) from public, anon, authenticated;
