-- =============================================================================
-- DersYap — Kurumun çalıştığı resmî tatiller
-- =============================================================================
-- Resmî tatiller (holidays.tenant_id is null) tüm kurumlar için ortaktır ve
-- öntanımlı olarak kapalı gün sayılır. Bazı kurumlar bazı resmî tatillerde
-- çalışır: kurum o tatili burada "açığız" diye işaretler, is_holiday o kurum
-- için o tatili yok sayar (ders üretilir, çakışma uyarısı çıkmaz).
-- =============================================================================

create table public.holiday_opt_outs (
  tenant_id  uuid not null references public.tenants(id) on delete cascade,
  holiday_id uuid not null references public.holidays(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (tenant_id, holiday_id)
);

create index holiday_opt_outs_holiday_idx on public.holiday_opt_outs (holiday_id);

alter table public.holiday_opt_outs enable row level security;

create policy holiday_opt_outs_select on public.holiday_opt_outs
  for select to authenticated
  using (tenant_id in (select private.current_tenant_ids()));

-- Yalnız resmî tatil işaretlenebilir; kurum tatili zaten silinebilir.
create policy holiday_opt_outs_insert on public.holiday_opt_outs
  for insert to authenticated
  with check (
    (select private.has_permission(tenant_id, 'scheduling.session.manage'))
    and exists (
      select 1 from public.holidays h
      where h.id = public.holiday_opt_outs.holiday_id
        and h.tenant_id is null
    )
  );

create policy holiday_opt_outs_delete on public.holiday_opt_outs
  for delete to authenticated
  using ((select private.has_permission(tenant_id, 'scheduling.session.manage')));

grant select, insert, delete on public.holiday_opt_outs to authenticated;

-- -----------------------------------------------------------------------------
-- Tatil kontrolü: kurumun çalıştığını işaretlediği resmî tatiller sayılmaz.
-- -----------------------------------------------------------------------------
create or replace function public.is_holiday(p_tenant_id uuid, p_date date)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1
    from public.holidays h
    where h.blocks_sessions
      and (
        h.tenant_id = p_tenant_id
        or (
          h.tenant_id is null
          and not exists (
            select 1 from public.holiday_opt_outs o
            where o.tenant_id = p_tenant_id
              and o.holiday_id = h.id
          )
        )
      )
      and (
        h.holiday_date = p_date
        -- Tekrarlayan tatillerde yıl değil, ay ve gün karşılaştırılır.
        or (h.is_recurring
            and extract(month from h.holiday_date) = extract(month from p_date)
            and extract(day from h.holiday_date) = extract(day from p_date))
      )
  );
$$;
