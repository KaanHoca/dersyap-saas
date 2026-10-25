-- =============================================================================
-- Kütüphane (library)
-- =============================================================================
-- Uygun kopya sayısı = total_copies - (aktif ödünç sayısı); sorguda hesaplanır.
create table public.library_books (
  id           uuid primary key default public.uuid_generate_v7(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  branch_id    uuid references public.branches(id) on delete set null,
  title        text not null,
  author       text,
  isbn         text,
  category     text,
  total_copies integer not null default 1,
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  constraint library_books_copies_positive check (total_copies > 0)
);
create index library_books_tenant_idx on public.library_books (tenant_id) where deleted_at is null;

create table public.library_loans (
  id          uuid primary key default public.uuid_generate_v7(),
  tenant_id   uuid not null references public.tenants(id) on delete cascade,
  book_id     uuid not null references public.library_books(id) on delete cascade,
  student_id  uuid references public.students(id) on delete set null,
  loaned_at   date not null default current_date,
  due_at      date,
  returned_at date,
  status      text not null default 'on_loan',
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint library_loans_status_valid check (status in ('on_loan','returned'))
);
create index library_loans_book_idx on public.library_loans (book_id);
create index library_loans_student_idx on public.library_loans (student_id);
create index library_loans_active_idx on public.library_loans (tenant_id, status) where status = 'on_loan';

create trigger library_books_set_updated_at before update on public.library_books
  for each row execute function private.set_updated_at();
create trigger library_loans_set_updated_at before update on public.library_loans
  for each row execute function private.set_updated_at();

alter table public.library_books enable row level security;
alter table public.library_loans enable row level security;

create policy library_books_select on public.library_books
  for select to authenticated using ((select private.has_permission(tenant_id, 'library.book.read')));
create policy library_books_write on public.library_books
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'library.book.manage')))
  with check ((select private.has_permission(tenant_id, 'library.book.manage')));

create policy library_loans_select on public.library_loans
  for select to authenticated using ((select private.has_permission(tenant_id, 'library.book.read')));
create policy library_loans_write on public.library_loans
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'library.loan.manage')))
  with check ((select private.has_permission(tenant_id, 'library.loan.manage')));

grant select, insert, update, delete on public.library_books to authenticated;
grant select, insert, update, delete on public.library_loans to authenticated;
