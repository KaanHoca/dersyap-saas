# Supabase Auth e-posta şablonları

Supabase panelinde elle girilir: **Authentication → Emails → Templates**. Bu dosyalar kaynak kopyasıdır;
şablonu değiştirirsen panele de yapıştır.

| Şablon (panelde) | Konu | Gövde |
|---|---|---|
| Confirm signup | `DersYap hesabınızı doğrulayın` | `kayit-dogrulama.html` |
| Reset password | `DersYap şifre sıfırlama` | `sifre-sifirlama.html` |

Bağlantılar `https://www.dersyap.com/auth/confirm?token_hash=…` adresine gider (`src/app/(auth)/auth/confirm/`): sayfa açılınca değil, düğmeye basılınca doğrular (e-posta güvenlik tarayıcıları tek kullanımlık bağlantıyı tüketmesin);
gönderen alan adıyla bağlantı alan adı aynı olur ve bağlantı kaydın yapıldığı tarayıcıda açılmasa da çalışır.
Supabase'in varsayılan `{{ .ConfirmationURL }}` bağlantısı `supabase.co`'ya gider; kullanılmaz.

Gönderim: özel SMTP olarak Resend (`smtp.resend.com`, 465, kullanıcı `resend`, şifre Resend API anahtarı),
gönderen `DersYap <hesap@dersyap.com>`. DNS: Cloudflare (Devoloria hesabı) — Resend DKIM/SPF + `_dmarc` kaydı.
