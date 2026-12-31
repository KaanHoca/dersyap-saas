# DersYap

Kurslar, dershaneler ve müzik okulları için çok kiracılı (multi-tenant) yönetim platformu. Her kurum kendi adresinde (`/[kurum]`) çalışır; öğrenci, ders programı, yoklama, tahsilat ve personel işlerini tek panelden yürütür.

**Canlı:** https://www.dersyap.com

## Neler yapıyor

**Çekirdek**
- Kurum oluşturma ve adım adım kurulum sihirbazı; sektöre göre (kurs, dershane, müzik okulu) terimler ve modüller
- Öğrenci ve veli kayıtları, kuruma özel ek alanlar, öğrenci arama
- Branşlar, derslikler, gruplar ve haftalık çizelge; takvim, tatiller ve telafi dersleri
- Yoklama ve ders raporları
- Sözleşmeler, ders paketleri, tahsilat takibi
- Personel daveti (bağlantıyla), rol ve izin tabanlı yetkilendirme
- Duyurular, mesaj şablonları, raporlar

**Ek modüller** (plana göre açılır)
- Aday ve ön kayıt (CRM), ödev takibi, deneme sınavı analizi
- Servis ve ulaşım, kütüphane, rehberlik
- Öğretmen hak edişi
- Müzik okulları için bireysel dersler, enstrümanlar, repertuvar ve gelişim sınavları

**Platform yönetimi** (`/yonetim`): kurumlar, planlar, modüller ve sektör tanımları.

## Teknik yapı

| Alan | Kullanılan |
|---|---|
| Çatı | Next.js 16 (App Router, Server Components, Server Actions) |
| Arayüz | React 19, Tailwind CSS 4, shadcn/ui (Base UI), sonner |
| Formlar ve doğrulama | react-hook-form, zod |
| Veritabanı ve kimlik | Supabase (Postgres, Auth), `@supabase/ssr` |
| Dil | TypeScript |

- **Kiracı yalıtımı veritabanında:** Kuruma ait her tabloda `tenant_id` var (73 tablonun 71'inde RLS açık). Erişim, Postgres Row Level Security politikalarıyla kurum ve izin bazında sınırlanıyor. Uygulama kodu atlansa bile başka kurumun verisine ulaşılamıyor.
- **İzin sistemi:** Roller, `modül.kaynak.eylem` biçimindeki izinlerden oluşuyor (ör. `crm.lead.manage`). Modül kapalıysa izinleri de kullanılamıyor.
- **Kritik işlemler SQL fonksiyonlarında:** Sipariş ve fiyat hesabı, hesap silme ve davet kabulü gibi işlemler `SECURITY DEFINER` fonksiyonlarda, sunucu tarafında ve tek işlem (transaction) içinde yapılıyor. İstemciden gelen tutarlara güvenilmiyor.
- **63 migration:** Şema baştan sona `supabase/migrations/` altında. `pnpm check:sql`, migration'ları veritabanına göndermeden Postgres'in kendi ayrıştırıcısıyla (`libpg-query`) kontrol ediyor.
- Ortam değişkenleri açılışta zod ile doğrulanıyor (`src/lib/env.ts`).

## Proje yapısı

```
src/app/(auth)/        giriş, kayıt, şifre sıfırlama, davet
src/app/[tenant]/      kurum paneli (öğrenciler, takvim, yoklama, tahsilat, modüller...)
src/app/yonetim/       platform yönetimi
src/lib/               iş kuralları (çizelge, tahsilat, hak ediş, izinler, plan limitleri)
supabase/migrations/   veritabanı şeması, RLS politikaları, SQL fonksiyonları
supabase/templates/    kimlik doğrulama e-posta şablonları
```

## Çalıştırma

```bash
pnpm install
# .env.local dosyasına aşağıdaki değişkenleri yazın
pnpm dev
```

Gerekli değişkenler: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`.
Veritabanı şeması: `pnpm db:push` (Supabase CLI ile bağlı projeye).

> Not: Ödeme sağlayıcısı henüz bağlı değil. Satın alma akışı ödemeyi taklit ediyor.
