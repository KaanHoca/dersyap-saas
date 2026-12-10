-- =============================================================================
-- DersYap — Öğretmen ücretinde "saatlik" türü kaldırıldı
-- =============================================================================
-- Ders başı ve saatlik ücret uygulamada aynı şey: öğretmen ay içinde kaç ders
-- (ders saati) verdiyse o kadar ücret alır. Farklı ders sürelerine farklı ücret
-- "Branşa ve süreye göre oran" özelliğiyle verilir. Kalan türler: ders başı ve
-- aylık maaş. Kaldırma anında saatlik türde kayıt yoktu.
--
-- private.payroll_lines içindeki 'hourly' dalı dokunulmadan bırakıldı; aşağıdaki
-- kısıt yüzünden artık hiçbir satır o dala düşmez.
-- Personelin çalışma şekli (staff.employment_type = 'hourly') ayrı bir bilgidir,
-- değişmedi.
-- =============================================================================

-- Olası kalıntılar ders başına çevrilir (kısıttan önce).
update public.payroll_rates set rate_type = 'per_session' where rate_type = 'hourly';
update public.tenant_modules
set settings = settings || '{"default_rate_type": "per_session"}'::jsonb
where module_code = 'payroll' and settings ->> 'default_rate_type' = 'hourly';
update public.tenant_types
set default_settings = jsonb_set(default_settings, '{payroll,default_rate_type}', '"per_session"')
where default_settings #>> '{payroll,default_rate_type}' = 'hourly';

alter table public.payroll_rates drop constraint payroll_rates_type_valid;
alter table public.payroll_rates add constraint payroll_rates_type_valid
  check (rate_type in ('per_session', 'monthly'));

update public.module_features
set name = 'Aylık maaş',
    description = 'Ders başı ücretin yanında aylık sabit maaşla çalışan öğretmenler.'
where module_code = 'payroll' and key = 'rate_types';
