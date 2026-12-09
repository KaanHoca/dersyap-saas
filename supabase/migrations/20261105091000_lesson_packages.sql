-- =============================================================================
-- DersYap — Ders Paketleri ve kalan ders hakkı (lesson_packages)
-- =============================================================================
-- "8 derslik piyano paketi, 3 hakkı kaldı" sorusunun cevabı.
--
--   package_templates : kurumun sattığı paket tanımları (ders sayısı, süre, fiyat).
--   student_packages  : öğrenciye satılan paket; bir bireysel derse / gruba
--                       bağlanabilir. Satışta ücret sözleşmesi de açılır.
--   package_usages    : hak defteri. Ders başına öğrenci başına en fazla bir
--                       otomatik düşüm; elle düzeltme (iade/ekleme) de buraya.
--   lesson_charges    : ders başı ücretlendirmede hangi dersin hangi
--                       sözleşmeyle faturalandığı (çifte faturayı önler).
--
-- Hak düşümü veritabanında, tetikleyiciyle yapılır: yoklama girildiğinde,
-- değiştiğinde ya da ders iptal edildiğinde ilgili dersin düşümleri yeniden
-- hesaplanır. Böylece ekran nereden yazarsa yazsın bakiye tutarlı kalır.
-- =============================================================================

-- =============================================================================
-- 1) Modül, izinler, özellikler
-- =============================================================================
insert into public.modules (code, name, description, category, is_core, depends_on, icon, base_route, sort_order)
values ('lesson_packages', 'Ders Paketleri',
        'Ders paketi satışı, kalan ders hakkı, son kullanma tarihi ve ders başı ücretlendirme.',
        'operations', false, '{"finance","scheduling"}', 'package', '/paketler', 175)
on conflict (code) do nothing;

update public.modules set is_addon = true, monthly_price = 99 where code = 'lesson_packages';

insert into public.plan_modules (plan_code, module_code)
values ('kurumsal', 'lesson_packages')
on conflict do nothing;

insert into public.permissions (code, module_code, name, description, sort_order) values
  ('lesson_packages.package.read',     'lesson_packages', 'Paketleri ve kalan hakları görüntüle', null, 10),
  ('lesson_packages.package.manage',   'lesson_packages', 'Paket tanımla ve sat', 'Paket şablonları, satış ve hak düzeltmesi.', 20),
  ('lesson_packages.billing.manage',   'lesson_packages', 'Ders başı ücretlendirme yap', 'Dönemde yapılan dersleri sözleşmeye dönüştürme.', 30)
on conflict (code) do nothing;

insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r
cross join public.permissions p
where p.module_code = 'lesson_packages'
  and (
    r.code in ('admin', 'manager', 'accountant')
    or (r.code = 'assistant' and p.code in ('lesson_packages.package.read', 'lesson_packages.package.manage'))
    or (r.code = 'teacher' and p.code = 'lesson_packages.package.read')
  )
on conflict do nothing;

insert into public.module_features
  (module_code, key, name, description, default_enabled, depends_on, requires_modules, sort_order)
values
  ('lesson_packages', 'expiry', 'Son kullanma tarihi',
   'Paketin geçerlilik süresi; süresi dolan paketten hak düşülmez.', true, '{}', '{}', 10),
  ('lesson_packages', 'manual_adjustment', 'Elle hak düzeltmesi',
   'Pakete hak ekleme ya da iade (gerekçeyle, denetim kaydında).', true, '{}', '{}', 20),
  ('lesson_packages', 'pay_per_lesson', 'Ders başı ücretlendirme',
   'Paketi olmayan öğrencinin dönemde yaptığı dersleri ders ücretinden sözleşmeye dönüştürme.', false, '{}', '{}', 30)
on conflict (module_code, key) do nothing;

-- =============================================================================
-- 2) Tablolar
-- =============================================================================
create table public.package_templates (
  id              uuid primary key default public.uuid_generate_v7(),
  tenant_id       uuid not null references public.tenants(id) on delete cascade,
  subject_id      uuid references public.subjects(id) on delete set null,
  name            text not null,
  lesson_count    integer not null,
  session_minutes integer,
  price           numeric(12,2) not null default 0,
  validity_days   integer,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  constraint package_templates_count_positive check (lesson_count between 1 and 500),
  constraint package_templates_minutes_valid check (session_minutes is null or session_minutes between 5 and 600),
  constraint package_templates_price_non_negative check (price >= 0),
  constraint package_templates_validity_positive check (validity_days is null or validity_days between 1 and 3650),
  constraint package_templates_id_tenant_key unique (id, tenant_id),
  constraint package_templates_subject_same_tenant_fk
    foreign key (subject_id, tenant_id) references public.subjects (id, tenant_id)
);

create index package_templates_tenant_idx on public.package_templates (tenant_id) where is_active;
create index package_templates_subject_idx on public.package_templates (subject_id);

create table public.student_packages (
  id              uuid primary key default public.uuid_generate_v7(),
  tenant_id       uuid not null references public.tenants(id) on delete cascade,
  student_id      uuid not null references public.students(id) on delete cascade,
  -- Hakkın düşeceği bireysel ders / grup. Null ise öğrencinin tüm derslerinden düşer.
  class_group_id  uuid references public.class_groups(id) on delete set null,
  template_id     uuid references public.package_templates(id) on delete set null,
  contract_id     uuid references public.fee_contracts(id) on delete set null,
  name            text not null,
  lesson_count    integer not null,
  price           numeric(12,2) not null default 0,
  starts_on       date not null default current_date,
  expires_on      date,
  -- active: kullanımda · completed: hakkı bitti · cancelled: iptal edildi.
  -- "Süresi doldu" saklanmaz, expires_on'dan sorguda hesaplanır.
  status          text not null default 'active',
  notes           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references auth.users(id) on delete set null,

  constraint student_packages_count_positive check (lesson_count between 1 and 500),
  constraint student_packages_price_non_negative check (price >= 0),
  constraint student_packages_dates_ordered check (expires_on is null or expires_on >= starts_on),
  constraint student_packages_status_valid check (status in ('active', 'completed', 'cancelled')),
  constraint student_packages_id_tenant_key unique (id, tenant_id),
  constraint student_packages_student_same_tenant_fk
    foreign key (student_id, tenant_id) references public.students (id, tenant_id),
  constraint student_packages_group_same_tenant_fk
    foreign key (class_group_id, tenant_id) references public.class_groups (id, tenant_id),
  constraint student_packages_template_same_tenant_fk
    foreign key (template_id, tenant_id) references public.package_templates (id, tenant_id),
  constraint student_packages_contract_same_tenant_fk
    foreign key (contract_id, tenant_id) references public.fee_contracts (id, tenant_id)
);

create index student_packages_student_idx on public.student_packages (student_id, status);
create index student_packages_group_idx on public.student_packages (class_group_id);
create index student_packages_tenant_idx on public.student_packages (tenant_id, status);
create index student_packages_template_idx on public.student_packages (template_id);
create index student_packages_contract_idx on public.student_packages (contract_id);

create table public.package_usages (
  id                 uuid primary key default public.uuid_generate_v7(),
  tenant_id          uuid not null references public.tenants(id) on delete cascade,
  student_package_id uuid not null references public.student_packages(id) on delete cascade,
  student_id         uuid not null references public.students(id) on delete cascade,
  session_id         uuid references public.sessions(id) on delete cascade,
  -- attended: derse geldi · no_show: haber vermeden gelmedi · late_cancel: geç
  -- iptal · manual: elle düzeltme (quantity negatifse iade).
  reason             text not null,
  quantity           integer not null default 1,
  note               text,
  created_at         timestamptz not null default now(),
  created_by         uuid references auth.users(id) on delete set null,

  constraint package_usages_reason_valid check (reason in ('attended', 'no_show', 'late_cancel', 'manual')),
  constraint package_usages_quantity_valid check (quantity <> 0 and quantity between -500 and 500),
  constraint package_usages_session_consistent check ((reason = 'manual') = (session_id is null)),
  constraint package_usages_package_same_tenant_fk
    foreign key (student_package_id, tenant_id) references public.student_packages (id, tenant_id),
  constraint package_usages_student_same_tenant_fk
    foreign key (student_id, tenant_id) references public.students (id, tenant_id),
  constraint package_usages_session_same_tenant_fk
    foreign key (session_id, tenant_id) references public.sessions (id, tenant_id)
);

-- Bir derste bir öğrenciden en fazla bir otomatik düşüm.
create unique index package_usages_session_student_unique
  on public.package_usages (session_id, student_id) where session_id is not null;
create index package_usages_package_idx on public.package_usages (student_package_id);
create index package_usages_student_idx on public.package_usages (student_id);
create index package_usages_tenant_idx on public.package_usages (tenant_id);

create table public.lesson_charges (
  id          uuid primary key default public.uuid_generate_v7(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  session_id  uuid not null references public.sessions(id) on delete cascade,
  student_id  uuid not null references public.students(id) on delete cascade,
  contract_id uuid not null references public.fee_contracts(id) on delete cascade,
  amount      numeric(12,2) not null,
  created_at  timestamptz not null default now(),

  constraint lesson_charges_amount_non_negative check (amount >= 0),
  constraint lesson_charges_unique unique (session_id, student_id),
  constraint lesson_charges_session_same_tenant_fk
    foreign key (session_id, tenant_id) references public.sessions (id, tenant_id),
  constraint lesson_charges_student_same_tenant_fk
    foreign key (student_id, tenant_id) references public.students (id, tenant_id),
  constraint lesson_charges_contract_same_tenant_fk
    foreign key (contract_id, tenant_id) references public.fee_contracts (id, tenant_id)
);

create index lesson_charges_student_idx on public.lesson_charges (student_id);
create index lesson_charges_contract_idx on public.lesson_charges (contract_id);
create index lesson_charges_tenant_idx on public.lesson_charges (tenant_id);

create trigger package_templates_set_updated_at before update on public.package_templates
  for each row execute function private.set_updated_at();
create trigger student_packages_set_updated_at before update on public.student_packages
  for each row execute function private.set_updated_at();

-- =============================================================================
-- 3) RLS
-- =============================================================================
alter table public.package_templates enable row level security;
alter table public.student_packages  enable row level security;
alter table public.package_usages    enable row level security;
alter table public.lesson_charges    enable row level security;

create policy package_templates_select on public.package_templates
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'lesson_packages.package.read'))
         and (select private.is_module_enabled(tenant_id, 'lesson_packages')));
create policy package_templates_write on public.package_templates
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'lesson_packages.package.manage'))
         and (select private.is_module_enabled(tenant_id, 'lesson_packages')))
  with check ((select private.has_permission(tenant_id, 'lesson_packages.package.manage'))
              and (select private.is_module_enabled(tenant_id, 'lesson_packages')));

create policy student_packages_select on public.student_packages
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'lesson_packages.package.read'))
         and (select private.is_module_enabled(tenant_id, 'lesson_packages')));
create policy student_packages_select_portal on public.student_packages
  for select to authenticated
  using (student_id in (select private.portal_student_ids()));
create policy student_packages_write on public.student_packages
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'lesson_packages.package.manage'))
         and (select private.is_module_enabled(tenant_id, 'lesson_packages')))
  with check ((select private.has_permission(tenant_id, 'lesson_packages.package.manage'))
              and (select private.is_module_enabled(tenant_id, 'lesson_packages')));

create policy package_usages_select on public.package_usages
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'lesson_packages.package.read'))
         and (select private.is_module_enabled(tenant_id, 'lesson_packages')));
create policy package_usages_select_portal on public.package_usages
  for select to authenticated
  using (student_id in (select private.portal_student_ids()));
-- Otomatik düşümler tetikleyiciden (definer) gelir; istemci yalnız elle düzeltme yazar.
create policy package_usages_write_manual on public.package_usages
  for all to authenticated
  using (reason = 'manual'
         and (select private.has_permission(tenant_id, 'lesson_packages.package.manage'))
         and (select private.is_module_enabled(tenant_id, 'lesson_packages')))
  with check (reason = 'manual'
              and (select private.has_permission(tenant_id, 'lesson_packages.package.manage'))
              and (select private.is_module_enabled(tenant_id, 'lesson_packages')));

create policy lesson_charges_select on public.lesson_charges
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'finance.contract.read')));
-- Yazma yalnız bill_lessons RPC'sinden (definer).

grant select, insert, update, delete on public.package_templates to authenticated;
grant select, insert, update, delete on public.student_packages to authenticated;
grant select, insert, update, delete on public.package_usages to authenticated;
grant select on public.lesson_charges to authenticated;

-- =============================================================================
-- 4) Hak düşümü
-- =============================================================================

-- Bir paketin kullanılan hakkı.
create or replace function private.package_used(p_package_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(u.quantity), 0)::integer
  from public.package_usages u
  where u.student_package_id = p_package_id;
$$;

-- Paket durumunu bakiyeye göre günceller (iptal edilmiş pakete dokunmaz).
create or replace function private.refresh_package_status(p_package_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.student_packages p
  set status = case when private.package_used(p.id) >= p.lesson_count then 'completed' else 'active' end
  where p.id = p_package_id
    and p.status <> 'cancelled'
    and p.status is distinct from
        case when private.package_used(p.id) >= p.lesson_count then 'completed' else 'active' end;
$$;

-- Bir dersin hak düşümlerini yeniden hesaplar.
--   * Ders yapıldıysa (yoklama girildi): geldi/geç → attended; gelmedi →
--     no_show (no_show_consumes ayarı açıksa); izinli → düşüm yok.
--   * Öğrenci geç iptal ettiyse: late_cancel (late_cancel_consumes açıksa),
--     dersin tarihinde aktif kayıtlı öğrencilerden.
--   * Diğer her durumda (iptal, planlı) otomatik düşüm silinir.
-- Paket seçimi: öğrencinin bu derse (ya da tüm derslerine) bağlı, dersin
-- tarihinde geçerli, hakkı kalan paketlerinden son kullanma tarihi en yakın olan.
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

  -- Bu dersten hak düşmesi gereken öğrenciler ve gerekçe.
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

  -- Artık düşmemesi gereken otomatik düşümler.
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
end;
$$;

revoke execute on function private.package_used(uuid) from public, anon;
revoke execute on function private.refresh_package_status(uuid) from public, anon, authenticated;
revoke execute on function private.sync_package_usage(uuid) from public, anon, authenticated;
grant execute on function private.package_used(uuid) to authenticated;

-- Tetikleyiciler: ifade düzeyinde, etkilenen dersler bir kez hesaplanır.
create or replace function private.on_attendance_change_packages()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session uuid;
begin
  if tg_op = 'DELETE' then
    for v_session in select distinct session_id from old_rows loop
      perform private.sync_package_usage(v_session);
    end loop;
  else
    for v_session in select distinct session_id from new_rows loop
      perform private.sync_package_usage(v_session);
    end loop;
  end if;
  return null;
end;
$$;

create trigger attendance_packages_insert
  after insert on public.attendance
  referencing new table as new_rows
  for each statement execute function private.on_attendance_change_packages();
create trigger attendance_packages_update
  after update on public.attendance
  referencing new table as new_rows
  for each statement execute function private.on_attendance_change_packages();
create trigger attendance_packages_delete
  after delete on public.attendance
  referencing old table as old_rows
  for each statement execute function private.on_attendance_change_packages();

create or replace function private.on_session_change_packages()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.sync_package_usage(new.id);
  return null;
end;
$$;

create trigger sessions_packages_sync
  after update of status, is_late_cancel, cancelled_by_party, attendance_taken_at on public.sessions
  for each row
  when (old.status is distinct from new.status
        or old.is_late_cancel is distinct from new.is_late_cancel
        or old.cancelled_by_party is distinct from new.cancelled_by_party
        or old.attendance_taken_at is distinct from new.attendance_taken_at)
  execute function private.on_session_change_packages();

-- Elle düzeltme ya da paket değişince durum tazelensin.
create or replace function private.on_usage_change_packages()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.refresh_package_status(coalesce(new.student_package_id, old.student_package_id));
  return null;
end;
$$;

create trigger package_usages_manual_refresh
  after insert or update or delete on public.package_usages
  for each row
  when (pg_trigger_depth() < 2)
  execute function private.on_usage_change_packages();

-- =============================================================================
-- 5) Bakiye sorgusu
-- =============================================================================
-- Kalan hak ve etkin durum (süresi dolmuş dahil) SQL'de, now() ile.
create or replace function public.package_balances(
  p_tenant_id  uuid,
  p_student_id uuid default null,
  p_class_group_id uuid default null
)
returns table (
  id               uuid,
  student_id       uuid,
  student_name     text,
  class_group_id   uuid,
  group_name       text,
  name             text,
  lesson_count     integer,
  used             integer,
  remaining        integer,
  price            numeric,
  starts_on        date,
  expires_on       date,
  days_left        integer,
  status           text,
  effective_status text,
  contract_id      uuid
)
language sql
stable
security invoker
set search_path = ''
as $$
  select p.id, p.student_id, st.full_name, p.class_group_id, cg.name, p.name,
         p.lesson_count,
         private.package_used(p.id),
         p.lesson_count - private.package_used(p.id),
         p.price, p.starts_on, p.expires_on,
         case when p.expires_on is null then null
              else (p.expires_on - (now() at time zone t.timezone)::date) end,
         p.status,
         case
           when p.status = 'cancelled' then 'cancelled'
           when private.package_used(p.id) >= p.lesson_count then 'completed'
           when p.expires_on is not null
                and p.expires_on < (now() at time zone t.timezone)::date
                and private.has_feature(p.tenant_id, 'lesson_packages.expiry') then 'expired'
           else 'active'
         end,
         p.contract_id
  from public.student_packages p
  join public.students st on st.id = p.student_id
  join public.tenants t on t.id = p.tenant_id
  left join public.class_groups cg on cg.id = p.class_group_id
  where p.tenant_id = p_tenant_id
    and (p_student_id is null or p.student_id = p_student_id)
    and (p_class_group_id is null or p.class_group_id = p_class_group_id)
  order by p.created_at desc;
$$;

revoke execute on function public.package_balances(uuid, uuid, uuid) from public, anon;
grant execute on function public.package_balances(uuid, uuid, uuid) to authenticated;

-- =============================================================================
-- 6) Paket satışı
-- =============================================================================
-- Paket + (istenirse) ücret sözleşmesi ve taksit planı tek işlemde.
create or replace function public.sell_package(
  p_student_id        uuid,
  p_name              text,
  p_lesson_count      integer,
  p_price             numeric,
  p_starts_on         date,
  p_expires_on        date default null,
  p_class_group_id    uuid default null,
  p_template_id       uuid default null,
  p_create_contract   boolean default true,
  p_discount_amount   numeric default 0,
  p_installment_count integer default 1,
  p_first_due_date    date default null,
  p_guardian_id       uuid default null,
  p_notes             text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_tenant_id  uuid;
  v_contract   public.fee_contracts;
  v_package_id uuid;
begin
  select s.tenant_id into v_tenant_id
  from public.students s where s.id = p_student_id and s.deleted_at is null;
  if v_tenant_id is null then
    raise exception 'Öğrenci bulunamadı.' using errcode = '22023';
  end if;
  if p_name is null or length(trim(p_name)) = 0 then
    raise exception 'Paket adı gerekli.' using errcode = '22023';
  end if;

  if p_create_contract and p_price > 0 then
    v_contract := public.create_fee_contract(
      p_student_id, p_price, coalesce(p_discount_amount, 0), coalesce(p_installment_count, 1),
      coalesce(p_first_due_date, p_starts_on), p_class_group_id, p_guardian_id, trim(p_name)
    );
  end if;

  insert into public.student_packages (
    tenant_id, student_id, class_group_id, template_id, contract_id,
    name, lesson_count, price, starts_on, expires_on, notes, created_by
  )
  values (
    v_tenant_id, p_student_id, p_class_group_id, p_template_id, v_contract.id,
    trim(p_name), p_lesson_count, p_price - coalesce(p_discount_amount, 0), p_starts_on, p_expires_on,
    nullif(trim(p_notes), ''), (select auth.uid())
  )
  returning id into v_package_id;

  return v_package_id;
end;
$$;

revoke execute on function public.sell_package(uuid, text, integer, numeric, date, date, uuid, uuid, boolean, numeric, integer, date, uuid, text) from public, anon;
grant execute on function public.sell_package(uuid, text, integer, numeric, date, date, uuid, uuid, boolean, numeric, integer, date, uuid, text) to authenticated;

-- =============================================================================
-- 7) Ders başı ücretlendirme
-- =============================================================================
-- Faturalanabilir dersler: dönemdeki, ders ücreti tanımlı (class_groups.lesson_fee)
-- gruplarda; öğrenci geldiyse, haber vermeden gelmediyse (no_show_consumes) ya
-- da geç iptal ettiyse (late_cancel_consumes); paketten düşülmemiş ve daha önce
-- faturalanmamış dersler.
create or replace function private.billable_lessons(
  p_tenant_id  uuid,
  p_from       date,
  p_to         date,
  p_student_id uuid default null
)
returns table (session_id uuid, student_id uuid, amount numeric, starts_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with cfg as (
    select t.timezone,
           coalesce((private.module_setting(t.id, 'lesson_packages', 'no_show_consumes'))::boolean, true) as no_show,
           coalesce((private.module_setting(t.id, 'lesson_packages', 'late_cancel_consumes'))::boolean, true) as late
    from public.tenants t where t.id = p_tenant_id
  ),
  candidates as (
    -- Yapılan dersler (yoklamaya göre)
    select s.id as session_id, a.student_id, cg.lesson_fee as amount, s.starts_at
    from public.sessions s
    join public.class_groups cg on cg.id = s.class_group_id
    join public.attendance a on a.session_id = s.id
    cross join cfg
    where s.tenant_id = p_tenant_id
      and s.status <> 'cancelled'
      and s.attendance_taken_at is not null
      and cg.lesson_fee is not null
      and (a.status in ('present', 'late') or (a.status = 'absent' and cfg.no_show))
      and (s.starts_at at time zone cfg.timezone)::date between p_from and p_to
    union all
    -- Öğrencinin geç iptal ettiği dersler
    select s.id, e.student_id, cg.lesson_fee, s.starts_at
    from public.sessions s
    join public.class_groups cg on cg.id = s.class_group_id
    join public.enrollments e on e.class_group_id = s.class_group_id
    cross join cfg
    where s.tenant_id = p_tenant_id
      and s.status = 'cancelled'
      and s.is_late_cancel
      and s.cancelled_by_party = 'student'
      and cfg.late
      and cg.lesson_fee is not null
      and e.enrolled_at <= (s.starts_at at time zone cfg.timezone)::date
      and (e.left_at is null or e.left_at >= (s.starts_at at time zone cfg.timezone)::date)
      and (s.starts_at at time zone cfg.timezone)::date between p_from and p_to
  )
  select c.session_id, c.student_id, c.amount, c.starts_at
  from candidates c
  where (p_student_id is null or c.student_id = p_student_id)
    and not exists (
      select 1 from public.package_usages u
      where u.session_id = c.session_id and u.student_id = c.student_id
    )
    and not exists (
      select 1 from public.lesson_charges lc
      where lc.session_id = c.session_id and lc.student_id = c.student_id
    );
$$;

revoke execute on function private.billable_lessons(uuid, date, date, uuid) from public, anon, authenticated;

-- Önizleme: öğrenci başına ders sayısı ve tutar.
create or replace function public.preview_lesson_billing(
  p_tenant_id uuid,
  p_from      date,
  p_to        date
)
returns table (student_id uuid, student_name text, lesson_count bigint, amount numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.has_permission(p_tenant_id, 'lesson_packages.billing.manage')) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;
  if p_to < p_from or p_to > p_from + 400 then
    raise exception 'Geçersiz tarih aralığı.' using errcode = '22023';
  end if;

  return query
    select b.student_id, st.full_name, count(*), sum(b.amount)
    from private.billable_lessons(p_tenant_id, p_from, p_to) b
    join public.students st on st.id = b.student_id
    group by b.student_id, st.full_name
    order by st.full_name;
end;
$$;

-- Dönemin derslerini öğrenci başına bir sözleşmeye dönüştürür.
create or replace function public.bill_lessons(
  p_tenant_id  uuid,
  p_from       date,
  p_to         date,
  p_due_date   date,
  p_student_ids uuid[] default null
)
returns table (student_id uuid, student_name text, lesson_count integer, amount numeric, contract_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row       record;
  v_contract  uuid;
  v_guardian  uuid;
begin
  if not (select private.has_permission(p_tenant_id, 'lesson_packages.billing.manage'))
     or not (select private.has_permission(p_tenant_id, 'finance.contract.manage')) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;
  if not private.has_feature(p_tenant_id, 'lesson_packages.pay_per_lesson') then
    raise exception 'Ders başı ücretlendirme bu kurumda kapalı.' using errcode = 'P0001';
  end if;
  if p_to < p_from or p_to > p_from + 400 then
    raise exception 'Geçersiz tarih aralığı.' using errcode = '22023';
  end if;

  for v_row in
    select b.student_id, st.full_name, count(*)::integer as cnt, sum(b.amount) as total,
           array_agg(b.session_id) as sessions, array_agg(b.amount) as amounts
    from private.billable_lessons(p_tenant_id, p_from, p_to) b
    join public.students st on st.id = b.student_id
    where p_student_ids is null or b.student_id = any (p_student_ids)
    group by b.student_id, st.full_name
  loop
    select sg.guardian_id into v_guardian
    from public.student_guardians sg
    where sg.student_id = v_row.student_id
    order by sg.is_financially_responsible desc, sg.is_primary desc
    limit 1;

    insert into public.fee_contracts (
      tenant_id, student_id, guardian_id, title,
      gross_amount, discount_amount, net_amount, installment_count, created_by
    )
    values (
      p_tenant_id, v_row.student_id, v_guardian,
      'Ders ücreti ' || to_char(p_from, 'DD.MM.YYYY') || '–' || to_char(p_to, 'DD.MM.YYYY')
        || ' (' || v_row.cnt || ' ders)',
      v_row.total, 0, v_row.total, 1, (select auth.uid())
    )
    returning id into v_contract;

    insert into public.installments (tenant_id, contract_id, sequence, due_date, amount)
    values (p_tenant_id, v_contract, 1, p_due_date, v_row.total);

    insert into public.lesson_charges (tenant_id, session_id, student_id, contract_id, amount)
    select p_tenant_id, s, v_row.student_id, v_contract, a
    from unnest(v_row.sessions, v_row.amounts) as x(s, a);

    student_id   := v_row.student_id;
    student_name := v_row.full_name;
    lesson_count := v_row.cnt;
    amount       := v_row.total;
    contract_id  := v_contract;
    return next;
  end loop;

  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, entity_id, changes)
  values (p_tenant_id, (select auth.uid()), 'lessons.billed', 'tenant', p_tenant_id,
          jsonb_build_object('from', p_from, 'to', p_to));
end;
$$;

revoke execute on function public.preview_lesson_billing(uuid, date, date) from public, anon;
revoke execute on function public.bill_lessons(uuid, date, date, date, uuid[]) from public, anon;
grant execute on function public.preview_lesson_billing(uuid, date, date) to authenticated;
grant execute on function public.bill_lessons(uuid, date, date, date, uuid[]) to authenticated;

-- Müzik okulu şablonuna paket modülü.
update public.tenant_types
set default_modules = array_append(default_modules, 'lesson_packages'),
    default_settings = default_settings || '{"lesson_packages": {"no_show_consumes": true, "late_cancel_consumes": true, "low_balance_threshold": 1, "default_validity_days": 60}}'::jsonb
where code in ('music_school', 'private_tutor')
  and not ('lesson_packages' = any (default_modules));
