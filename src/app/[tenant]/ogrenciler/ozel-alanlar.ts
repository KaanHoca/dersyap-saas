import { z } from 'zod'

import type { createClient } from '@/lib/supabase/server'

/** Öğrenci için tanımlı bir ek alan (custom_field_definitions satırı). */
export type OzelAlan = {
  id: string
  field_key: string
  label: string
  field_type: string
  options: string[]
  help_text: string | null
  is_required: boolean
  sort_order: number
}

export const ALAN_TIPLERI: { value: string; label: string }[] = [
  { value: 'text', label: 'Kısa metin' },
  { value: 'textarea', label: 'Uzun metin' },
  { value: 'number', label: 'Sayı' },
  { value: 'date', label: 'Tarih' },
  { value: 'boolean', label: 'Evet / Hayır' },
  { value: 'select', label: 'Tek seçim' },
  { value: 'multiselect', label: 'Çoklu seçim' },
  { value: 'phone', label: 'Telefon' },
  { value: 'email', label: 'E-posta' },
]

/** Form alan adı öneki: özel alanlar sabit alanlarla çakışmasın. */
export const OZEL_ONEK = 'ozel_'

/** jsonb seçenek dizisini güvenle string[]'e çevirir. */
export function secenekleriOku(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((v): v is string => typeof v === 'string')
}

/** Kurumun etkin öğrenci ek alanlarını sıra ile getirir. */
export async function ozelAlanlariGetir(
  supabase: Awaited<ReturnType<typeof createClient>>,
  tenantId: string,
  yalnizEtkin = true,
): Promise<OzelAlan[]> {
  let query = supabase
    .from('custom_field_definitions')
    .select('id, field_key, label, field_type, options, help_text, is_required, sort_order')
    .eq('tenant_id', tenantId)
    .eq('entity_type', 'student')
    .order('sort_order')
    .order('label')
  if (yalnizEtkin) query = query.eq('is_active', true)
  const { data } = await query
  return (data ?? []).map((r) => ({ ...r, options: secenekleriOku(r.options) }))
}

/** custom_fields jsonb'sini düz nesne olarak döndürür. */
export function ozelDegerleriOku(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

/** Bir değeri ekranda gösterilecek metne çevirir; boşsa null. */
export function ozelDegerMetni(alan: OzelAlan, value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null
  switch (alan.field_type) {
    case 'boolean':
      return value === true ? 'Evet' : 'Hayır'
    case 'multiselect':
      return Array.isArray(value) && value.length > 0 ? value.join(', ') : null
    case 'date': {
      const [y, m, d] = String(value).split('-')
      return y && m && d ? `${d}.${m}.${y}` : String(value)
    }
    default:
      return String(value)
  }
}

/**
 * Form verisinden etkin alanların değerlerini okur ve doğrular.
 * Tanımsız (ya da pasif) alanların mevcut değerlerine dokunmaz: `mevcut`
 * üzerine yalnızca gönderilen etkin alanlar birleştirilir. Boş değer anahtarı
 * kaldırır.
 */
export function ozelDegerleriniBirlestir(
  alanlar: OzelAlan[],
  formData: FormData,
  mevcut: Record<string, unknown>,
): { values: Record<string, unknown>; errors: Record<string, string> } {
  const values: Record<string, unknown> = { ...mevcut }
  const errors: Record<string, string> = {}

  for (const alan of alanlar) {
    const ad = OZEL_ONEK + alan.field_key
    const hata = (m: string) => {
      errors[ad] = m
    }
    const zorunlu = 'Bu alan zorunlu.'
    let deger: unknown = null

    switch (alan.field_type) {
      case 'boolean': {
        const isaretli = formData.get(ad) === 'on'
        if (alan.is_required && !isaretli) hata(zorunlu)
        deger = isaretli
        break
      }
      case 'multiselect': {
        const secilen = formData
          .getAll(ad)
          .filter((v): v is string => typeof v === 'string' && alan.options.includes(v))
        if (alan.is_required && secilen.length === 0) hata(zorunlu)
        deger = secilen.length > 0 ? secilen : null
        break
      }
      default: {
        const ham = formData.get(ad)
        const metin = typeof ham === 'string' ? ham.trim() : ''
        if (metin === '') {
          if (alan.is_required) hata(zorunlu)
          deger = null
          break
        }
        if (alan.field_type === 'number') {
          const sayi = Number(metin.replace(',', '.'))
          if (!Number.isFinite(sayi)) hata('Geçerli bir sayı girin.')
          else deger = sayi
        } else if (alan.field_type === 'date') {
          if (!z.iso.date().safeParse(metin).success) hata('Geçerli bir tarih girin.')
          else deger = metin
        } else if (alan.field_type === 'email') {
          if (!z.email().safeParse(metin).success) hata('Geçerli bir e-posta adresi girin.')
          else deger = metin
        } else if (alan.field_type === 'select') {
          if (!alan.options.includes(metin)) hata('Geçersiz seçim.')
          else deger = metin
        } else if (metin.length > (alan.field_type === 'textarea' ? 2000 : 300)) {
          hata('Değer çok uzun.')
        } else {
          deger = metin
        }
      }
    }

    if (deger === null) delete values[alan.field_key]
    else values[alan.field_key] = deger
  }

  return { values, errors }
}
