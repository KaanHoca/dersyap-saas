-- =============================================================================
-- DersYap — Ders hesabı: ders başı ücrette sözleşmesiz, esnek ödeme
-- =============================================================================
-- Eski akış: ders başı borç ancak dönem sonunda bill_lessons çalışınca bir
-- ücret sözleşmesine dönüşüyordu; ödeme de o sözleşmeye bağlanıyordu.
--
-- Yeni akış (2026-12-12 kararı):
--   * Ders yapıldıkça (yoklama girilince / öğrenci geç iptal edince) ders,
--     öğrencinin o dersteki hesabına o günkü ders ücretiyle yazılır
--     (lesson_charges, contract_id boş). Sözleşme yok.
--   * Veli istediği zaman istediği kadar ders öder: ödeme ders adedi olarak
--     tutulur (payments.lesson_count + class_group_id, contract_id boş).
--   * Ödenen adet yapılan dersleri en eskiden başlayarak kapatır; artan adet
--     peşin ödenmiş ders olarak kalır ve sonraki dersleri kapatır. Peşin ödenen
--     ders sonradan ücret artsa da yeniden ücretlenmez (adetle sayılır).
--   * Ücreti tanımlanmadan yapılan ders tutarsız (amount null) yazılır; borç
--     hesaplanırken dersin güncel ücreti kullanılır.
--
-- Hangi dersin ödendiği saklanmaz, adetten hesaplanır: yoklama düzeltilince ya
-- da bir ödeme silinince hesap kendiliğinden tutarlı kalır.
-- =============================================================================

-- =============================================================================
-- 1) Şema
-- =============================================================================

-- Ders kaydı: sözleşmesiz olabilir; hangi derse (gruba) ait olduğu ve gerekçe.
alter table public.lesson_charges
  alter column contract_id drop not null,
  alter column amount drop not null,
  add column class_group_id uuid,
  add column reason text not null default 'attended';

update public.lesson_charges lc
set class_group_id = s.class_group_id
from public.sessions s
where s.id = lc.session_id and lc.class_group_id is null;

alter table public.lesson_charges
  alter column class_group_id set not null,
  alter column reason drop default,
  add constraint lesson_charges_reason_valid check (reason in ('attended', 'no_show', 'late_cancel')),
  add constraint lesson_charges_class_group_id_same_tenant_fk
    foreign key (class_group_id, tenant_id) references public.class_groups (id, tenant_id);

create index lesson_charges_account_idx on public.lesson_charges (tenant_id, student_id, class_group_id)
  where contract_id is null;
create index lesson_charges_group_idx on public.lesson_charges (class_group_id);

-- Ders ödemesi: sözleşmesiz, ders adedi ve ders (grup) ile.
alter table public.payments
  alter column contract_id drop not null,
  add column class_group_id uuid,
  add column lesson_count integer,
  add constraint payments_lesson_count_valid check (lesson_count is null or lesson_count between 1 and 500),
  add constraint payments_contract_or_lessons check (
    contract_id is not null or (class_group_id is not null and lesson_count is not null)
  ),
  add constraint payments_class_group_id_same_tenant_fk
    foreign key (class_group_id, tenant_id) references public.class_groups (id, tenant_id);

create index payments_lesson_account_idx on public.payments (tenant_id, student_id, class_group_id)
  where contract_id is null;
create index payments_class_group_idx on public.payments (class_group_id);

-- Özelliğin ve iznin yeni anlamı.
update public.module_features
set description = 'Dersler yapıldıkça öğrencinin ders hesabına yazılır; veli istediği kadar dersi, dilerse önden öder.'
where module_code = 'lesson_packages' and key = 'pay_per_lesson';

update public.permissions
set name = 'Ders hesaplarını yönet',
    description = 'Ders başı ücretli öğrencilerin yapılan, ödenen ve peşin derslerini görme.'
where code = 'lesson_packages.billing.manage';

-- =============================================================================
-- 2) Dersin ücreti
-- =============================================================================
-- Bireysel derste tanımlı ücret, yoksa programın varsayılan ücreti.
create or replace function private.lesson_fee(p_class_group_id uuid)
returns numeric
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(cg.lesson_fee, c.default_fee)
  from public.class_groups cg
  left join public.courses c on c.id = cg.course_id
  where cg.id = p_class_group_id;
$$;

revoke execute on function private.lesson_fee(uuid) from public, anon, authenticated;

-- =============================================================================
-- 3) Ders yapıldıkça hesaba yazma
-- =============================================================================
-- Bir dersin hesap kayıtlarını yeniden hesaplar. Kurallar paket düşümüyle aynı:
-- geldi/geç → attended; gelmedi → no_show (no_show_consumes açıksa); öğrenci
-- geç iptal ettiyse → late_cancel (late_cancel_consumes açıksa). Paketten hak
-- düşülen ders hesaba yazılmaz. Eski (sözleşmeye bağlanmış) kayıtlara dokunulmaz.
create or replace function private.sync_lesson_charges(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session  public.sessions;
  v_timezone text;
  v_date     date;
  v_no_show  boolean;
  v_late     boolean;
  v_fee      numeric;
begin
  select * into v_session from public.sessions s where s.id = p_session_id;
  if v_session.id is null or v_session.class_group_id is null then
    return;
  end if;
  if not private.has_feature(v_session.tenant_id, 'lesson_packages.pay_per_lesson') then
    return;
  end if;

  select t.timezone into v_timezone from public.tenants t where t.id = v_session.tenant_id;
  v_date    := (v_session.starts_at at time zone v_timezone)::date;
  v_no_show := coalesce((private.module_setting(v_session.tenant_id, 'lesson_packages', 'no_show_consumes'))::boolean, true);
  v_late    := coalesce((private.module_setting(v_session.tenant_id, 'lesson_packages', 'late_cancel_consumes'))::boolean, true);

  create temporary table if not exists pg_temp.charge_targets (student_id uuid, reason text) on commit drop;
  truncate pg_temp.charge_targets;

  if v_session.status <> 'cancelled' and v_session.attendance_taken_at is not null then
    insert into pg_temp.charge_targets
    select a.student_id,
           case when a.status in ('present', 'late') then 'attended' else 'no_show' end
    from public.attendance a
    where a.session_id = v_session.id
      and (a.status in ('present', 'late') or (a.status = 'absent' and v_no_show));
  elsif v_session.status = 'cancelled'
        and v_session.is_late_cancel
        and v_session.cancelled_by_party = 'student'
        and v_late then
    insert into pg_temp.charge_targets
    select e.student_id, 'late_cancel'
    from public.enrollments e
    where e.class_group_id = v_session.class_group_id
      and e.status in ('active', 'left', 'completed')
      and e.enrolled_at <= v_date
      and (e.left_at is null or e.left_at >= v_date);
  end if;

  -- Paketten düşülen dersler hesaba yazılmaz.
  delete from pg_temp.charge_targets t
  where exists (
    select 1 from public.package_usages u
    where u.session_id = v_session.id and u.student_id = t.student_id
  );

  -- Artık geçerli olmayan kayıtlar (yalnız sözleşmesizler).
  delete from public.lesson_charges lc
  where lc.session_id = v_session.id
    and lc.contract_id is null
    and lc.student_id not in (select t.student_id from pg_temp.charge_targets t);

  -- Gerekçesi değişenler (tutar ilk yazıldığı gibi kalır).
  update public.lesson_charges lc
  set reason = t.reason
  from pg_temp.charge_targets t
  where lc.session_id = v_session.id
    and lc.student_id = t.student_id
    and lc.contract_id is null
    and lc.reason <> t.reason;

  -- Yeni kayıtlar, dersin bugünkü ücretiyle.
  v_fee := private.lesson_fee(v_session.class_group_id);
  insert into public.lesson_charges (tenant_id, session_id, student_id, class_group_id, contract_id, amount, reason)
  select v_session.tenant_id, v_session.id, t.student_id, v_session.class_group_id, null, v_fee, t.reason
  from pg_temp.charge_targets t
  on conflict (session_id, student_id) do nothing;
end;
$$;

revoke execute on function private.sync_lesson_charges(uuid) from public, anon, authenticated;

-- Paket düşümü bittikten sonra ders hesabı tazelenir (paketten düşülen ders
-- hesaba yazılmasın diye sıra önemli). Gövde 20261105091000 ile aynı; yalnız
-- sondaki çağrı ve modül kapalıyken de hesabın tazelenmesi eklendi.
create or replace function private.sync_package_usage(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session   public.sessions;
  v_timezone  text;
  v_date      date;
  v_no_show   boolean;
  v_late      boolean;
  v_expiry    boolean;
  v_target    record;
  v_existing  public.package_usages;
  v_package   uuid;
  v_touched   uuid[] := '{}';
begin
  select * into v_session from public.sessions s where s.id = p_session_id;
  if v_session.id is null then
    return;
  end if;
  if not private.is_module_enabled(v_session.tenant_id, 'lesson_packages') then
    return;
  end if;

  select t.timezone into v_timezone from public.tenants t where t.id = v_session.tenant_id;
  v_date    := (v_session.starts_at at time zone v_timezone)::date;
  v_no_show := coalesce((private.module_setting(v_session.tenant_id, 'lesson_packages', 'no_show_consumes'))::boolean, true);
  v_late    := coalesce((private.module_setting(v_session.tenant_id, 'lesson_packages', 'late_cancel_consumes'))::boolean, true);
  v_expiry  := private.has_feature(v_session.tenant_id, 'lesson_packages.expiry');

  create temporary table if not exists pg_temp.package_targets (student_id uuid, reason text) on commit drop;
  truncate pg_temp.package_targets;

  if v_session.status <> 'cancelled' and v_session.attendance_taken_at is not null then
    insert into pg_temp.package_targets
    select a.student_id,
           case when a.status in ('present', 'late') then 'attended' else 'no_show' end
    from public.attendance a
    where a.session_id = v_session.id
      and (a.status in ('present', 'late') or (a.status = 'absent' and v_no_show));
  elsif v_session.status = 'cancelled'
        and v_session.is_late_cancel
        and v_session.cancelled_by_party = 'student'
        and v_late then
    insert into pg_temp.package_targets
    select e.student_id, 'late_cancel'
    from public.enrollments e
    where e.class_group_id = v_session.class_group_id
      and e.status in ('active', 'left', 'completed')
      and e.enrolled_at <= v_date
      and (e.left_at is null or e.left_at >= v_date);
  end if;

  with removed as (
    delete from public.package_usages u
    where u.session_id = v_session.id
      and u.student_id not in (select t.student_id from pg_temp.package_targets t)
    returning u.student_package_id
  )
  select v_touched || coalesce(array_agg(student_package_id), '{}') into v_touched from removed;

  for v_target in select * from pg_temp.package_targets loop
    select * into v_existing from public.package_usages u
    where u.session_id = v_session.id and u.student_id = v_target.student_id;

    if v_existing.id is not null then
      if v_existing.reason <> v_target.reason then
        update public.package_usages set reason = v_target.reason where id = v_existing.id;
      end if;
      continue;
    end if;

    v_package := null;
    select p.id into v_package
    from public.student_packages p
    where p.tenant_id = v_session.tenant_id
      and p.student_id = v_target.student_id
      and p.status = 'active'
      and (p.class_group_id is null or p.class_group_id = v_session.class_group_id)
      and p.starts_on <= v_date
      and (not v_expiry or p.expires_on is null or p.expires_on >= v_date)
      and private.package_used(p.id) < p.lesson_count
    order by (p.class_group_id is null), p.expires_on nulls last, p.starts_on, p.created_at
    limit 1;

    if v_package is not null then
      insert into public.package_usages (tenant_id, student_package_id, student_id, session_id, reason, quantity)
      values (v_session.tenant_id, v_package, v_target.student_id, v_session.id, v_target.reason, 1);
      v_touched := v_touched || v_package;
    end if;
  end loop;

  perform private.refresh_package_status(x) from unnest(v_touched) as x;

  perform private.sync_lesson_charges(v_session.id);
end;
$$;

revoke execute on function private.sync_package_usage(uuid) from public, anon, authenticated;

-- =============================================================================
-- 4) Ders hesabı özeti
-- =============================================================================
-- Öğrenci × ders başına: yapılan, ödenen, ödenmemiş (adet + tutar), peşin kalan.
-- Satırlar: hesapta kaydı/ödemesi olanlar + ders başı ücretlenebilecek aktif
-- kayıtlar (bireysel ders ya da ücreti tanımlı grup).
create or replace function private.lesson_account_rows(p_tenant_id uuid, p_student_id uuid default null)
returns table (
  student_id      uuid,
  student_name    text,
  class_group_id  uuid,
  group_name      text,
  group_type      text,
  fee             numeric,
  lessons_done    integer,
  lessons_paid    integer,
  unpaid_count    integer,
  unpaid_amount   numeric,
  unpriced_count  integer,
  prepaid_count   integer,
  paid_total      numeric,
  last_paid_at    date,
  last_lesson_at  timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with ch as (
    select lc.student_id, lc.class_group_id, lc.amount, s.starts_at,
           row_number() over (partition by lc.student_id, lc.class_group_id order by s.starts_at, lc.id) as rn
    from public.lesson_charges lc
    join public.sessions s on s.id = lc.session_id
    where lc.tenant_id = p_tenant_id
      and lc.contract_id is null
      and (p_student_id is null or lc.student_id = p_student_id)
  ),
  pay as (
    select p.student_id, p.class_group_id,
           sum(p.lesson_count)::integer as cnt, sum(p.amount) as total, max(p.paid_at) as last_paid
    from public.payments p
    where p.tenant_id = p_tenant_id
      and p.contract_id is null
      and p.student_id is not null
      and (p_student_id is null or p.student_id = p_student_id)
    group by p.student_id, p.class_group_id
  ),
  accounts as (
    select ch.student_id, ch.class_group_id from ch
    union
    select pay.student_id, pay.class_group_id from pay
    union
    select e.student_id, e.class_group_id
    from public.enrollments e
    join public.class_groups cg on cg.id = e.class_group_id
    where e.tenant_id = p_tenant_id
      and e.status = 'active'
      and cg.deleted_at is null
      and (cg.group_type = 'private' or private.lesson_fee(cg.id) is not null)
      and (p_student_id is null or e.student_id = p_student_id)
  )
  select a.student_id, st.full_name, a.class_group_id, cg.name, cg.group_type,
         private.lesson_fee(cg.id),
         coalesce(c.done, 0),
         coalesce(pay.cnt, 0),
         greatest(coalesce(c.done, 0) - coalesce(pay.cnt, 0), 0),
         coalesce(u.amount, 0),
         coalesce(u.unpriced, 0),
         greatest(coalesce(pay.cnt, 0) - coalesce(c.done, 0), 0),
         coalesce(pay.total, 0),
         pay.last_paid,
         c.last_at
  from accounts a
  join public.students st on st.id = a.student_id and st.deleted_at is null
  join public.class_groups cg on cg.id = a.class_group_id
  left join pay on pay.student_id = a.student_id and pay.class_group_id = a.class_group_id
  left join lateral (
    select count(*)::integer as done, max(ch.starts_at) as last_at
    from ch where ch.student_id = a.student_id and ch.class_group_id = a.class_group_id
  ) c on true
  -- Ödenmemiş dersler: ödenen adetten sonraki kayıtlar (en eskiden kapanır).
  left join lateral (
    select sum(coalesce(ch.amount, private.lesson_fee(a.class_group_id))) as amount,
           (count(*) filter (where ch.amount is null and private.lesson_fee(a.class_group_id) is null))::integer as unpriced
    from ch
    where ch.student_id = a.student_id and ch.class_group_id = a.class_group_id
      and ch.rn > coalesce(pay.cnt, 0)
  ) u on true
  order by st.full_name, cg.name;
$$;

revoke execute on function private.lesson_account_rows(uuid, uuid) from public, anon, authenticated;

create or replace function public.lesson_accounts(p_tenant_id uuid, p_student_id uuid default null)
returns table (
  student_id      uuid,
  student_name    text,
  class_group_id  uuid,
  group_name      text,
  group_type      text,
  fee             numeric,
  lessons_done    integer,
  lessons_paid    integer,
  unpaid_count    integer,
  unpaid_amount   numeric,
  unpriced_count  integer,
  prepaid_count   integer,
  paid_total      numeric,
  last_paid_at    date,
  last_lesson_at  timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.has_permission(p_tenant_id, 'finance.payment.read')) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;
  return query select * from private.lesson_account_rows(p_tenant_id, p_student_id);
end;
$$;

revoke execute on function public.lesson_accounts(uuid, uuid) from public, anon;
grant execute on function public.lesson_accounts(uuid, uuid) to authenticated;

-- Bir öğrencinin bir dersteki hesabının dökümü: dersler (ödendi mi) ve ödemeler.
create or replace function public.lesson_account_detail(p_student_id uuid, p_class_group_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tenant uuid;
  v_fee    numeric;
  v_paid   integer;
begin
  select s.tenant_id into v_tenant from public.students s where s.id = p_student_id;
  if v_tenant is null
     or not exists (select 1 from public.class_groups cg where cg.id = p_class_group_id and cg.tenant_id = v_tenant) then
    raise exception 'Kayıt bulunamadı.' using errcode = '22023';
  end if;
  if not (select private.has_permission(v_tenant, 'finance.payment.read')) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;

  v_fee := private.lesson_fee(p_class_group_id);
  select coalesce(sum(p.lesson_count), 0)::integer into v_paid
  from public.payments p
  where p.student_id = p_student_id and p.class_group_id = p_class_group_id and p.contract_id is null;

  return jsonb_build_object(
    'fee', v_fee,
    'paid_count', v_paid,
    'lessons', coalesce((
      select jsonb_agg(jsonb_build_object(
               'session_id', x.session_id, 'starts_at', x.starts_at, 'reason', x.reason,
               'amount', coalesce(x.amount, v_fee), 'paid', x.rn <= v_paid)
             order by x.starts_at desc)
      from (
        select lc.session_id, s.starts_at, lc.reason, lc.amount,
               row_number() over (order by s.starts_at, lc.id) as rn
        from public.lesson_charges lc
        join public.sessions s on s.id = lc.session_id
        where lc.student_id = p_student_id and lc.class_group_id = p_class_group_id and lc.contract_id is null
      ) x
    ), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'paid_at', p.paid_at, 'amount', p.amount, 'lesson_count', p.lesson_count,
               'method', p.method, 'reference', p.reference, 'notes', p.notes)
             order by p.paid_at desc, p.created_at desc)
      from public.payments p
      where p.student_id = p_student_id and p.class_group_id = p_class_group_id and p.contract_id is null
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.lesson_account_detail(uuid, uuid) from public, anon;
grant execute on function public.lesson_account_detail(uuid, uuid) to authenticated;

-- =============================================================================
-- 5) Ders ödemesi
-- =============================================================================
-- N ders ödenir: önce ödenmemiş dersler (en eskiden, yazıldıkları ücretle),
-- artanı peşin ders (bugünkü ücretle). p_amount verilirse o tutar kaydedilir
-- (indirim, yuvarlama); verilmezse hesaplanan tutar.
create or replace function public.pay_lessons(
  p_student_id     uuid,
  p_class_group_id uuid,
  p_lesson_count   integer,
  p_amount         numeric default null,
  p_paid_at        date default null,
  p_method         text default null,
  p_reference      text default null,
  p_notes          text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tenant   uuid;
  v_tz       text;
  v_fee      numeric;
  v_paid     integer;
  v_unpaid   numeric;
  v_open     integer;
  v_missing  integer;
  v_extra    integer;
  v_amount   numeric;
  v_id       uuid;
begin
  select s.tenant_id into v_tenant from public.students s where s.id = p_student_id and s.deleted_at is null;
  if v_tenant is null then
    raise exception 'Öğrenci bulunamadı.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.class_groups cg where cg.id = p_class_group_id and cg.tenant_id = v_tenant) then
    raise exception 'Ders bulunamadı.' using errcode = '22023';
  end if;
  if not (select private.has_permission(v_tenant, 'finance.payment.create'))
     or not private.is_module_enabled(v_tenant, 'finance') then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;
  if not private.has_feature(v_tenant, 'lesson_packages.pay_per_lesson') then
    raise exception 'Ders başı ücretlendirme bu kurumda kapalı.' using errcode = 'P0001';
  end if;
  if p_lesson_count is null or p_lesson_count < 1 or p_lesson_count > 500 then
    raise exception 'Ders sayısı 1 ile 500 arasında olmalı.' using errcode = '22023';
  end if;
  if p_amount is not null and p_amount <= 0 then
    raise exception 'Tutar 0''dan büyük olmalı.' using errcode = '22023';
  end if;
  if p_method is not null and p_method not in ('cash', 'card', 'transfer', 'other') then
    raise exception 'Geçersiz ödeme yöntemi.' using errcode = '22023';
  end if;

  select t.timezone into v_tz from public.tenants t where t.id = v_tenant;
  v_fee := private.lesson_fee(p_class_group_id);

  select coalesce(sum(p.lesson_count), 0)::integer into v_paid
  from public.payments p
  where p.student_id = p_student_id and p.class_group_id = p_class_group_id and p.contract_id is null;

  -- Bu ödemenin kapatacağı ödenmemiş dersler.
  select coalesce(sum(coalesce(x.amount, v_fee)), 0),
         count(*)::integer,
         (count(*) filter (where x.amount is null and v_fee is null))::integer
    into v_unpaid, v_open, v_missing
  from (
    select lc.amount
    from public.lesson_charges lc
    join public.sessions s on s.id = lc.session_id
    where lc.student_id = p_student_id and lc.class_group_id = p_class_group_id and lc.contract_id is null
    order by s.starts_at, lc.id
    offset v_paid
    limit p_lesson_count
  ) x;

  v_extra := p_lesson_count - v_open;
  if p_amount is null and (v_missing > 0 or (v_extra > 0 and v_fee is null)) then
    raise exception 'Bu dersin ücreti tanımlı değil; tutarı elle girin ya da ders ücretini tanımlayın.' using errcode = 'P0001';
  end if;
  v_amount := coalesce(p_amount, v_unpaid + v_extra * coalesce(v_fee, 0));
  if v_amount <= 0 then
    raise exception 'Tutar 0''dan büyük olmalı.' using errcode = '22023';
  end if;

  insert into public.payments (
    tenant_id, contract_id, installment_id, student_id, class_group_id, lesson_count,
    amount, paid_at, method, reference, notes, created_by
  )
  values (
    v_tenant, null, null, p_student_id, p_class_group_id, p_lesson_count,
    v_amount, coalesce(p_paid_at, (now() at time zone v_tz)::date), coalesce(p_method, 'cash'),
    nullif(trim(p_reference), ''), nullif(trim(p_notes), ''), (select auth.uid())
  )
  returning id into v_id;

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, changes)
  values (v_tenant, (select auth.uid()), 'payment.created', 'student', p_student_id,
          jsonb_build_object('payment_id', v_id, 'class_group_id', p_class_group_id,
                             'lesson_count', p_lesson_count, 'amount', v_amount));

  return v_id;
end;
$$;

revoke execute on function public.pay_lessons(uuid, uuid, integer, numeric, date, text, text, text) from public, anon;
grant execute on function public.pay_lessons(uuid, uuid, integer, numeric, date, text, text, text) to authenticated;

-- =============================================================================
-- 6) Eski dönem sonu faturalama kaldırılıyor
-- =============================================================================
drop function if exists public.bill_lessons(uuid, date, date, date, uuid[]);
drop function if exists public.preview_lesson_billing(uuid, date, date);
drop function if exists private.billable_lessons(uuid, date, date, uuid);

-- =============================================================================
-- 7) Mali özet: ders hesapları da sayılır
-- =============================================================================
-- Ödenmemiş derslerin kurum toplamı; ödeme görme izni yoksa sıfır.
create or replace function private.lesson_unpaid_totals(p_tenant_id uuid)
returns table (unpaid_amount numeric, unpaid_count bigint, unpaid_students bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_permission(p_tenant_id, 'finance.payment.read') then
    return query select 0::numeric, 0::bigint, 0::bigint;
    return;
  end if;
  return query
    select coalesce(sum(r.unpaid_amount), 0), coalesce(sum(r.unpaid_count), 0)::bigint,
           count(*) filter (where r.unpaid_count > 0)
    from private.lesson_account_rows(p_tenant_id) r;
end;
$$;

revoke execute on function private.lesson_unpaid_totals(uuid) from public, anon;
grant execute on function private.lesson_unpaid_totals(uuid) to authenticated;

-- total_billed: sözleşmeler + yapılan derslerin tutarı + peşin ödenen dersler
-- (tahsilat oranı %100'ü aşmasın diye). Ödenmemiş dersler ayrı gösterilir.
create or replace function public.get_finance_summary(p_tenant_id uuid)
returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with lessons as (
    select * from private.lesson_unpaid_totals(p_tenant_id)
  )
  select jsonb_build_object(
    'total_billed',
      coalesce((select sum(net_amount) from public.fee_contracts
                where tenant_id = p_tenant_id and status <> 'cancelled' and deleted_at is null), 0)
      + coalesce((select sum(amount) from public.payments
                  where tenant_id = p_tenant_id and contract_id is null), 0)
      + (select unpaid_amount from lessons),
    'total_collected', coalesce((select sum(amount) from public.payments where tenant_id = p_tenant_id), 0),
    'overdue_amount', coalesce((select sum(amount - paid_amount) from public.installments
                                where tenant_id = p_tenant_id and paid_amount < amount and due_date < current_date), 0),
    'overdue_count', coalesce((select count(*) from public.installments
                               where tenant_id = p_tenant_id and paid_amount < amount and due_date < current_date), 0),
    'month_collected', coalesce((select sum(amount) from public.payments
                                 where tenant_id = p_tenant_id and date_trunc('month', paid_at) = date_trunc('month', current_date)), 0),
    'lesson_unpaid_amount', (select unpaid_amount from lessons),
    'lesson_unpaid_count', (select unpaid_count from lessons),
    'lesson_unpaid_students', (select unpaid_students from lessons)
  );
$$;

revoke execute on function public.get_finance_summary(uuid) from public, anon;
grant execute on function public.get_finance_summary(uuid) to authenticated;

-- =============================================================================
-- 8) Geçmiş dersler hesaba yazılsın
-- =============================================================================
do $$
declare
  v_id uuid;
begin
  for v_id in
    select s.id
    from public.sessions s
    where private.has_feature(s.tenant_id, 'lesson_packages.pay_per_lesson')
      and (s.attendance_taken_at is not null or (s.status = 'cancelled' and s.is_late_cancel))
  loop
    perform private.sync_lesson_charges(v_id);
  end loop;
end;
$$;
