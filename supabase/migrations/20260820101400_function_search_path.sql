-- =============================================================================
-- DersYap — Fonksiyonlarda search_path sabitleme
-- =============================================================================
-- Supabase güvenlik denetimi (0011_function_search_path_mutable) bu üç
-- fonksiyonu işaretledi. search_path sabitlenmemiş bir fonksiyonda, çağıran
-- kullanıcı kendi search_path'ini ayarlayarak fonksiyon gövdesindeki
-- niteliksiz çağrıları kendi şemasındaki sahte fonksiyonlara yönlendirebilir.
--
-- Gövdelerdeki tüm dış çağrılar zaten nitelikliydi (extensions.*), ama
-- search_path'i açıkça boşaltmak saldırı yüzeyini tamamen kapatıyor.
-- pg_catalog her koşulda örtük olarak aranır, bu yüzden yerleşik fonksiyonlar
-- (lower, regexp_replace, encode ...) etkilenmez.
--
-- Bu değişiklik normalize_search_text ve slugify'ın davranışını değiştirmiyor;
-- üzerlerine kurulu ifade indeksleri geçerliliğini koruyor.
-- =============================================================================

create or replace function public.uuid_generate_v7()
returns uuid
language sql
volatile
parallel safe
set search_path = ''
as $$
  select encode(
    set_bit(
      set_bit(
        overlay(
          uuid_send(extensions.gen_random_uuid())
          placing substring(
            int8send(floor(extract(epoch from clock_timestamp()) * 1000)::bigint)
            from 3
          )
          from 1 for 6
        ),
        52, 1
      ),
      53, 1
    ),
    'hex'
  )::uuid;
$$;

create or replace function public.normalize_search_text(input text)
returns text
language sql
immutable
parallel safe
strict
set search_path = ''
as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, input));
$$;

create or replace function public.slugify(input text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select trim(both '-' from
    regexp_replace(
      lower(translate(input, 'ğĞüÜşŞıİöÖçÇâÂîÎûÛ', 'gGuUsSiIoOcCaAiIuU')),
      '[^a-z0-9]+', '-', 'g'
    )
  );
$$;
