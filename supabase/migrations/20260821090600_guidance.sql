-- =============================================================================
-- Rehberlik (guidance)
-- =============================================================================
create table public.guidance_sessions (
  id           uuid primary key default public.uuid_generate_v7(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  branch_id    uuid references public.branches(id) on delete set null,
  student_id   uuid not null references public.students(id) on delete cascade,
  session_date date not null default current_date,
  session_type text not null default 'student',
  topic        text,
  notes        text,
  counselor_id uuid references public.staff(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references auth.users(id) on delete set null,
  deleted_at   timestamptz,
  constraint guidance_sessions_type_valid check (session_type in ('student','parent','survey','observation','other'))
);
create index guidance_sessions_tenant_date_idx on public.guidance_sessions (tenant_id, session_date desc) where deleted_at is null;
create index guidance_sessions_student_idx on public.guidance_sessions (student_id, session_date desc);

create trigger guidance_sessions_set_updated_at before update on public.guidance_sessions
  for each row execute function private.set_updated_at();

alter table public.guidance_sessions enable row level security;
create policy guidance_sessions_select on public.guidance_sessions
  for select to authenticated using ((select private.has_permission(tenant_id, 'guidance.session.read')));
create policy guidance_sessions_write on public.guidance_sessions
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'guidance.session.manage')))
  with check ((select private.has_permission(tenant_id, 'guidance.session.manage')));
grant select, insert, update, delete on public.guidance_sessions to authenticated;
