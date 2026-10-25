-- =============================================================================
-- DersYap — Ölçme ve değerlendirme: sınavlar ve sonuçlar
-- =============================================================================
-- exams: deneme/gerçek sınav tanımı (TYT, AYT, LGS, kurum denemesi...).
-- exam_results: öğrencinin sınavdaki sonucu (doğru/yanlış/boş/net/puan).
--
-- Net hesabı ülkeye/sınava göre değişir: TYT/AYT yanlış/4, LGS yanlış/3.
-- Bu yüzden wrong_penalty sınav bazında saklanır; net uygulama tarafında
-- correct - wrong/penalty ile hesaplanıp yazılır (sabit üretilmiş kolon
-- yapılamaz çünkü ceza sınava göre değişir).
-- =============================================================================

create table public.exams (
  id             uuid primary key default public.uuid_generate_v7(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  branch_id      uuid references public.branches(id) on delete set null,
  name           text not null,
  exam_type      text not null default 'practice',
  exam_date      date not null default current_date,
  total_questions integer,
  -- Yanlış cezası paydası (TYT/AYT=4, LGS=3). Net = doğru - yanlış/ceza.
  wrong_penalty  numeric(4,2) not null default 4,
  description    text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid references auth.users(id) on delete set null,
  deleted_at     timestamptz,
  constraint exams_type_valid check (exam_type in ('tyt', 'ayt', 'lgs', 'practice', 'quiz', 'other')),
  constraint exams_penalty_positive check (wrong_penalty > 0),
  constraint exams_questions_positive check (total_questions is null or total_questions > 0)
);
create index exams_tenant_date_idx on public.exams (tenant_id, exam_date desc) where deleted_at is null;
create index exams_branch_idx on public.exams (branch_id);
comment on table public.exams is 'Deneme/gerçek sınav tanımı. Sonuçlar exam_results''ta tutulur.';

create table public.exam_results (
  id           uuid primary key default public.uuid_generate_v7(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  exam_id      uuid not null references public.exams(id) on delete cascade,
  student_id   uuid not null references public.students(id) on delete cascade,
  correct      integer not null default 0,
  wrong        integer not null default 0,
  blank        integer not null default 0,
  net          numeric(7,2) not null default 0,
  -- Yerleştirme/başarı puanı (varsa).
  score        numeric(7,2),
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint exam_results_counts_positive check (correct >= 0 and wrong >= 0 and blank >= 0),
  constraint exam_results_unique unique (exam_id, student_id)
);
create index exam_results_exam_idx on public.exam_results (exam_id);
create index exam_results_student_idx on public.exam_results (student_id, created_at desc);
create index exam_results_tenant_idx on public.exam_results (tenant_id);
comment on table public.exam_results is 'Öğrencinin sınav sonucu. net = doğru - yanlış/ceza (uygulama hesaplar).';

create trigger exams_set_updated_at before update on public.exams
  for each row execute function private.set_updated_at();
create trigger exam_results_set_updated_at before update on public.exam_results
  for each row execute function private.set_updated_at();

-- RLS
alter table public.exams enable row level security;
alter table public.exam_results enable row level security;

create policy exams_select on public.exams
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'performance.result.read')));
create policy exams_write on public.exams
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'performance.exam.manage')))
  with check ((select private.has_permission(tenant_id, 'performance.exam.manage')));

create policy exam_results_select on public.exam_results
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'performance.result.read')));
-- Öğrenci/veli portalı kendi sonucunu görebilir
create policy exam_results_select_portal on public.exam_results
  for select to authenticated
  using (student_id in (select private.portal_student_ids()));
create policy exam_results_write on public.exam_results
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'performance.result.manage')))
  with check ((select private.has_permission(tenant_id, 'performance.result.manage')));

grant select, insert, update, delete on public.exams to authenticated;
grant select, insert, update, delete on public.exam_results to authenticated;
