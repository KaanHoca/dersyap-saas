-- Kurum teması: panelin renk paleti, kurum yöneticisi Ayarlar'dan seçer.
-- Güncelleme mevcut tenants_update_permitted politikasıyla (core.tenant.update) korunur.
alter table public.tenants
  add column theme text not null default 'krem'
  constraint tenants_theme_check check (theme in ('krem', 'sis', 'adacayi', 'kum', 'lavanta', 'gece'));

comment on column public.tenants.theme is
  'Panel renk teması: krem | sis | adacayi | kum | lavanta | gece.';

-- tenants güncellemesi sütun bazlı yetkiyle sınırlı (20261025090000_security_hardening):
-- yeni sütun da açıkça izinli listeye eklenmeli.
grant update (theme) on public.tenants to authenticated;
