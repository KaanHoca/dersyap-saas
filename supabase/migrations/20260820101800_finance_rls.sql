-- =============================================================================
-- DersYap — Finans RLS ve sözleşme oluşturma RPC'si
-- =============================================================================

alter table public.fee_contracts enable row level security;
alter table public.installments  enable row level security;
alter table public.payments      enable row level security;
alter table public.expenses      enable row level security;

-- fee_contracts: okuma contract.read, yazma contract.manage
create policy fee_contracts_select on public.fee_contracts
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'finance.contract.read')));
create policy fee_contracts_write on public.fee_contracts
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'finance.contract.manage')))
  with check ((select private.has_permission(tenant_id, 'finance.contract.manage')));

-- installments: sözleşmeyle aynı izinler
create policy installments_select on public.installments
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'finance.contract.read')));
create policy installments_write on public.installments
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'finance.contract.manage')))
  with check ((select private.has_permission(tenant_id, 'finance.contract.manage')));

-- payments: okuma payment.read, ekleme payment.create, silme payment.delete
create policy payments_select on public.payments
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'finance.payment.read')));
create policy payments_insert on public.payments
  for insert to authenticated
  with check ((select private.has_permission(tenant_id, 'finance.payment.create')));
create policy payments_delete on public.payments
  for delete to authenticated
  using ((select private.has_permission(tenant_id, 'finance.payment.delete')));

-- expenses: expense.manage
create policy expenses_select on public.expenses
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'finance.expense.manage')));
create policy expenses_write on public.expenses
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'finance.expense.manage')))
  with check ((select private.has_permission(tenant_id, 'finance.expense.manage')));

grant select, insert, update, delete on public.fee_contracts to authenticated;
grant select, insert, update, delete on public.installments to authenticated;
grant select, insert, delete on public.payments to authenticated;
grant select, insert, update, delete on public.expenses to authenticated;

-- -----------------------------------------------------------------------------
-- Sözleşme + taksit oluşturma (tek işlem)
-- -----------------------------------------------------------------------------
-- Sözleşme ve taksitleri ayrı ayrı yazmak yarım kalmış kayıtlar üretir. Taksit
-- planı burada tek işlemde kurulur: net tutar eşit taksitlere bölünür, yuvarlama
-- farkı ilk taksite eklenir (toplamı net tutara eşitlemek için).
create or replace function public.create_fee_contract(
  p_student_id     uuid,
  p_gross_amount   numeric,
  p_discount_amount numeric,
  p_installment_count integer,
  p_first_due_date date,
  p_class_group_id uuid default null,
  p_guardian_id    uuid default null,
  p_title          text default null
)
returns public.fee_contracts
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_tenant_id  uuid;
  v_net        numeric(12,2);
  v_contract   public.fee_contracts;
  v_base       numeric(12,2);
  v_remainder  numeric(12,2);
  i            integer;
begin
  -- Öğrencinin kiracısını al (RLS öğrenciyi göremezsen zaten null döner).
  select s.tenant_id into v_tenant_id
  from public.students s where s.id = p_student_id and s.deleted_at is null;

  if v_tenant_id is null then
    raise exception 'Öğrenci bulunamadı.' using errcode = '22023';
  end if;

  if p_installment_count < 1 or p_installment_count > 60 then
    raise exception 'Taksit sayısı 1 ile 60 arasında olmalı.' using errcode = '22023';
  end if;

  v_net := p_gross_amount - coalesce(p_discount_amount, 0);
  if v_net < 0 then
    raise exception 'Net tutar negatif olamaz.' using errcode = '22023';
  end if;

  insert into public.fee_contracts (
    tenant_id, student_id, class_group_id, guardian_id, title,
    gross_amount, discount_amount, net_amount, installment_count, created_by
  ) values (
    v_tenant_id, p_student_id, p_class_group_id, p_guardian_id, p_title,
    p_gross_amount, coalesce(p_discount_amount, 0), v_net, p_installment_count,
    (select auth.uid())
  )
  returning * into v_contract;

  -- Eşit bölüm; kuruş yuvarlama farkı ilk taksite bindirilir.
  v_base := trunc(v_net / p_installment_count, 2);
  v_remainder := v_net - (v_base * p_installment_count);

  for i in 1..p_installment_count loop
    insert into public.installments (tenant_id, contract_id, sequence, due_date, amount)
    values (
      v_tenant_id,
      v_contract.id,
      i,
      (p_first_due_date + ((i - 1) || ' months')::interval)::date,
      v_base + case when i = 1 then v_remainder else 0 end
    );
  end loop;

  return v_contract;
end;
$$;

comment on function public.create_fee_contract is
  'Ücret sözleşmesi ve taksit planını tek işlemde oluşturur. Yuvarlama farkı ilk taksitte.';

revoke execute on function public.create_fee_contract(uuid, numeric, numeric, integer, date, uuid, uuid, text) from public, anon;
grant execute on function public.create_fee_contract(uuid, numeric, numeric, integer, date, uuid, uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Mali özet (yönetim panosu)
-- -----------------------------------------------------------------------------
create or replace function public.get_finance_summary(p_tenant_id uuid)
returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    -- Toplam tahakkuk (net sözleşme tutarı), toplam tahsilat, kalan alacak
    'total_billed', coalesce((select sum(net_amount) from public.fee_contracts
                              where tenant_id = p_tenant_id and status <> 'cancelled' and deleted_at is null), 0),
    'total_collected', coalesce((select sum(amount) from public.payments where tenant_id = p_tenant_id), 0),
    -- Vadesi geçmiş açık taksitler
    'overdue_amount', coalesce((select sum(amount - paid_amount) from public.installments
                                where tenant_id = p_tenant_id and paid_amount < amount and due_date < current_date), 0),
    'overdue_count', coalesce((select count(*) from public.installments
                               where tenant_id = p_tenant_id and paid_amount < amount and due_date < current_date), 0),
    -- Bu ay tahsilat
    'month_collected', coalesce((select sum(amount) from public.payments
                                 where tenant_id = p_tenant_id and date_trunc('month', paid_at) = date_trunc('month', current_date)), 0)
  );
$$;

grant execute on function public.get_finance_summary(uuid) to authenticated;
