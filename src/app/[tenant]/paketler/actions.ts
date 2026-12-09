'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, isModuleEnabled, requireModuleContext } from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'

export type PaketFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
  /** Satışta ücret sözleşmesi açıldıysa kimliği. */
  contractId?: string
}

type Sonuc = { error?: string; success?: boolean }

const YETKI_YOK = 'Bu işlem için yetkiniz yok.'

const bosNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)
const num = (v: unknown) => {
  if (typeof v !== 'string' || v.trim() === '') return undefined
  const n = Number(v.replace(',', '.'))
  return Number.isFinite(n) ? n : v
}
const bosNum = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : num(v))

function fieldErrors(e: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const i of e.issues) {
    const f = i.path[0]
    if (typeof f === 'string' && !out[f]) out[f] = i.message
  }
  return out
}

/** RPC hatası: P0001/22023 mesajları Türkçe ve gösterilebilir; gerisi ham gösterilmez. */
function rpcHata(error: { code?: string; message: string }, varsayilan: string): string {
  if (error.code === '42501' || error.code === 'PGRST301') return YETKI_YOK
  if (error.code === 'P0001' || error.code === '22023') return error.message
  return varsayilan
}

// ── Paket şablonu ───────────────────────────────────────────────────────────

const sablonSchema = z.object({
  name: z.string().trim().min(1, 'Ad gerekli.').max(120),
  subjectId: z.preprocess(bosNull, z.uuid().nullable()),
  lessonCount: z.preprocess(num, z.number({ message: 'Ders sayısı gerekli.' }).int().min(1, 'En az 1 ders.').max(500, 'En fazla 500 ders.')),
  sessionMinutes: z.preprocess(bosNum, z.number().int().min(5, 'En az 5 dakika.').max(600, 'En fazla 600 dakika.').nullable()),
  price: z.preprocess(num, z.number({ message: 'Fiyat gerekli.' }).min(0, 'Fiyat 0 veya üzeri olmalı.')),
  validityDays: z.preprocess(bosNum, z.number().int().min(1, 'En az 1 gün.').max(3650, 'En fazla 3650 gün.').nullable()),
})

function sablonParse(fd: FormData) {
  return sablonSchema.safeParse({
    name: fd.get('name'),
    subjectId: fd.get('subjectId'),
    lessonCount: fd.get('lessonCount'),
    sessionMinutes: fd.get('sessionMinutes'),
    price: fd.get('price'),
    validityDays: fd.get('validityDays'),
  })
}

export async function sablonEkle(tenantSlug: string, _p: PaketFormState, fd: FormData): Promise<PaketFormState> {
  const parsed = sablonParse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const context = await requireModuleContext(tenantSlug, 'lesson_packages')
  if (!hasPermission(context, 'lesson_packages.package.manage')) return { error: YETKI_YOK }
  const d = parsed.data
  const supabase = await createClient()
  const { error } = await supabase.from('package_templates').insert({
    tenant_id: context.tenant.id,
    name: d.name,
    subject_id: d.subjectId,
    lesson_count: d.lessonCount,
    session_minutes: d.sessionMinutes,
    price: d.price,
    // Süre alanı yalnızca son kullanma özelliği açıkken yazılır.
    validity_days: hasFeature(context, 'lesson_packages.expiry') ? d.validityDays : null,
  })
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: YETKI_YOK }
    return { error: 'Şablon eklenemedi.' }
  }
  revalidatePath(`/${tenantSlug}/paketler`)
  return { success: true }
}

export async function sablonGuncelle(tenantSlug: string, sablonId: string, _p: PaketFormState, fd: FormData): Promise<PaketFormState> {
  const parsed = sablonParse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const context = await requireModuleContext(tenantSlug, 'lesson_packages')
  if (!hasPermission(context, 'lesson_packages.package.manage')) return { error: YETKI_YOK }
  const d = parsed.data
  const row = {
    name: d.name,
    subject_id: d.subjectId,
    lesson_count: d.lessonCount,
    session_minutes: d.sessionMinutes,
    price: d.price,
    // Özellik kapalıyken mevcut değere dokunulmaz.
    ...(hasFeature(context, 'lesson_packages.expiry') ? { validity_days: d.validityDays } : {}),
  }
  const supabase = await createClient()
  const { error } = await supabase.from('package_templates').update(row)
    .eq('id', sablonId).eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Şablon güncellenemedi.' }
  revalidatePath(`/${tenantSlug}/paketler`)
  return { success: true }
}

export async function sablonDurumDegistir(tenantSlug: string, sablonId: string, aktif: boolean): Promise<Sonuc> {
  const context = await requireModuleContext(tenantSlug, 'lesson_packages')
  if (!hasPermission(context, 'lesson_packages.package.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()
  const { error } = await supabase.from('package_templates').update({ is_active: aktif })
    .eq('id', sablonId).eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Şablon güncellenemedi.' }
  revalidatePath(`/${tenantSlug}/paketler`)
  return { success: true }
}

// ── Paket satışı ────────────────────────────────────────────────────────────

const satisSchema = z.object({
  studentId: z.uuid({ message: 'Öğrenci seçin.' }),
  classGroupId: z.preprocess(bosNull, z.uuid().nullable()),
  templateId: z.preprocess(bosNull, z.uuid().nullable()),
  name: z.string().trim().min(1, 'Paket adı gerekli.').max(120),
  lessonCount: z.preprocess(num, z.number({ message: 'Ders sayısı gerekli.' }).int().min(1, 'En az 1 ders.').max(500, 'En fazla 500 ders.')),
  price: z.preprocess(num, z.number({ message: 'Fiyat gerekli.' }).min(0, 'Fiyat 0 veya üzeri olmalı.')),
  startsOn: z.iso.date({ message: 'Başlangıç tarihi gerekli.' }),
  expiresOn: z.preprocess(bosNull, z.iso.date({ message: 'Son kullanma tarihi geçersiz.' }).nullable()),
  createContract: z.boolean(),
  discountAmount: z.preprocess(bosNum, z.number().min(0, 'İndirim 0 veya üzeri olmalı.').nullable()),
  installmentCount: z.preprocess(bosNum, z.number().int().min(1, 'En az 1 taksit.').max(60, 'En fazla 60 taksit.').nullable()),
  firstDueDate: z.preprocess(bosNull, z.iso.date({ message: 'İlk vade tarihi geçersiz.' }).nullable()),
  notes: z.preprocess(bosNull, z.string().trim().max(1000).nullable()),
})

export async function paketSat(tenantSlug: string, _p: PaketFormState, fd: FormData): Promise<PaketFormState> {
  const context = await requireModuleContext(tenantSlug, 'lesson_packages')
  if (!hasPermission(context, 'lesson_packages.package.manage')) return { error: YETKI_YOK }

  const parsed = satisSchema.safeParse({
    studentId: fd.get('studentId'),
    classGroupId: fd.get('classGroupId'),
    templateId: fd.get('templateId'),
    name: fd.get('name'),
    lessonCount: fd.get('lessonCount'),
    price: fd.get('price'),
    startsOn: fd.get('startsOn'),
    expiresOn: fd.get('expiresOn'),
    createContract: fd.get('createContract') === 'on',
    discountAmount: fd.get('discountAmount'),
    installmentCount: fd.get('installmentCount'),
    firstDueDate: fd.get('firstDueDate'),
    notes: fd.get('notes'),
  })
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const d = parsed.data

  const expiryOn = hasFeature(context, 'lesson_packages.expiry')
  const expiresOn = expiryOn ? d.expiresOn : null
  if (expiresOn && expiresOn < d.startsOn) {
    return { error: 'Formu kontrol edin.', fieldErrors: { expiresOn: 'Son kullanma, başlangıçtan önce olamaz.' } }
  }

  // Sözleşme yalnızca finans modülü açık ve yetki varsa açılır.
  const sozlesmeYapilabilir = isModuleEnabled(context, 'finance') && hasPermission(context, 'finance.contract.manage')
  const createContract = d.createContract && sozlesmeYapilabilir
  if (d.createContract && !sozlesmeYapilabilir) return { error: 'Ücret sözleşmesi açmak için yetkiniz yok.' }

  const discounts = hasFeature(context, 'finance.discounts')
  const installments = hasFeature(context, 'finance.installments')
  const discount = createContract && discounts ? d.discountAmount ?? 0 : 0
  if (createContract) {
    if (discount > d.price) {
      return { error: 'Formu kontrol edin.', fieldErrors: { discountAmount: 'İndirim fiyattan büyük olamaz.' } }
    }
    if (!d.firstDueDate) {
      return { error: 'Formu kontrol edin.', fieldErrors: { firstDueDate: 'İlk vade tarihi gerekli.' } }
    }
  }

  const supabase = await createClient()
  const { data: packageId, error } = await supabase.rpc('sell_package', {
    p_student_id: d.studentId,
    p_name: d.name,
    p_lesson_count: d.lessonCount,
    p_price: d.price,
    p_starts_on: d.startsOn,
    p_expires_on: expiresOn ?? undefined,
    p_class_group_id: d.classGroupId ?? undefined,
    p_template_id: d.templateId ?? undefined,
    p_create_contract: createContract,
    p_discount_amount: discount,
    p_installment_count: createContract && installments ? d.installmentCount ?? 1 : 1,
    p_first_due_date: createContract ? d.firstDueDate ?? undefined : undefined,
    p_notes: d.notes ?? undefined,
  })
  if (error) return { error: rpcHata(error, 'Paket satılamadı.') }

  let contractId: string | undefined
  if (createContract && packageId) {
    const { data } = await supabase.from('student_packages').select('contract_id')
      .eq('id', packageId).eq('tenant_id', context.tenant.id).maybeSingle()
    contractId = data?.contract_id ?? undefined
  }
  revalidatePath(`/${tenantSlug}/paketler`)
  return { success: true, contractId }
}

export type OgrenciDersi = { id: string; name: string; type: string }

/** Satış formunda öğrencinin aktif kayıtlı olduğu bireysel/grup dersleri. */
export async function ogrenciDersleri(tenantSlug: string, studentId: string): Promise<{ error?: string; dersler: OgrenciDersi[] }> {
  if (!z.uuid().safeParse(studentId).success) return { dersler: [] }
  const context = await requireModuleContext(tenantSlug, 'lesson_packages')
  if (!hasPermission(context, 'lesson_packages.package.manage')) return { error: YETKI_YOK, dersler: [] }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('enrollments')
    .select('class_group_id, class_groups(id, name, group_type, deleted_at)')
    .eq('tenant_id', context.tenant.id)
    .eq('student_id', studentId)
    .eq('status', 'active')
  if (error) return { error: 'Dersler yüklenemedi.', dersler: [] }
  type Row = { class_groups: { id: string; name: string; group_type: string; deleted_at: string | null } | null }
  const dersler = ((data ?? []) as unknown as Row[])
    .map((r) => r.class_groups)
    .filter((g): g is NonNullable<Row['class_groups']> => g !== null && g.deleted_at === null)
    .map((g) => ({ id: g.id, name: g.name, type: g.group_type }))
    .sort((a, b) => a.name.localeCompare(b.name, 'tr-TR'))
  return { dersler }
}

// ── Hak defteri ─────────────────────────────────────────────────────────────

const duzeltSchema = z.object({
  packageId: z.uuid(),
  quantity: z.number().int().min(-500).max(500).refine((n) => n !== 0, 'Adet 0 olamaz.'),
  note: z.string().trim().min(1, 'Gerekçe zorunlu.').max(500),
})

/** Elle hak düzeltmesi: quantity + hak düşer, − iade/ekleme. */
export async function hakDuzelt(tenantSlug: string, packageId: string, quantity: number, note: string): Promise<Sonuc> {
  const parsed = duzeltSchema.safeParse({ packageId, quantity, note })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Formu kontrol edin.' }
  const context = await requireModuleContext(tenantSlug, 'lesson_packages')
  if (!hasPermission(context, 'lesson_packages.package.manage')) return { error: YETKI_YOK }
  if (!hasFeature(context, 'lesson_packages.manual_adjustment')) return { error: 'Elle hak düzeltmesi bu kurumda kapalı.' }
  const supabase = await createClient()
  const { data: paket } = await supabase.from('student_packages').select('student_id, status')
    .eq('id', parsed.data.packageId).eq('tenant_id', context.tenant.id).maybeSingle()
  if (!paket) return { error: 'Paket bulunamadı.' }
  if (paket.status === 'cancelled') return { error: 'İptal edilmiş pakette düzeltme yapılamaz.' }
  const { error } = await supabase.from('package_usages').insert({
    tenant_id: context.tenant.id,
    student_package_id: parsed.data.packageId,
    student_id: paket.student_id,
    reason: 'manual',
    quantity: parsed.data.quantity,
    note: parsed.data.note,
  })
  if (error) return { error: rpcHata(error, 'Hak düzeltilemedi.') }
  revalidatePath(`/${tenantSlug}/paketler`)
  return { success: true }
}

export type Hareket = {
  id: string
  created_at: string
  reason: string
  quantity: number
  note: string | null
  session_starts_at: string | null
}

export async function paketHareketleri(tenantSlug: string, packageId: string): Promise<{ error?: string; hareketler: Hareket[] }> {
  if (!z.uuid().safeParse(packageId).success) return { hareketler: [] }
  const context = await requireModuleContext(tenantSlug, 'lesson_packages')
  if (!hasPermission(context, 'lesson_packages.package.read')) return { error: YETKI_YOK, hareketler: [] }
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('package_usages')
    .select('id, created_at, reason, quantity, note, sessions(starts_at)')
    .eq('tenant_id', context.tenant.id)
    .eq('student_package_id', packageId)
    .order('created_at', { ascending: false })
  if (error) return { error: 'Hareketler yüklenemedi.', hareketler: [] }
  type Row = {
    id: string; created_at: string; reason: string; quantity: number; note: string | null
    sessions: { starts_at: string } | null
  }
  const hareketler = ((data ?? []) as unknown as Row[]).map((r) => ({
    id: r.id,
    created_at: r.created_at,
    reason: r.reason,
    quantity: r.quantity,
    note: r.note,
    session_starts_at: r.sessions?.starts_at ?? null,
  }))
  return { hareketler }
}

export async function paketIptal(tenantSlug: string, packageId: string): Promise<Sonuc> {
  const context = await requireModuleContext(tenantSlug, 'lesson_packages')
  if (!hasPermission(context, 'lesson_packages.package.manage')) return { error: YETKI_YOK }
  const supabase = await createClient()
  const { error } = await supabase.from('student_packages').update({ status: 'cancelled' })
    .eq('id', packageId).eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Paket iptal edilemedi.' }
  revalidatePath(`/${tenantSlug}/paketler`)
  return { success: true }
}
