-- =============================================================================
-- DersYap — Rezerve slug'lar
-- =============================================================================
-- Kurum adresleri dersyap.com/<slug> biçiminde olacak. Bir kurum "giris" veya
-- "api" slug'ını alırsa uygulamanın kendi rotalarını gölgeler. Bu liste
-- çakışmayı baştan engelliyor.
-- =============================================================================

create table private.reserved_slugs (
  slug   text primary key,
  reason text
);

insert into private.reserved_slugs (slug, reason) values
  -- Kimlik doğrulama rotaları
  ('giris', 'uygulama rotası'), ('kayit', 'uygulama rotası'),
  ('cikis', 'uygulama rotası'), ('sifre-sifirla', 'uygulama rotası'),
  ('sifremi-unuttum', 'uygulama rotası'), ('davet', 'uygulama rotası'),
  ('dogrula', 'uygulama rotası'), ('auth', 'uygulama rotası'),
  -- Uygulama rotaları
  ('panel', 'uygulama rotası'), ('ayarlar', 'uygulama rotası'),
  ('kurum-olustur', 'uygulama rotası'), ('kurumlar', 'uygulama rotası'),
  ('portal', 'uygulama rotası'), ('api', 'uygulama rotası'),
  ('admin', 'uygulama rotası'), ('yonetim', 'uygulama rotası'),
  -- Pazarlama sayfaları
  ('www', 'altyapı'), ('app', 'altyapı'), ('mail', 'altyapı'),
  ('blog', 'pazarlama sayfası'), ('destek', 'pazarlama sayfası'),
  ('yardim', 'pazarlama sayfası'), ('fiyatlandirma', 'pazarlama sayfası'),
  ('fiyatlar', 'pazarlama sayfası'), ('hakkimizda', 'pazarlama sayfası'),
  ('iletisim', 'pazarlama sayfası'), ('demo', 'pazarlama sayfası'),
  ('ozellikler', 'pazarlama sayfası'), ('cozumler', 'pazarlama sayfası'),
  -- Yasal
  ('kvkk', 'yasal sayfa'), ('gizlilik', 'yasal sayfa'),
  ('kosullar', 'yasal sayfa'), ('sozlesme', 'yasal sayfa'),
  ('cerez-politikasi', 'yasal sayfa'),
  -- Genel
  ('dersyap', 'marka'), ('static', 'altyapı'), ('assets', 'altyapı'),
  ('public', 'altyapı'), ('_next', 'altyapı');

-- Slug üretimi rezerve listeyi atlayacak şekilde güncelleniyor.
create or replace function private.unique_tenant_slug(p_base text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_base      text := public.slugify(p_base);
  v_candidate text;
  v_counter   integer := 1;
begin
  if v_base is null or length(v_base) < 3 then
    v_base := 'kurum-' || substr(replace(extensions.gen_random_uuid()::text, '-', ''), 1, 6);
  end if;

  v_base := substr(v_base, 1, 40);
  v_candidate := v_base;

  -- Hem başka bir kurumun kullandığı hem de rezerve edilmiş slug'lar atlanır.
  while exists (select 1 from public.tenants t where t.slug = v_candidate)
     or exists (select 1 from private.reserved_slugs rs where rs.slug = v_candidate)
  loop
    v_counter := v_counter + 1;
    v_candidate := v_base || '-' || v_counter;
  end loop;

  return v_candidate;
end;
$$;

-- Slug elle güncellenirse de koruma devrede kalmalı.
create or replace function private.check_tenant_slug()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if exists (select 1 from private.reserved_slugs rs where rs.slug = new.slug) then
    raise exception '"%" adresi sistem tarafından kullanılıyor, başka bir adres seçin.', new.slug
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger tenants_check_slug
  before insert or update of slug on public.tenants
  for each row execute function private.check_tenant_slug();
