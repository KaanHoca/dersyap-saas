-- =============================================================================
-- DersYap — Finans: ücret sözleşmeleri, taksitler, tahsilat, gider
-- =============================================================================
-- Tasarım:
--   - fee_contracts: bir öğrenciye kesilen ücret anlaşması (tutar, indirim,
--     taksit planı). Genelde bir gruba/programa bağlıdır ama serbest de olabilir.
--   - installments: sözleşmenin taksitleri (vade + tutar). Alacak takibinin
--     kalbi; gecikmiş alacak buradan hesaplanır.
--   - payments: fiili tahsilatlar. Bir taksite ya da doğrudan sözleşmeye bağlanır.
--   - expenses: kurum giderleri (kira, maaş, fatura...). Gelir-gider için.
--
-- Para birimi tenants.currency (varsayılan TRY). Tutarlar numeric(12,2).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Ücret sözleşmeleri
-- -----------------------------------------------------------------------------
create table public.fee_contracts (
  id             uuid primary key default public.uuid_generate_v7(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  student_id     uuid not null references public.students(id) on delete cascade,
  -- Hangi grup/program için (isteğe bağlı; serbest sözleşme de olabilir).
  class_group_id uuid references public.class_groups(id) on delete set null,
  -- Ücretten sorumlu veli; fatura ve hatırlatma bu kişiye gider.
  guardian_id    uuid references public.guardians(id) on delete set null,

  title          text,
  -- Liste fiyatı, indirim ve net tutar. Net = gross - discount.
  gross_amount   numeric(12,2) not null,
  discount_amount numeric(12,2) not null default 0,
  net_amount     numeric(12,2) not null,

  installment_count integer not null default 1,
  status         text not null default 'active',
  notes          text,

  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  created_by     uuid references auth.users(id) on delete set null,
  deleted_at     timestamptz,

  constraint fee_contracts_amounts_positive check (gross_amount >= 0 and discount_amount >= 0 and net_amount >= 0),
  constraint fee_contracts_net_consistent check (net_amount = gross_amount - discount_amount),
  constraint fee_contracts_installments_positive check (installment_count between 1 and 60),
  constraint fee_contracts_status_valid check (status in ('active', 'completed', 'cancelled'))
);

create index fee_contracts_tenant_idx on public.fee_contracts (tenant_id) where deleted_at is null;
create index fee_contracts_student_idx on public.fee_contracts (student_id);
create index fee_contracts_group_idx on public.fee_contracts (class_group_id);
create index fee_contracts_guardian_idx on public.fee_contracts (guardian_id);

comment on table public.fee_contracts is
  'Öğrenciye kesilen ücret anlaşması. Taksitler ve tahsilatlar buna bağlanır.';

-- -----------------------------------------------------------------------------
-- Taksitler
-- -----------------------------------------------------------------------------
create table public.installments (
  id           uuid primary key default public.uuid_generate_v7(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  contract_id  uuid not null references public.fee_contracts(id) on delete cascade,
  -- Kaçıncı taksit (1..N)
  sequence     integer not null,
  due_date     date not null,
  amount       numeric(12,2) not null,
  -- Bu taksite yapılan toplam ödeme; payments eklendikçe tetikleyiciyle güncellenir.
  paid_amount  numeric(12,2) not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint installments_amount_positive check (amount >= 0),
  constraint installments_paid_positive check (paid_amount >= 0),
  constraint installments_sequence_unique unique (contract_id, sequence)
);

create index installments_tenant_due_idx on public.installments (tenant_id, due_date);
create index installments_contract_idx on public.installments (contract_id);
-- Gecikmiş/açık alacak sorguları için: tamamen ödenmemiş taksitler.
create index installments_open_idx on public.installments (tenant_id, due_date)
  where paid_amount < amount;

comment on table public.installments is
  'Sözleşme taksitleri. paid_amount ödeme tetikleyicisiyle güncellenir; alacak buradan hesaplanır.';

-- -----------------------------------------------------------------------------
-- Tahsilatlar
-- -----------------------------------------------------------------------------
create table public.payments (
  id             uuid primary key default public.uuid_generate_v7(),
  tenant_id      uuid not null references public.tenants(id) on delete cascade,
  contract_id    uuid not null references public.fee_contracts(id) on delete cascade,
  -- Hangi taksite mahsup edildi (isteğe bağlı; genel ödeme de olabilir).
  installment_id uuid references public.installments(id) on delete set null,
  student_id     uuid references public.students(id) on delete set null,

  amount         numeric(12,2) not null,
  paid_at        date not null default current_date,
  method         text not null default 'cash',
  reference      text,
  notes          text,

  created_at     timestamptz not null default now(),
  created_by     uuid references auth.users(id) on delete set null,

  constraint payments_amount_positive check (amount > 0),
  constraint payments_method_valid check (method in ('cash', 'card', 'transfer', 'other'))
);

create index payments_tenant_paid_idx on public.payments (tenant_id, paid_at desc);
create index payments_contract_idx on public.payments (contract_id);
create index payments_installment_idx on public.payments (installment_id);
create index payments_student_idx on public.payments (student_id);

comment on table public.payments is
  'Fiili tahsilatlar. Taksite mahsup edilince installments.paid_amount güncellenir.';

-- -----------------------------------------------------------------------------
-- Giderler
-- -----------------------------------------------------------------------------
create table public.expenses (
  id           uuid primary key default public.uuid_generate_v7(),
  tenant_id    uuid not null references public.tenants(id) on delete cascade,
  branch_id    uuid references public.branches(id) on delete set null,
  category     text not null default 'other',
  description  text,
  amount       numeric(12,2) not null,
  spent_at     date not null default current_date,
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users(id) on delete set null,
  deleted_at   timestamptz,

  constraint expenses_amount_positive check (amount > 0),
  constraint expenses_category_valid check (
    category in ('rent', 'salary', 'utilities', 'supplies', 'marketing', 'tax', 'other')
  )
);

create index expenses_tenant_spent_idx on public.expenses (tenant_id, spent_at desc) where deleted_at is null;
create index expenses_branch_idx on public.expenses (branch_id);

-- -----------------------------------------------------------------------------
-- Ödeme → taksit bakiyesi senkronu
-- -----------------------------------------------------------------------------
-- Bir ödeme eklendiğinde/silindiğinde/değiştiğinde, bağlı taksitin paid_amount
-- alanı yeniden hesaplanır. Böylece "kalan borç" her zaman tutarlı.
create or replace function private.sync_installment_paid()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_installment uuid;
begin
  -- Etkilenen taksit(ler): eski ve yeni installment_id
  v_installment := coalesce(new.installment_id, old.installment_id);
  if v_installment is not null then
    update public.installments i
    set paid_amount = coalesce((
          select sum(p.amount) from public.payments p where p.installment_id = i.id
        ), 0),
        updated_at = now()
    where i.id = v_installment;
  end if;

  -- UPDATE'te installment değiştiyse eskisini de güncelle
  if tg_op = 'UPDATE' and old.installment_id is distinct from new.installment_id
     and old.installment_id is not null then
    update public.installments i
    set paid_amount = coalesce((
          select sum(p.amount) from public.payments p where p.installment_id = i.id
        ), 0),
        updated_at = now()
    where i.id = old.installment_id;
  end if;

  return coalesce(new, old);
end;
$$;

create trigger payments_sync_installment
  after insert or update or delete on public.payments
  for each row execute function private.sync_installment_paid();

create trigger fee_contracts_set_updated_at before update on public.fee_contracts
  for each row execute function private.set_updated_at();
create trigger installments_set_updated_at before update on public.installments
  for each row execute function private.set_updated_at();
