-- =============================================================================
-- Servis ve Ulaşım (transport)
-- =============================================================================
create table public.transport_vehicles (
  id           uuid primary key default public.uuid_generate_v7(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  branch_id    uuid references public.branches(id) on delete set null,
  plate        text not null,
  driver_name  text,
  driver_phone text,
  capacity     integer,
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  constraint transport_vehicles_capacity_positive check (capacity is null or capacity > 0)
);
create index transport_vehicles_tenant_idx on public.transport_vehicles (tenant_id) where deleted_at is null;

create table public.transport_routes (
  id          uuid primary key default public.uuid_generate_v7(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  branch_id   uuid references public.branches(id) on delete set null,
  name        text not null,
  vehicle_id  uuid references public.transport_vehicles(id) on delete set null,
  direction   text not null default 'both',
  description text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz,
  constraint transport_routes_direction_valid check (direction in ('pickup','dropoff','both'))
);
create index transport_routes_tenant_idx on public.transport_routes (tenant_id) where deleted_at is null;
create index transport_routes_vehicle_idx on public.transport_routes (vehicle_id);

create table public.transport_route_students (
  id          uuid primary key default public.uuid_generate_v7(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  route_id    uuid not null references public.transport_routes(id) on delete cascade,
  student_id  uuid not null references public.students(id) on delete cascade,
  stop_name   text,
  pickup_time time,
  created_at  timestamptz not null default now(),
  constraint transport_route_students_unique unique (route_id, student_id)
);
create index transport_route_students_route_idx on public.transport_route_students (route_id);
create index transport_route_students_student_idx on public.transport_route_students (student_id);

create trigger transport_vehicles_set_updated_at before update on public.transport_vehicles
  for each row execute function private.set_updated_at();
create trigger transport_routes_set_updated_at before update on public.transport_routes
  for each row execute function private.set_updated_at();

alter table public.transport_vehicles enable row level security;
alter table public.transport_routes enable row level security;
alter table public.transport_route_students enable row level security;

create policy transport_vehicles_select on public.transport_vehicles
  for select to authenticated using ((select private.has_permission(tenant_id, 'transport.route.read')));
create policy transport_vehicles_write on public.transport_vehicles
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'transport.route.manage')))
  with check ((select private.has_permission(tenant_id, 'transport.route.manage')));

create policy transport_routes_select on public.transport_routes
  for select to authenticated using ((select private.has_permission(tenant_id, 'transport.route.read')));
create policy transport_routes_write on public.transport_routes
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'transport.route.manage')))
  with check ((select private.has_permission(tenant_id, 'transport.route.manage')));

create policy transport_route_students_select on public.transport_route_students
  for select to authenticated using ((select private.has_permission(tenant_id, 'transport.route.read')));
create policy transport_route_students_write on public.transport_route_students
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'transport.route.manage')))
  with check ((select private.has_permission(tenant_id, 'transport.route.manage')));

grant select, insert, update, delete on public.transport_vehicles to authenticated;
grant select, insert, update, delete on public.transport_routes to authenticated;
grant select, insert, update, delete on public.transport_route_students to authenticated;
