-- =============================================================================
-- DersYap — Müziğe özgü modüller
-- =============================================================================
--   music_progress   : seviye takibi, repertuvar, müzik sınavları (kur geçiş,
--                      ABRSM/Trinity, konservatuvar hazırlık).
--   events           : konser, resital, atölye; sahneye çıkan öğrenciler ve
--                      çaldıkları eserler.
--   instrument_rental: enstrüman envanteri, kiralama, depozito, iade.
--
-- Hepsi eklenti; dans, tiyatro, spor gibi sektörler de kullanabilir.
-- =============================================================================

-- =============================================================================
-- 1) Modüller, izinler, özellikler
-- =============================================================================
insert into public.modules (code, name, description, category, is_core, depends_on, icon, base_route, sort_order) values
  ('music_progress', 'Gelişim Takibi',
   'Seviye/kur geçmişi, repertuvar ve müzik sınavları (kur geçiş, ABRSM, Trinity, konservatuvar).',
   'academic', false, '{"academics"}', 'music', '/gelisim', 180),
  ('events', 'Etkinlik ve Konserler',
   'Konser, resital ve atölyeler; sahneye çıkan öğrenciler ve program sırası.',
   'engagement', false, '{"students"}', 'party-popper', '/etkinlikler', 190),
  ('instrument_rental', 'Enstrüman Kiralama',
   'Enstrüman envanteri, öğrenciye kiralama, depozito ve iade takibi.',
   'operations', false, '{"students"}', 'guitar', '/enstrumanlar', 200)
on conflict (code) do nothing;

update public.modules set is_addon = true, monthly_price = 99 where code = 'music_progress';
update public.modules set is_addon = true, monthly_price = 79 where code = 'events';
update public.modules set is_addon = true, monthly_price = 49 where code = 'instrument_rental';

insert into public.plan_modules (plan_code, module_code)
select 'kurumsal', code from public.modules
where code in ('music_progress', 'events', 'instrument_rental')
on conflict do nothing;

insert into public.permissions (code, module_code, name, description, sort_order) values
  ('music_progress.record.read',   'music_progress', 'Gelişim kayıtlarını görüntüle', null, 10),
  ('music_progress.record.manage', 'music_progress', 'Seviye, repertuvar ve sınav kaydı', null, 20),
  ('music_progress.catalog.manage','music_progress', 'Seviye ve eser kataloğunu yönet', null, 30),
  ('events.event.read',            'events', 'Etkinlikleri görüntüle', null, 10),
  ('events.event.manage',          'events', 'Etkinlik oluştur/düzenle', 'Etkinlik, katılımcı ve program sırası.', 20),
  ('instrument_rental.instrument.read',       'instrument_rental', 'Enstrümanları görüntüle', null, 10),
  ('instrument_rental.instrument.manage',     'instrument_rental', 'Enstrüman envanteri ve kiralama', null, 20)
on conflict (code) do nothing;

insert into public.role_permissions (role_id, permission_code)
select r.id, p.code
from public.roles r
cross join public.permissions p
where p.module_code in ('music_progress', 'events', 'instrument_rental')
  and (
    r.code in ('admin', 'manager')
    or (r.code = 'teacher' and p.code in (
      'music_progress.record.read', 'music_progress.record.manage',
      'events.event.read', 'events.event.manage', 'instrument_rental.instrument.read'))
    or (r.code = 'assistant' and p.code in (
      'music_progress.record.read', 'events.event.read', 'events.event.manage',
      'instrument_rental.instrument.read', 'instrument_rental.instrument.manage'))
    or (r.code = 'accountant' and p.code in ('instrument_rental.instrument.read'))
  )
on conflict do nothing;

insert into public.module_features
  (module_code, key, name, description, default_enabled, depends_on, requires_modules, sort_order)
values
  ('music_progress', 'levels', 'Seviye takibi',
   'Kurumun seviye tanımları ve öğrencinin enstrüman bazında seviye geçmişi.', true, '{}', '{}', 10),
  ('music_progress', 'repertoire', 'Repertuvar',
   'Eser kataloğu ve öğrencinin çalıştığı / bitirdiği / sahnede çaldığı eserler.', true, '{}', '{}', 20),
  ('music_progress', 'exams', 'Müzik sınavları',
   'Bölüm puanlı sınavlar; geçen öğrencinin seviyesi otomatik yükselir.', true, '{music_progress.levels}', '{}', 30),
  ('events', 'performers', 'Sahne programı',
   'Etkinlikte çalacak öğrenciler, eserler ve sıra.', true, '{}', '{}', 10),
  ('instrument_rental', 'deposit', 'Depozito',
   'Kiralamada depozito tutarı ve iadesi.', true, '{}', '{}', 10),
  ('instrument_rental', 'billing', 'Kira sözleşmesi',
   'Kiralamada aylık kira bedeli için ücret sözleşmesi ve taksit planı.', true, '{}', '{finance}', 20)
on conflict (module_code, key) do nothing;

update public.tenant_types
set default_modules = default_modules || array(
      select m from unnest(array['music_progress', 'events', 'instrument_rental']) m
      where not (m = any (default_modules))
    )
where code = 'music_school';

-- =============================================================================
-- 2) Gelişim takibi
-- =============================================================================
create table public.music_levels (
  id          uuid primary key default public.uuid_generate_v7(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  -- Seviye ölçeği: "Kurum içi", "ABRSM", "Trinity" ...
  scale_name  text not null default 'Kurum içi',
  -- Null: tüm enstrümanlar için geçerli.
  subject_id  uuid references public.subjects(id) on delete cascade,
  name        text not null,
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),

  constraint music_levels_id_tenant_key unique (id, tenant_id),
  constraint music_levels_subject_same_tenant_fk
    foreign key (subject_id, tenant_id) references public.subjects (id, tenant_id)
);
create index music_levels_tenant_idx on public.music_levels (tenant_id, scale_name, sort_order) where is_active;
create index music_levels_subject_idx on public.music_levels (subject_id);

create table public.student_levels (
  id          uuid primary key default public.uuid_generate_v7(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  student_id  uuid not null references public.students(id) on delete cascade,
  subject_id  uuid references public.subjects(id) on delete set null,
  level_id    uuid not null references public.music_levels(id) on delete restrict,
  achieved_on date not null default current_date,
  assessed_by uuid references public.staff(id) on delete set null,
  -- Seviye bir sınavdan geldiyse.
  exam_candidate_id uuid,
  note        text,
  created_at  timestamptz not null default now(),
  created_by  uuid references auth.users(id) on delete set null,

  constraint student_levels_student_same_tenant_fk
    foreign key (student_id, tenant_id) references public.students (id, tenant_id),
  constraint student_levels_subject_same_tenant_fk
    foreign key (subject_id, tenant_id) references public.subjects (id, tenant_id),
  constraint student_levels_level_same_tenant_fk
    foreign key (level_id, tenant_id) references public.music_levels (id, tenant_id),
  constraint student_levels_assessor_same_tenant_fk
    foreign key (assessed_by, tenant_id) references public.staff (id, tenant_id)
);
create index student_levels_student_idx on public.student_levels (student_id, achieved_on desc);
create index student_levels_tenant_idx on public.student_levels (tenant_id);
create index student_levels_level_idx on public.student_levels (level_id);
create index student_levels_subject_idx on public.student_levels (subject_id);
create index student_levels_assessor_idx on public.student_levels (assessed_by);

create table public.repertoire_pieces (
  id          uuid primary key default public.uuid_generate_v7(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  title       text not null,
  composer    text,
  subject_id  uuid references public.subjects(id) on delete set null,
  level_id    uuid references public.music_levels(id) on delete set null,
  notes       text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint repertoire_pieces_id_tenant_key unique (id, tenant_id),
  constraint repertoire_pieces_subject_same_tenant_fk
    foreign key (subject_id, tenant_id) references public.subjects (id, tenant_id),
  constraint repertoire_pieces_level_same_tenant_fk
    foreign key (level_id, tenant_id) references public.music_levels (id, tenant_id)
);
create index repertoire_pieces_tenant_idx on public.repertoire_pieces (tenant_id) where is_active;
create index repertoire_pieces_subject_idx on public.repertoire_pieces (subject_id);
create index repertoire_pieces_level_idx on public.repertoire_pieces (level_id);
create index repertoire_pieces_title_search_idx on public.repertoire_pieces
  using gin (public.normalize_search_text(title) extensions.gin_trgm_ops);

create table public.student_repertoire (
  id           uuid primary key default public.uuid_generate_v7(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  student_id   uuid not null references public.students(id) on delete cascade,
  piece_id     uuid not null references public.repertoire_pieces(id) on delete cascade,
  -- assigned: verildi · learning: çalışılıyor · completed: tamamlandı · performed: sahnede çalındı
  status       text not null default 'assigned',
  started_on   date not null default current_date,
  completed_on date,
  teacher_id   uuid references public.staff(id) on delete set null,
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint student_repertoire_status_valid check (status in ('assigned', 'learning', 'completed', 'performed')),
  constraint student_repertoire_unique unique (student_id, piece_id),
  constraint student_repertoire_student_same_tenant_fk
    foreign key (student_id, tenant_id) references public.students (id, tenant_id),
  constraint student_repertoire_piece_same_tenant_fk
    foreign key (piece_id, tenant_id) references public.repertoire_pieces (id, tenant_id),
  constraint student_repertoire_teacher_same_tenant_fk
    foreign key (teacher_id, tenant_id) references public.staff (id, tenant_id)
);
create index student_repertoire_piece_idx on public.student_repertoire (piece_id);
create index student_repertoire_tenant_idx on public.student_repertoire (tenant_id, status);
create index student_repertoire_teacher_idx on public.student_repertoire (teacher_id);

create table public.music_exams (
  id          uuid primary key default public.uuid_generate_v7(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  name        text not null,
  -- internal: kurum içi kur geçiş · abrsm · trinity · conservatory: konservatuvar
  -- yetenek sınavı · other
  exam_board  text not null default 'internal',
  subject_id  uuid references public.subjects(id) on delete set null,
  -- Geçen öğrencinin ulaşacağı seviye.
  level_id    uuid references public.music_levels(id) on delete set null,
  exam_date   date not null default current_date,
  location    text,
  -- Değerlendirme bölümleri: ["Gam", "Eser", "Deşifre", "Kulak"]
  sections    jsonb not null default '[]'::jsonb,
  max_score   numeric(6,2) not null default 100,
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,

  constraint music_exams_board_valid check (exam_board in ('internal', 'abrsm', 'trinity', 'conservatory', 'other')),
  constraint music_exams_sections_array check (jsonb_typeof(sections) = 'array'),
  constraint music_exams_max_positive check (max_score > 0),
  constraint music_exams_id_tenant_key unique (id, tenant_id),
  constraint music_exams_subject_same_tenant_fk
    foreign key (subject_id, tenant_id) references public.subjects (id, tenant_id),
  constraint music_exams_level_same_tenant_fk
    foreign key (level_id, tenant_id) references public.music_levels (id, tenant_id)
);
create index music_exams_tenant_idx on public.music_exams (tenant_id, exam_date desc) where deleted_at is null;
create index music_exams_subject_idx on public.music_exams (subject_id);
create index music_exams_level_idx on public.music_exams (level_id);

create table public.music_exam_candidates (
  id             uuid primary key default public.uuid_generate_v7(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  exam_id        uuid not null references public.music_exams(id) on delete cascade,
  student_id     uuid not null references public.students(id) on delete cascade,
  -- {"Gam": 18, "Eser": 25}
  section_scores jsonb not null default '{}'::jsonb,
  total_score    numeric(6,2),
  -- pending · distinction (pekiyi/üstün) · merit (iyi) · pass (geçti) · fail · absent
  result         text not null default 'pending',
  note           text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  constraint music_exam_candidates_result_valid check (
    result in ('pending', 'distinction', 'merit', 'pass', 'fail', 'absent')
  ),
  constraint music_exam_candidates_scores_object check (jsonb_typeof(section_scores) = 'object'),
  constraint music_exam_candidates_unique unique (exam_id, student_id),
  constraint music_exam_candidates_id_tenant_key unique (id, tenant_id),
  constraint music_exam_candidates_exam_same_tenant_fk
    foreign key (exam_id, tenant_id) references public.music_exams (id, tenant_id),
  constraint music_exam_candidates_student_same_tenant_fk
    foreign key (student_id, tenant_id) references public.students (id, tenant_id)
);
create index music_exam_candidates_student_idx on public.music_exam_candidates (student_id);
create index music_exam_candidates_tenant_idx on public.music_exam_candidates (tenant_id);

alter table public.student_levels
  add constraint student_levels_exam_candidate_fk
    foreign key (exam_candidate_id) references public.music_exam_candidates(id) on delete set null,
  add constraint student_levels_exam_candidate_same_tenant_fk
    foreign key (exam_candidate_id, tenant_id) references public.music_exam_candidates (id, tenant_id);
create unique index student_levels_exam_candidate_unique on public.student_levels (exam_candidate_id)
  where exam_candidate_id is not null;

create trigger repertoire_pieces_set_updated_at before update on public.repertoire_pieces
  for each row execute function private.set_updated_at();
create trigger student_repertoire_set_updated_at before update on public.student_repertoire
  for each row execute function private.set_updated_at();
create trigger music_exams_set_updated_at before update on public.music_exams
  for each row execute function private.set_updated_at();
create trigger music_exam_candidates_set_updated_at before update on public.music_exam_candidates
  for each row execute function private.set_updated_at();

-- Sınav sonucu: toplam puan bölüm puanlarından; geçen öğrenciye sınavın
-- seviyesi (bir kez) yazılır, sonuç geri alınırsa o seviye kaydı silinir.
create or replace function private.on_exam_candidate_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exam public.music_exams;
begin
  select * into v_exam from public.music_exams e where e.id = new.exam_id;

  if new.result in ('distinction', 'merit', 'pass') and v_exam.level_id is not null then
    insert into public.student_levels (
      tenant_id, student_id, subject_id, level_id, achieved_on, exam_candidate_id, note, created_by
    )
    values (
      new.tenant_id, new.student_id, v_exam.subject_id, v_exam.level_id, v_exam.exam_date,
      new.id, v_exam.name, (select auth.uid())
    )
    on conflict (exam_candidate_id) where exam_candidate_id is not null
      do update set level_id = excluded.level_id, achieved_on = excluded.achieved_on;
  else
    delete from public.student_levels where exam_candidate_id = new.id;
  end if;
  return null;
end;
$$;

create or replace function private.compute_exam_total()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.section_scores <> '{}'::jsonb then
    select sum(v::numeric) into new.total_score
    from jsonb_each_text(new.section_scores) as x(k, v)
    where v ~ '^-?[0-9]+(\.[0-9]+)?$';
  end if;
  return new;
end;
$$;

create trigger music_exam_candidates_total
  before insert or update on public.music_exam_candidates
  for each row execute function private.compute_exam_total();

create trigger music_exam_candidates_level
  after insert or update of result on public.music_exam_candidates
  for each row execute function private.on_exam_candidate_change();

-- Öğrencinin enstrüman bazında güncel seviyesi.
create or replace function public.student_current_levels(p_tenant_id uuid, p_student_id uuid default null)
returns table (
  student_id uuid, subject_id uuid, subject_name text,
  level_id uuid, level_name text, scale_name text, achieved_on date
)
language sql
stable
security invoker
set search_path = ''
as $$
  select distinct on (sl.student_id, sl.subject_id)
         sl.student_id, sl.subject_id, sb.name, sl.level_id, ml.name, ml.scale_name, sl.achieved_on
  from public.student_levels sl
  join public.music_levels ml on ml.id = sl.level_id
  left join public.subjects sb on sb.id = sl.subject_id
  where sl.tenant_id = p_tenant_id
    and (p_student_id is null or sl.student_id = p_student_id)
  order by sl.student_id, sl.subject_id, sl.achieved_on desc, sl.created_at desc;
$$;

revoke execute on function public.student_current_levels(uuid, uuid) from public, anon;
grant execute on function public.student_current_levels(uuid, uuid) to authenticated;

-- =============================================================================
-- 3) Etkinlikler
-- =============================================================================
create table public.events (
  id           uuid primary key default public.uuid_generate_v7(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  branch_id    uuid references public.branches(id) on delete set null,
  title        text not null,
  event_type   text not null default 'concert',
  starts_at    timestamptz not null,
  ends_at      timestamptz,
  location     text,
  classroom_id uuid references public.classrooms(id) on delete set null,
  description  text,
  status       text not null default 'planned',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references auth.users(id) on delete set null,
  deleted_at   timestamptz,

  constraint events_type_valid check (event_type in ('concert', 'recital', 'workshop', 'exam_day', 'other')),
  constraint events_status_valid check (status in ('planned', 'completed', 'cancelled')),
  constraint events_time_ordered check (ends_at is null or ends_at > starts_at),
  constraint events_id_tenant_key unique (id, tenant_id),
  constraint events_branch_same_tenant_fk
    foreign key (branch_id, tenant_id) references public.branches (id, tenant_id),
  constraint events_classroom_same_tenant_fk
    foreign key (classroom_id, tenant_id) references public.classrooms (id, tenant_id)
);
create index events_tenant_idx on public.events (tenant_id, starts_at desc) where deleted_at is null;
create index events_branch_idx on public.events (branch_id);
create index events_classroom_idx on public.events (classroom_id);

create table public.event_performers (
  id           uuid primary key default public.uuid_generate_v7(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  event_id     uuid not null references public.events(id) on delete cascade,
  student_id   uuid not null references public.students(id) on delete cascade,
  -- Eser katalogdan (gelişim modülü açıksa) ya da serbest metin.
  piece_id     uuid references public.repertoire_pieces(id) on delete set null,
  piece_title  text,
  accompanist  text,
  sort_order   integer not null default 0,
  notes        text,
  created_at   timestamptz not null default now(),

  constraint event_performers_event_same_tenant_fk
    foreign key (event_id, tenant_id) references public.events (id, tenant_id),
  constraint event_performers_student_same_tenant_fk
    foreign key (student_id, tenant_id) references public.students (id, tenant_id),
  constraint event_performers_piece_same_tenant_fk
    foreign key (piece_id, tenant_id) references public.repertoire_pieces (id, tenant_id)
);
create index event_performers_event_idx on public.event_performers (event_id, sort_order);
create index event_performers_student_idx on public.event_performers (student_id);
create index event_performers_piece_idx on public.event_performers (piece_id);
create index event_performers_tenant_idx on public.event_performers (tenant_id);

create trigger events_set_updated_at before update on public.events
  for each row execute function private.set_updated_at();

-- Etkinlik tamamlanınca katalog eserleri öğrencinin repertuvarında "sahnede çalındı".
create or replace function private.on_event_completed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.student_repertoire (tenant_id, student_id, piece_id, status, started_on, completed_on)
  select p.tenant_id, p.student_id, p.piece_id, 'performed',
         (new.starts_at)::date, (new.starts_at)::date
  from public.event_performers p
  where p.event_id = new.id and p.piece_id is not null
  on conflict (student_id, piece_id)
    do update set status = 'performed',
                  completed_on = coalesce(public.student_repertoire.completed_on, excluded.completed_on);
  return null;
end;
$$;

create trigger events_completed_repertoire
  after update of status on public.events
  for each row
  when (new.status = 'completed' and old.status is distinct from 'completed')
  execute function private.on_event_completed();

-- =============================================================================
-- 4) Enstrüman kiralama
-- =============================================================================
create table public.instruments (
  id             uuid primary key default public.uuid_generate_v7(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  branch_id      uuid references public.branches(id) on delete set null,
  name           text not null,
  subject_id     uuid references public.subjects(id) on delete set null,
  brand          text,
  serial_no      text,
  -- good: iyi · fair: orta · repair: bakımda
  condition      text not null default 'good',
  monthly_fee    numeric(12,2),
  deposit_amount numeric(12,2),
  notes          text,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  constraint instruments_condition_valid check (condition in ('good', 'fair', 'repair')),
  constraint instruments_amounts_non_negative check (
    (monthly_fee is null or monthly_fee >= 0) and (deposit_amount is null or deposit_amount >= 0)
  ),
  constraint instruments_id_tenant_key unique (id, tenant_id),
  constraint instruments_branch_same_tenant_fk
    foreign key (branch_id, tenant_id) references public.branches (id, tenant_id),
  constraint instruments_subject_same_tenant_fk
    foreign key (subject_id, tenant_id) references public.subjects (id, tenant_id)
);
create index instruments_tenant_idx on public.instruments (tenant_id) where is_active;
create index instruments_branch_idx on public.instruments (branch_id);
create index instruments_subject_idx on public.instruments (subject_id);

create table public.instrument_rentals (
  id                uuid primary key default public.uuid_generate_v7(),
  tenant_id         uuid not null references public.tenants(id) on delete cascade,
  instrument_id     uuid not null references public.instruments(id) on delete cascade,
  student_id        uuid not null references public.students(id) on delete cascade,
  contract_id       uuid references public.fee_contracts(id) on delete set null,
  starts_on         date not null default current_date,
  due_on            date,
  returned_on       date,
  monthly_fee       numeric(12,2),
  deposit_amount    numeric(12,2),
  deposit_returned  boolean not null default false,
  status            text not null default 'active',
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  created_by        uuid references auth.users(id) on delete set null,

  constraint instrument_rentals_status_valid check (status in ('active', 'returned')),
  constraint instrument_rentals_return_consistent check ((status = 'returned') = (returned_on is not null)),
  constraint instrument_rentals_dates_ordered check (
    (due_on is null or due_on >= starts_on) and (returned_on is null or returned_on >= starts_on)
  ),
  constraint instrument_rentals_instrument_same_tenant_fk
    foreign key (instrument_id, tenant_id) references public.instruments (id, tenant_id),
  constraint instrument_rentals_student_same_tenant_fk
    foreign key (student_id, tenant_id) references public.students (id, tenant_id),
  constraint instrument_rentals_contract_same_tenant_fk
    foreign key (contract_id, tenant_id) references public.fee_contracts (id, tenant_id)
);
-- Bir enstrüman aynı anda tek öğrencide.
create unique index instrument_rentals_one_active on public.instrument_rentals (instrument_id)
  where status = 'active';
create index instrument_rentals_student_idx on public.instrument_rentals (student_id);
create index instrument_rentals_contract_idx on public.instrument_rentals (contract_id);
create index instrument_rentals_tenant_idx on public.instrument_rentals (tenant_id, status);

create trigger instruments_set_updated_at before update on public.instruments
  for each row execute function private.set_updated_at();
create trigger instrument_rentals_set_updated_at before update on public.instrument_rentals
  for each row execute function private.set_updated_at();

-- Kiralama + (istenirse) aylık kira sözleşmesi tek işlemde.
create or replace function public.rent_instrument(
  p_instrument_id  uuid,
  p_student_id     uuid,
  p_starts_on      date,
  p_months         integer default null,
  p_monthly_fee    numeric default null,
  p_deposit_amount numeric default null,
  p_create_contract boolean default false,
  p_notes          text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_instrument public.instruments;
  v_contract   public.fee_contracts;
  v_id         uuid;
  v_fee        numeric;
begin
  select * into v_instrument from public.instruments i where i.id = p_instrument_id and i.is_active;
  if v_instrument.id is null then
    raise exception 'Enstrüman bulunamadı.' using errcode = '22023';
  end if;
  if v_instrument.condition = 'repair' then
    raise exception 'Bakımdaki enstrüman kiralanamaz.' using errcode = '22023';
  end if;
  if p_months is not null and (p_months < 1 or p_months > 60) then
    raise exception 'Kira süresi 1–60 ay olmalı.' using errcode = '22023';
  end if;

  v_fee := coalesce(p_monthly_fee, v_instrument.monthly_fee);

  if p_create_contract and v_fee is not null and v_fee > 0 and p_months is not null then
    v_contract := public.create_fee_contract(
      p_student_id, v_fee * p_months, 0, p_months, p_starts_on, null, null,
      v_instrument.name || ' kirası (' || p_months || ' ay)'
    );
  end if;

  insert into public.instrument_rentals (
    tenant_id, instrument_id, student_id, contract_id, starts_on, due_on,
    monthly_fee, deposit_amount, notes, created_by
  )
  values (
    v_instrument.tenant_id, p_instrument_id, p_student_id, v_contract.id, p_starts_on,
    case when p_months is not null then (p_starts_on + make_interval(months => p_months))::date end,
    v_fee, coalesce(p_deposit_amount, v_instrument.deposit_amount), nullif(trim(p_notes), ''),
    (select auth.uid())
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function public.rent_instrument(uuid, uuid, date, integer, numeric, numeric, boolean, text) from public, anon;
grant execute on function public.rent_instrument(uuid, uuid, date, integer, numeric, numeric, boolean, text) to authenticated;

-- =============================================================================
-- 5) RLS
-- =============================================================================
alter table public.music_levels          enable row level security;
alter table public.student_levels        enable row level security;
alter table public.repertoire_pieces     enable row level security;
alter table public.student_repertoire    enable row level security;
alter table public.music_exams           enable row level security;
alter table public.music_exam_candidates enable row level security;
alter table public.events                enable row level security;
alter table public.event_performers      enable row level security;
alter table public.instruments           enable row level security;
alter table public.instrument_rentals    enable row level security;

do $$
declare
  v record;
begin
  for v in
    select * from (values
      -- tablo, modül, okuma izni, yazma izni
      ('music_levels',          'music_progress',    'music_progress.record.read', 'music_progress.catalog.manage'),
      ('repertoire_pieces',     'music_progress',    'music_progress.record.read', 'music_progress.catalog.manage'),
      ('student_levels',        'music_progress',    'music_progress.record.read', 'music_progress.record.manage'),
      ('student_repertoire',    'music_progress',    'music_progress.record.read', 'music_progress.record.manage'),
      ('music_exams',           'music_progress',    'music_progress.record.read', 'music_progress.record.manage'),
      ('music_exam_candidates', 'music_progress',    'music_progress.record.read', 'music_progress.record.manage'),
      ('events',                'events',            'events.event.read',          'events.event.manage'),
      ('event_performers',      'events',            'events.event.read',          'events.event.manage'),
      ('instruments',           'instrument_rental', 'instrument_rental.instrument.read',     'instrument_rental.instrument.manage'),
      ('instrument_rentals',    'instrument_rental', 'instrument_rental.instrument.read',     'instrument_rental.instrument.manage')
    ) as t(tbl, module, read_perm, write_perm)
  loop
    execute format($p$
      create policy %1$s_select on public.%1$I
        for select to authenticated
        using ((select private.has_permission(tenant_id, %3$L))
               and (select private.is_module_enabled(tenant_id, %2$L)))
    $p$, v.tbl, v.module, v.read_perm);

    execute format($p$
      create policy %1$s_write on public.%1$I
        for all to authenticated
        using ((select private.has_permission(tenant_id, %3$L))
               and (select private.is_module_enabled(tenant_id, %2$L)))
        with check ((select private.has_permission(tenant_id, %3$L))
                    and (select private.is_module_enabled(tenant_id, %2$L)))
    $p$, v.tbl, v.module, v.write_perm);

    execute format('grant select, insert, update, delete on public.%I to authenticated', v.tbl);
  end loop;
end;
$$;

-- Veli/öğrenci portalı kendi seviye, repertuvar ve sınav sonucunu görür.
create policy student_levels_select_portal on public.student_levels
  for select to authenticated using (student_id in (select private.portal_student_ids()));
create policy student_repertoire_select_portal on public.student_repertoire
  for select to authenticated using (student_id in (select private.portal_student_ids()));
create policy music_exam_candidates_select_portal on public.music_exam_candidates
  for select to authenticated using (student_id in (select private.portal_student_ids()));
create policy instrument_rentals_select_portal on public.instrument_rentals
  for select to authenticated using (student_id in (select private.portal_student_ids()));
