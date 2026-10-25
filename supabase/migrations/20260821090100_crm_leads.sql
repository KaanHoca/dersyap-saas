-- =============================================================================
-- CRM — Aday ve Ön Kayıt (leads)
-- =============================================================================
-- Aday öğrenci satış hunisi: yeni → görüşüldü → deneme → pazarlık → kazanıldı/
-- kaybedildi. Kazanılan aday öğrenci kaydına dönüştürülür (converted_student_id).
-- =============================================================================

create table public.leads (
  id                   uuid primary key default public.uuid_generate_v7(),
  tenant_id            uuid not null references public.tenants(id) on delete cascade,
  branch_id            uuid references public.branches(id) on delete set null,
  full_name            text not null,
  phone                text,
  email                text,
  source               text,
  interested_program   text,
  status               text not null default 'new',
  assigned_to          uuid references public.staff(id) on delete set null,
  next_action_at       date,
  notes                text,
  converted_student_id uuid references public.students(id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid references auth.users(id) on delete set null,
  deleted_at           timestamptz,
  constraint leads_status_valid check (status in ('new','contacted','trial','negotiation','won','lost'))
);
create index leads_tenant_status_idx on public.leads (tenant_id, status) where deleted_at is null;
create index leads_assigned_idx on public.leads (assigned_to);
create index leads_next_action_idx on public.leads (tenant_id, next_action_at) where deleted_at is null and next_action_at is not null;
comment on table public.leads is 'Aday öğrenci (lead). Kazanılınca students''a dönüştürülür.';

create trigger leads_set_updated_at before update on public.leads
  for each row execute function private.set_updated_at();

alter table public.leads enable row level security;

create policy leads_select on public.leads
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'crm.lead.read')));
create policy leads_write on public.leads
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'crm.lead.manage')))
  with check ((select private.has_permission(tenant_id, 'crm.lead.manage')));

grant select, insert, update, delete on public.leads to authenticated;
