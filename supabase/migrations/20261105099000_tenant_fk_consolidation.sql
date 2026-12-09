-- =============================================================================
-- DersYap — Kiracı yabancı anahtarlarının birleştirilmesi
-- =============================================================================
-- Güvenlik sertleştirmesi (20261025090000) her kiracılar arası referansa
-- ikinci bir yabancı anahtar ekledi: (kolon, tenant_id) → hedef (id, tenant_id).
-- Tek kolonlu eski anahtar da yerinde kaldı.
--
-- Sonuç: aynı iki tablo arasında iki ilişki. PostgREST ipucusuz her gömmede
-- (ör. sessions?select=class_groups(name)) PGRST201 "birden fazla ilişki"
-- hatası veriyor; canlıda doğrulandı. Uygulamadaki gömmelerin çoğu ipucusuz.
--
-- Çözüm: her çift için tek anahtar. Bileşik anahtar kalır (kiracı tutarlılığı
-- onunla sağlanıyor), tek kolonlu anahtarın ADINI ve SİLME DAVRANIŞINI alır:
--   cascade  → on delete cascade
--   set null → on delete set null (kolon)   -- yalnız referans kolonu boşalır,
--                                              tenant_id dokunulmaz (PG15+)
--   restrict → on delete restrict
--   no action→ no action
-- Böylece koddaki "tablo!eski_fk_adı(...)" ipuçları da çalışmaya devam eder.
--
-- Bu migration şemayı tarar; hangi migration'dan gelirse gelsin tüm çiftleri
-- düzeltir. Yeni tablolarda bundan sonra yalnız bileşik anahtar tanımlanmalı.
-- =============================================================================

do $$
declare
  v record;
  v_action text;
begin
  for v in
    select
      single.conname   as single_name,
      comp.conname     as comp_name,
      cls.relname      as child,
      pcls.relname     as parent,
      att.attname      as col,
      single.confdeltype as del
    from pg_constraint comp
    join pg_class cls on cls.oid = comp.conrelid
    join pg_namespace ns on ns.oid = cls.relnamespace and ns.nspname = 'public'
    join pg_class pcls on pcls.oid = comp.confrelid
    -- Bileşik anahtar: (kolon, tenant_id) → (id, tenant_id)
    join pg_attribute att on att.attrelid = comp.conrelid and att.attnum = comp.conkey[1]
    join pg_attribute tatt on tatt.attrelid = comp.conrelid and tatt.attnum = comp.conkey[2]
      and tatt.attname = 'tenant_id'
    -- Aynı kolonla aynı hedefe giden tek kolonlu anahtar
    join pg_constraint single
      on single.conrelid = comp.conrelid
     and single.confrelid = comp.confrelid
     and single.contype = 'f'
     and single.conkey = array[comp.conkey[1]]
    where comp.contype = 'f'
      and cardinality(comp.conkey) = 2
  loop
    v_action := case v.del
      when 'c' then 'on delete cascade'
      when 'n' then format('on delete set null (%I)', v.col)
      when 'r' then 'on delete restrict'
      when 'd' then format('on delete set default (%I)', v.col)
      else 'on delete no action'
    end;

    execute format('alter table public.%I drop constraint %I', v.child, v.comp_name);
    execute format('alter table public.%I drop constraint %I', v.child, v.single_name);
    execute format(
      'alter table public.%I add constraint %I foreign key (%I, tenant_id) references public.%I (id, tenant_id) %s',
      v.child, v.single_name, v.col, v.parent, v_action
    );
  end loop;
end;
$$;
