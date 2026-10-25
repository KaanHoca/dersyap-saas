-- =============================================================================
-- Deneme Sınavı Analizi (mock_exams)
-- =============================================================================
-- Net = doğru - yanlış/ceza (uygulama hesaplar). Sıralama sonuç listesinden
-- net'e göre türetilir. Ders bazlı kırılım opsiyonel subject_nets jsonb'da.
create table public.mock_exams (
  id              uuid primary key default public.uuid_generate_v7(),
  tenant_id       uuid not null references public.tenants(id) on delete cascade,
  branch_id       uuid references public.branches(id) on delete set null,
  name            text not null,
  exam_date       date not null default current_date,
  exam_type       text not null default 'tyt',
  wrong_penalty   numeric(4,2) not null default 4,
  total_questions integer,
  description     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references auth.users(id) on delete set null,
  deleted_at      timestamptz,
  constraint mock_exams_type_valid check (exam_type in ('tyt','ayt','lgs','ydt','practice','other')),
  constraint mock_exams_penalty_positive check (wrong_penalty > 0)
);
create index mock_exams_tenant_date_idx on public.mock_exams (tenant_id, exam_date desc) where deleted_at is null;
comment on table public.mock_exams is 'Deneme sınavı tanımı. Sonuçlar mock_exam_results''ta.';

create table public.mock_exam_results (
  id           uuid primary key default public.uuid_generate_v7(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  mock_exam_id uuid not null references public.mock_exams(id) on delete cascade,
  student_id   uuid not null references public.students(id) on delete cascade,
  correct      integer not null default 0,
  wrong        integer not null default 0,
  blank        integer not null default 0,
  net          numeric(7,2) not null default 0,
  score        numeric(7,2),
  subject_nets jsonb,
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint mock_exam_results_counts_positive check (correct >= 0 and wrong >= 0 and blank >= 0),
  constraint mock_exam_results_unique unique (mock_exam_id, student_id)
);
create index mock_exam_results_exam_idx on public.mock_exam_results (mock_exam_id, net desc);
create index mock_exam_results_student_idx on public.mock_exam_results (student_id, created_at desc);

create trigger mock_exams_set_updated_at before update on public.mock_exams
  for each row execute function private.set_updated_at();
create trigger mock_exam_results_set_updated_at before update on public.mock_exam_results
  for each row execute function private.set_updated_at();

alter table public.mock_exams enable row level security;
alter table public.mock_exam_results enable row level security;

create policy mock_exams_select on public.mock_exams
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'mock_exams.result.read')));
create policy mock_exams_write on public.mock_exams
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'mock_exams.exam.manage')))
  with check ((select private.has_permission(tenant_id, 'mock_exams.exam.manage')));

create policy mock_exam_results_select on public.mock_exam_results
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'mock_exams.result.read')));
create policy mock_exam_results_select_portal on public.mock_exam_results
  for select to authenticated
  using (student_id in (select private.portal_student_ids()));
create policy mock_exam_results_write on public.mock_exam_results
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'mock_exams.result.manage')))
  with check ((select private.has_permission(tenant_id, 'mock_exams.result.manage')));

grant select, insert, update, delete on public.mock_exams to authenticated;
grant select, insert, update, delete on public.mock_exam_results to authenticated;
