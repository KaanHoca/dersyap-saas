import { Bricolage_Grotesque } from 'next/font/google'

/** Tanıtım sayfasının başlık yazı tipi; uygulama ekranları Geist ile kalır. */
export const baslikYaziTipi = Bricolage_Grotesque({
  variable: '--font-bricolage',
  subsets: ['latin', 'latin-ext'],
  axes: ['opsz', 'wdth'],
  display: 'swap',
})
