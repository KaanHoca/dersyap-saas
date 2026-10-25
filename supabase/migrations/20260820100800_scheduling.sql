-- =============================================================================
-- DersYap — Takvim, ders oturumları ve yoklama
-- =============================================================================
-- Tekrarlayan dersler "kural" olarak saklanıp her görüntülemede hesaplanmıyor;
-- gerçek satırlar olarak üretiliyor. Sebebi: tek bir ders iptal edilebilir,
-- ertelenebilir, öğretmeni değişebilir, telafisi açılabilir ve kendi yoklaması
-- olur. Sanal olarak hesaplanan bir takvimde bunların hiçbiri tutulamaz.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tatil günleri
-- -----------------------------------------------------------------------------
-- tenant_id null olanlar tüm kurumlar için geçerli resmi tatillerdir.
create table public.holidays (
  id            uuid primary key default public.uuid_generate_v7(),
  tenant_id     uuid references public.tenants(id) on delete cascade,
  name          text not null,
  holiday_date  date not null,
  -- Her yıl aynı takvim gününe denk gelen tatiller (29 Ekim gibi). Dini
  -- bayramlar hicri takvime bağlı olduğundan bu bayrağı taşımaz, yıl yıl girilir.
  is_recurring  boolean not null default false,
  -- Bazı tatillerde kurum çalışır ama ders yapmaz; bu ayrım ders üretimini
  -- etkiler, personel puantajını etkilemez.
  blocks_sessions boolean not null default true,
  created_at    timestamptz not null default now()
);

create index holidays_lookup_idx on public.holidays (tenant_id, holiday_date);
create index holidays_recurring_idx on public.holidays (is_recurring)
  where is_recurring;

-- Sabit tarihli resmi tatiller. Dini bayramlar hicri takvime bağlı olduğu için
-- burada yok; kurumlar kendi takvimlerine ekler veya yıllık güncelleme ile gelir.
insert into public.holidays (tenant_id, name, holiday_date, is_recurring) values
  (null, 'Yılbaşı',                                  date '2026-01-01', true),
  (null, 'Ulusal Egemenlik ve Çocuk Bayramı',        date '2026-04-23', true),
  (null, 'Emek ve Dayanışma Günü',                   date '2026-05-01', true),
  (null, 'Atatürk''ü Anma, Gençlik ve Spor Bayramı', date '2026-05-19', true),
  (null, 'Demokrasi ve Millî Birlik Günü',           date '2026-07-15', true),
  (null, 'Zafer Bayramı',                            date '2026-08-30', true),
  (null, 'Cumhuriyet Bayramı',                       date '2026-10-29', true);

-- -----------------------------------------------------------------------------
-- Tekrar kuralları
-- -----------------------------------------------------------------------------
create table public.session_series (
  id             uuid primary key default public.uuid_generate_v7(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  class_group_id uuid not null references public.class_groups(id) on delete cascade,

  teacher_id     uuid references public.staff(id) on delete set null,
  classroom_id   uuid references public.classrooms(id) on delete set null,

  -- ISO gün numarası: 1 = Pazartesi ... 7 = Pazar.
  day_of_week    smallint not null,
  start_time     time not null,
  end_time       time not null,

  valid_from     date not null,
  valid_until    date,
  is_active      boolean not null default true,

  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),

  constraint session_series_day_valid check (day_of_week between 1 and 7),
  constraint session_series_time_ordered check (end_time > start_time),
  constraint session_series_dates_ordered check (valid_until is null or valid_until >= valid_from)
);

create index session_series_class_group_idx on public.session_series (class_group_id)
  where is_active;
create index session_series_tenant_idx on public.session_series (tenant_id);
create index session_series_teacher_idx on public.session_series (teacher_id);
create index session_series_classroom_idx on public.session_series (classroom_id);

comment on table public.session_series is
  'Haftalık ders tekrar kuralı. Gerçek dersler bu kurala göre üretilip sessions tablosuna yazılır.';

-- -----------------------------------------------------------------------------
-- Ders oturumları
-- -----------------------------------------------------------------------------
create table public.sessions (
  id             uuid primary key default public.uuid_generate_v7(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  class_group_id uuid not null references public.class_groups(id) on delete cascade,
  branch_id      uuid references public.branches(id) on delete set null,
  -- Hangi tekrar kuralından üretildiği; elle eklenen derslerde null.
  series_id      uuid references public.session_series(id) on delete set null,

  teacher_id     uuid references public.staff(id) on delete set null,
  classroom_id   uuid references public.classrooms(id) on delete set null,

  starts_at      timestamptz not null,
  ends_at        timestamptz not null,

  status         text not null default 'scheduled',
  topic          text,
  notes          text,

  -- Telafi dersi ise hangi dersin telafisi olduğu.
  is_makeup           boolean not null default false,
  makeup_of_session_id uuid references public.sessions(id) on delete set null,

  cancelled_at     timestamptz,
  cancelled_by     uuid references auth.users(id) on delete set null,
  cancel_reason    text,

  -- Yoklamanın alınıp alınmadığı. Ders bitti ama yoklama girilmedi uyarısı
  -- bu alandan üretilir.
  attendance_taken_at timestamptz,

  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid references auth.users(id) on delete set null,

  constraint sessions_time_ordered check (ends_at > starts_at),
  constraint sessions_status_valid check (
    status in ('scheduled', 'completed', 'cancelled', 'postponed')
  ),
  constraint sessions_cancel_consistent check (
    (status = 'cancelled') = (cancelled_at is not null)
  ),
  -- Aynı tekrar kuralından aynı başlangıç saatine iki ders üretilemez; ders
  -- üretimi tekrar çalıştırıldığında kopya oluşmasını engeller.
  constraint sessions_series_slot_unique unique (series_id, starts_at)
);

create index sessions_tenant_time_idx on public.sessions (tenant_id, starts_at);
create index sessions_class_group_idx on public.sessions (class_group_id, starts_at);
create index sessions_teacher_time_idx on public.sessions (teacher_id, starts_at)
  where status <> 'cancelled';
create index sessions_classroom_time_idx on public.sessions (classroom_id, starts_at)
  where status <> 'cancelled';
create index sessions_series_idx on public.sessions (series_id);
create index sessions_branch_idx on public.sessions (branch_id);
create index sessions_makeup_idx on public.sessions (makeup_of_session_id);
-- Yoklaması alınmamış geçmiş dersleri bulmak için.
create index sessions_pending_attendance_idx on public.sessions (tenant_id, ends_at)
  where status = 'scheduled' and attendance_taken_at is null;

-- -----------------------------------------------------------------------------
-- Çakışma engelleri
-- -----------------------------------------------------------------------------
-- Bunlar uygulama katmanında da kontrol edilecek, ama nihai güvence burada.
-- İki kullanıcı aynı anda aynı dersliğe ders koyduğunda uygulama kontrolü
-- yarış koşuluna girer; veritabanı kısıtı girmez.
alter table public.sessions
  add constraint sessions_classroom_no_overlap
  exclude using gist (
    classroom_id with =,
    tstzrange(starts_at, ends_at) with &&
  )
  where (status <> 'cancelled' and classroom_id is not null);

alter table public.sessions
  add constraint sessions_teacher_no_overlap
  exclude using gist (
    teacher_id with =,
    tstzrange(starts_at, ends_at) with &&
  )
  where (status <> 'cancelled' and teacher_id is not null);

comment on constraint sessions_classroom_no_overlap on public.sessions is
  'Bir derslikte aynı anda iki ders olamaz.';
comment on constraint sessions_teacher_no_overlap on public.sessions is
  'Bir öğretmen aynı anda iki derste olamaz.';

-- -----------------------------------------------------------------------------
-- Yoklama
-- -----------------------------------------------------------------------------
create table public.attendance (
  id           uuid primary key default public.uuid_generate_v7(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  session_id   uuid not null references public.sessions(id) on delete cascade,
  student_id   uuid not null references public.students(id) on delete cascade,

  status       text not null default 'present',
  arrived_at   timestamptz,
  minutes_late integer,
  note         text,

  recorded_by  uuid references auth.users(id) on delete set null,
  recorded_at  timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint attendance_unique unique (session_id, student_id),
  constraint attendance_status_valid check (
    status in ('present', 'absent', 'late', 'excused')
  ),
  constraint attendance_late_consistent check (
    minutes_late is null or minutes_late >= 0
  )
);

create index attendance_session_idx on public.attendance (session_id);
create index attendance_student_idx on public.attendance (student_id, recorded_at desc);
create index attendance_tenant_idx on public.attendance (tenant_id);
-- Devamsızlık raporları için: bir öğrencinin gelmediği dersler.
create index attendance_absent_idx on public.attendance (tenant_id, student_id)
  where status in ('absent', 'excused');

comment on table public.attendance is
  'Ders bazlı öğrenci yoklaması. Devamsızlık raporları ve veli bildirimleri buradan üretilir.';

-- -----------------------------------------------------------------------------
-- updated_at tetikleyicileri
-- -----------------------------------------------------------------------------
create trigger session_series_set_updated_at before update on public.session_series
  for each row execute function private.set_updated_at();
create trigger sessions_set_updated_at before update on public.sessions
  for each row execute function private.set_updated_at();
create trigger attendance_set_updated_at before update on public.attendance
  for each row execute function private.set_updated_at();
