-- =============================================================================
-- Ödev Takibi (homework)
-- =============================================================================
create table public.assignments (
  id             uuid primary key default public.uuid_generate_v7(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  branch_id      uuid references public.branches(id) on delete set null,
  class_group_id uuid references public.class_groups(id) on delete cascade,
  subject_id     uuid references public.subjects(id) on delete set null,
  title          text not null,
  description    text,
  assigned_date  date not null default current_date,
  due_date       date,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid references auth.users(id) on delete set null,
  deleted_at     timestamptz
);
create index assignments_tenant_due_idx on public.assignments (tenant_id, due_date desc) where deleted_at is null;
create index assignments_group_idx on public.assignments (class_group_id);
comment on table public.assignments is 'Gruba/sınıfa verilen ödev.';

create trigger assignments_set_updated_at before update on public.assignments
  for each row execute function private.set_updated_at();

alter table public.assignments enable row level security;
create policy assignments_select on public.assignments
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'homework.assignment.read')));
create policy assignments_write on public.assignments
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'homework.assignment.manage')))
  with check ((select private.has_permission(tenant_id, 'homework.assignment.manage')));
grant select, insert, update, delete on public.assignments to authenticated;
