/**
 * Tanıtım sayfasındaki iletişim bilgisi.
 * WhatsApp numarası uluslararası biçimde, yalnız rakam (ör. 905xxxxxxxxx).
 * Boş bırakılırsa WhatsApp butonları gösterilmez.
 */
export const WHATSAPP_NUMARASI = ''

export const WHATSAPP_MESAJI = 'Merhaba, DersYap hakkında bilgi almak istiyorum.'

export function whatsappBaglantisi(mesaj = WHATSAPP_MESAJI): string | null {
  if (!WHATSAPP_NUMARASI) return null
  return `https://wa.me/${WHATSAPP_NUMARASI}?text=${encodeURIComponent(mesaj)}`
}
