-- =============================================================================
-- DersYap — Kurum kurulum sihirbazı durumu
-- =============================================================================
-- Kurum açıldıktan sonra /kurulum/<slug> sihirbazı ihtiyaçları sorar ve ilk
-- verileri (branş, derslik, öğretmen, ücret) aldırır. Yarıda bırakılırsa
-- kaldığı yerden devam eder; durumu tenants.onboarding tutar:
--   { "step": "<adım kimliği>", "answers": { "<soru>": ... }, "completed_at": "<zaman>" }
-- Yazma yalnız save_onboarding ile (core.module.manage yetkisi); tamamlanma
-- zamanı veritabanı saatinden yazılır.
-- =============================================================================

alter table public.tenants add column onboarding jsonb not null default '{}'::jsonb;
comment on column public.tenants.onboarding is
  'Kurulum sihirbazı durumu: step, answers, completed_at. Yalnız public.save_onboarding ile yazılır.';

-- Sihirbaz açılmadan önce kurulmuş kurumlar kurulumu tamamlamış sayılır.
update public.tenants
set onboarding = jsonb_build_object('completed_at', now())
where onboarding = '{}'::jsonb;

-- /kurulum rotası kurum adresiyle çakışmasın.
insert into private.reserved_slugs (slug, reason)
values ('kurulum', 'Kurulum sihirbazı rotası')
on conflict do nothing;

create or replace function public.save_onboarding(
  p_tenant_id uuid,
  p_step      text default null,
  p_answers   jsonb default null,
  p_complete  boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state jsonb;
begin
  if not (select private.has_permission(p_tenant_id, 'core.module.manage')) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;
  if p_step is not null and (length(p_step) > 40 or p_step !~ '^[a-z0-9_-]+$') then
    raise exception 'Geçersiz adım.' using errcode = '22023';
  end if;
  if p_answers is not null
     and (jsonb_typeof(p_answers) <> 'object' or length(p_answers::text) > 8000) then
    raise exception 'Geçersiz cevaplar.' using errcode = '22023';
  end if;

  update public.tenants t
  set onboarding = t.onboarding
        || case when p_step is not null then jsonb_build_object('step', p_step) else '{}'::jsonb end
        || case when p_answers is not null
             then jsonb_build_object('answers', coalesce(t.onboarding -> 'answers', '{}'::jsonb) || p_answers)
             else '{}'::jsonb end
        || case when p_complete then jsonb_build_object('completed_at', now()) else '{}'::jsonb end,
      updated_at = now()
  where t.id = p_tenant_id
  returning t.onboarding into v_state;

  if v_state is null then
    raise exception 'Kurum bulunamadı.' using errcode = '22023';
  end if;
  return v_state;
end;
$$;

revoke execute on function public.save_onboarding(uuid, text, jsonb, boolean) from public, anon;
grant execute on function public.save_onboarding(uuid, text, jsonb, boolean) to authenticated;
