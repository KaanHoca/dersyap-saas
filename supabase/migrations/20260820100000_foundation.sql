-- =============================================================================
-- DersYap — Temel altyapı: şemalar, yardımcı fonksiyonlar, ortak tipler
-- =============================================================================
-- Bu migration hiçbir iş tablosu oluşturmaz. Sonraki tüm migration'ların
-- dayandığı ortak zemini kurar: kimlik üretimi, zaman damgası tetikleyicisi,
-- yetki kontrolü için kullanılacak özel şema.
-- =============================================================================

-- pgcrypto: gen_random_uuid() ve gen_random_bytes() için.
create extension if not exists pgcrypto with schema extensions;
-- unaccent + pg_trgm: Türkçe isim aramasında "sükrü" ile "Şükrü"yü eşleştirmek
-- ve bulanık arama yapabilmek için.
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- -----------------------------------------------------------------------------
-- private şeması: PostgREST'e açılmayan iç fonksiyonlar burada durur.
-- Kiracı izolasyonu bu şemadaki fonksiyonlara dayandığı için, buranın HTTP
-- üzerinden erişilebilir olmaması kritik. config.toml'da expose edilen şemalar
-- sadece public ve graphql_public.
-- -----------------------------------------------------------------------------
create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to authenticated, anon, service_role;

-- -----------------------------------------------------------------------------
-- UUIDv7 üretimi
-- -----------------------------------------------------------------------------
-- Neden v4 değil: birincil anahtarlar URL'lerde görünecek, bu yüzden tahmin
-- edilebilir sıralı bigint kullanamayız (rakip kaç öğrencin olduğunu sayar).
-- Ama rastgele UUIDv4 de B-tree indekste dağınık yazma yapar; attendance ve
-- payments gibi milyonlarca satıra çıkacak tablolarda indeks şişmesi yaratır.
-- UUIDv7 zaman sıralı olduğu için ikisinin de sorununu çözer: dışarıdan
-- tahmin edilemez, içeride ardışık yazar.
-- Postgres 18'de uuidv7() yerleşik geliyor; o sürüme geçince bu fonksiyonun
-- gövdesi `select uuidv7()` ile değiştirilebilir, çağrı yerleri değişmez.
create or replace function public.uuid_generate_v7()
returns uuid
language sql
volatile
parallel safe
as $$
  -- Rastgele bir UUIDv4 üret, ilk 48 bitini Unix milisaniye zaman damgasıyla
  -- değiştir, ardından sürüm bitlerini (52 ve 53) 7 olacak şekilde ayarla.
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

comment on function public.uuid_generate_v7() is
  'Zaman sıralı UUIDv7 üretir. Tüm tablolarda birincil anahtar varsayılanı olarak kullanılır.';

-- -----------------------------------------------------------------------------
-- updated_at otomatik güncellemesi
-- -----------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

comment on function private.set_updated_at() is
  'Satır güncellendiğinde updated_at alanını now() yapar. Her tabloya trigger olarak bağlanır.';

-- -----------------------------------------------------------------------------
-- Arama için normalleştirme
-- -----------------------------------------------------------------------------
-- Türkçe isim aramasında kullanıcı "sukru", "şükrü" veya "SÜKRÜ" yazabilir;
-- hepsinin aynı kaydı bulması gerekir. Bu fonksiyon IMMUTABLE olmak zorunda,
-- çünkü üzerine ifade indeksi kurulacak. unaccent'in kendisi varsayılan olarak
-- STABLE olduğu için doğrudan indekste kullanılamaz; bu sarmalayıcı sözlüğü
-- açıkça belirterek IMMUTABLE hale getirir.
create or replace function public.normalize_search_text(input text)
returns text
language sql
immutable
parallel safe
strict
as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, input));
$$;

comment on function public.normalize_search_text(text) is
  'Aksan ve büyük/küçük harf farkını siler. İsim arama indekslerinde kullanılır.';
