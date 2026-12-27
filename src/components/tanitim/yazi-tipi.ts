import { Manrope } from 'next/font/google'

/**
 * Tanıtım sayfasının yazı tipi (başlık ve metin): geometrik, temiz Manrope.
 * Uygulama ekranları (panel) Geist ile kalır. Değişken yazı tipi: 200–800 ağırlık.
 */
export const baslikYaziTipi = Manrope({
  variable: '--font-tanitim',
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
})
