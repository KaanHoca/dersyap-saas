import type { TenantContext } from '@/lib/auth/types'
import { hasFeature } from '@/lib/modules/features'
import { calismaSaatleri, calismaSaatleriEtkisi } from './calisma-saatleri'
import { muzikKursu } from './sektorler/muzik-kursu'
import { bosEtki, type Cevaplar, type SektorSihirbazi } from './tanim'

export * from './tanim'

/** Sektör kodu → sihirbaz. Kaydı olmayan sektörler GENEL'i kullanır. */
const SIHIRBAZLAR: Record<string, SektorSihirbazi> = {
  music_school: muzikKursu,
}

/** Kendi soruları olmayan sektörler: çalışma saatleri + ilk veri adımları. */
const GENEL: SektorSihirbazi = {
  ihtiyaclar: [calismaSaatleri],
  etki: (c) => {
    const e = bosEtki()
    calismaSaatleriEtkisi(c, e)
    return e
  },
  oneriler: { branslar: [], derslikler: [], paketler: [] },
}

export function sihirbazFor(tenantType: string): SektorSihirbazi {
  return SIHIRBAZLAR[tenantType] ?? GENEL
}

export type VeriAdimi = 'branslar' | 'derslikler' | 'ogretmenler' | 'ucretler'

/** Veri adımlarının ve bitişin kimlikleri; ihtiyaç sayfaları bunları kullanamaz. */
const AYRILMIS_KIMLIKLER = new Set<string>(['branslar', 'derslikler', 'ogretmenler', 'ucretler', 'bitti'])

export type Adim =
  | { id: string; tur: 'ihtiyac'; baslik: string }
  | { id: VeriAdimi; tur: 'veri'; baslik: string }
  | { id: 'bitti'; tur: 'bitti'; baslik: string }

/**
 * Sihirbaz adımları: ihtiyaç sayfaları + kurumda açık modüllere göre ilk veri
 * adımları + bitiş. Terimler kurum terminolojisinden gelir (ör. "Bölümler").
 */
export function adimlar(context: TenantContext): Adim[] {
  const s = sihirbazFor(context.tenant.tenant_type)
  const t = context.terminology
  const acik = (m: string) => context.modules.some((x) => x.code === m)
  // Aynı kimlik iki adımda olursa geçişler yanlış adıma gider; tanım hatasını hemen yakala.
  const cakisan = s.ihtiyaclar.find((p) => AYRILMIS_KIMLIKLER.has(p.id))
  if (cakisan) throw new Error(`Kurulum sayfası kimliği ayrılmış bir adımla çakışıyor: ${cakisan.id}`)
  const out: Adim[] = s.ihtiyaclar.map((p) => ({ id: p.id, tur: 'ihtiyac' as const, baslik: p.baslik }))

  if (acik('academics') && hasFeature(context, 'academics.subjects')) {
    out.push({ id: 'branslar', tur: 'veri', baslik: cogul(t.subject ?? 'Branş') })
  }
  if (acik('academics') && hasFeature(context, 'academics.classrooms')) {
    out.push({ id: 'derslikler', tur: 'veri', baslik: cogul(t.classroom ?? 'Derslik') })
  }
  if (acik('hr')) out.push({ id: 'ogretmenler', tur: 'veri', baslik: 'Öğretmenler' })
  if (acik('lesson_packages') || hasFeature(context, 'academics.course_fee')) {
    out.push({ id: 'ucretler', tur: 'veri', baslik: 'Ücretler' })
  }
  out.push({ id: 'bitti', tur: 'bitti', baslik: 'Hazır' })
  return out
}

/** "Oda/Stüdyo" → "Odalar/Stüdyolar"; Türkçe ünlü uyumuyla -lar/-ler. */
export function cogul(kelime: string): string {
  return kelime
    .split('/')
    .map((k) => {
      const parca = k.trim()
      const unluler = parca.toLocaleLowerCase('tr-TR').match(/[aıoueiöü]/g)
      const son = unluler?.[unluler.length - 1]
      return parca + (son && 'aıou'.includes(son) ? 'lar' : 'ler')
    })
    .join('/')
}

/** Kayıtlı cevaplar, yoksa soruların öntanımlıları (ekranda başlangıç değeri). */
export function baslangicCevaplari(tenantType: string, kayitli: Cevaplar): Cevaplar {
  const out: Cevaplar = {}
  for (const sayfa of sihirbazFor(tenantType).ihtiyaclar) {
    for (const soru of sayfa.sorular) {
      const v = kayitli[soru.id]
      // Soru türü değişmişse (ör. tek → çoklu) ya da seçenek kalkmışsa eski cevap gösterilmez.
      const gecerli = new Set(soru.secenekler.map((o) => o.value))
      const uygun =
        soru.tur === 'tek'
          ? typeof v === 'string' && gecerli.has(v)
          : Array.isArray(v) && v.every((x) => gecerli.has(x))
      out[soru.id] = uygun ? v! : soru.varsayilan
    }
  }
  return out
}
