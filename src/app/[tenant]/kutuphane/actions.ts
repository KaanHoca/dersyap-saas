'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { hasPermission, requireModuleContext } from '@/lib/auth/tenant-context'
import type { TenantContext } from '@/lib/auth/types'
import { hasFeature, ozellikKolonlari } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { istanbulDateKey } from '@/lib/schedule'
import { moduleSetting } from '@/lib/modules/settings'

export type KitapFormState = {
  error?: string
  fieldErrors?: Record<string, string>
  success?: boolean
}

const emptyNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v)

const schema = z.object({
  title: z.string().trim().min(1, 'Başlık gerekli.').max(200),
  author: z.preprocess(emptyNull, z.string().trim().max(160).nullable()),
  isbn: z.preprocess(emptyNull, z.string().trim().max(20).nullable()),
  category: z.preprocess(emptyNull, z.string().trim().max(80).nullable()),
  totalCopies: z.coerce.number().int().min(1, 'En az 1 kopya.').max(9999),
  notes: z.preprocess(emptyNull, z.string().trim().max(1000).nullable()),
})

function parse(fd: FormData) {
  return schema.safeParse({
    title: fd.get('title'),
    author: fd.get('author'),
    isbn: fd.get('isbn'),
    category: fd.get('category'),
    totalCopies: fd.get('totalCopies'),
    notes: fd.get('notes'),
  })
}

function fieldErrors(e: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const i of e.issues) {
    const f = i.path[0]
    if (typeof f === 'string' && !out[f]) out[f] = i.message
  }
  return out
}

/** Katalog ayrıntıları kapalıyken category/isbn yazılmaz; gizli veri korunur. */
function toRow(context: TenantContext, d: z.infer<typeof schema>) {
  return ozellikKolonlari(context, {
    title: d.title,
    author: d.author,
    isbn: d.isbn,
    category: d.category,
    total_copies: d.totalCopies,
    notes: d.notes,
  }, {
    'library.catalog_details': ['isbn', 'category'],
  })
}

const loanSchema = z.object({
  bookId: z.uuid(),
  studentId: z.uuid({ message: 'Öğrenci seçin.' }),
  dueAt: z.preprocess(emptyNull, z.iso.date({ message: 'Son teslim tarihi geçersiz.' }).nullable()),
})

export async function kitapEkle(tenantSlug: string, _p: KitapFormState, fd: FormData): Promise<KitapFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const context = await requireModuleContext(tenantSlug, 'library')
  if (!hasPermission(context, 'library.book.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('library_books').insert({
    tenant_id: context.tenant.id,
    branch_id: context.membership.branch_id,
    ...toRow(context, parsed.data),
  })
  if (error) {
    if (error.code === '42501' || error.code === 'PGRST301') return { error: 'Bu işlem için yetkiniz yok.' }
    return { error: 'Kitap eklenemedi.' }
  }
  revalidatePath(`/${tenantSlug}/kutuphane`)
  return { success: true }
}

export async function kitapGuncelle(tenantSlug: string, kitapId: string, _p: KitapFormState, fd: FormData): Promise<KitapFormState> {
  const parsed = parse(fd)
  if (!parsed.success) return { error: 'Formu kontrol edin.', fieldErrors: fieldErrors(parsed.error) }
  const context = await requireModuleContext(tenantSlug, 'library')
  if (!hasPermission(context, 'library.book.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('library_books').update(toRow(context, parsed.data))
    .eq('id', kitapId).eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Kitap güncellenemedi.' }
  revalidatePath(`/${tenantSlug}/kutuphane`)
  return { success: true }
}

export async function kitapSil(tenantSlug: string, kitapId: string): Promise<{ error?: string; success?: boolean }> {
  const context = await requireModuleContext(tenantSlug, 'library')
  if (!hasPermission(context, 'library.book.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('library_books').update({ deleted_at: new Date().toISOString() })
    .eq('id', kitapId).eq('tenant_id', context.tenant.id)
  if (error) return { error: 'Kitap silinemedi.' }
  revalidatePath(`/${tenantSlug}/kutuphane`)
  return { success: true }
}

export async function oduncVer(
  tenantSlug: string,
  bookId: string,
  studentId: string,
  dueAt: string | null,
): Promise<{ error?: string; success?: boolean }> {
  const parsed = loanSchema.safeParse({ bookId, studentId, dueAt })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Formu kontrol edin.' }
  const d = parsed.data

  const context = await requireModuleContext(tenantSlug, 'library')
  if (!hasPermission(context, 'library.loan.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()

  // Müsait kopya var mı
  const [{ data: book }, { count: active }] = await Promise.all([
    supabase.from('library_books').select('total_copies')
      .eq('id', d.bookId).eq('tenant_id', context.tenant.id).is('deleted_at', null).single(),
    supabase.from('library_loans').select('*', { count: 'exact', head: true })
      .eq('tenant_id', context.tenant.id).eq('book_id', d.bookId).eq('status', 'on_loan'),
  ])
  if (!book) return { error: 'Kitap bulunamadı.' }
  if ((active ?? 0) >= book.total_copies) return { error: 'Bu kitabın müsait kopyası yok.' }

  // Öğrenci başına aktif ödünç limiti: yalnızca library.loan_limit açıkken.
  if (hasFeature(context, 'library.loan_limit')) {
    const maxLoans = moduleSetting<number>(context, 'library', 'max_active_loans')
    const { count: studentActive } = await supabase
      .from('library_loans')
      .select('*', { count: 'exact', head: true })
      .eq('tenant_id', context.tenant.id)
      .eq('student_id', d.studentId)
      .eq('status', 'on_loan')
    if ((studentActive ?? 0) >= maxLoans) {
      return { error: `Bir öğrenci aynı anda en fazla ${maxLoans} kitap alabilir.` }
    }
  }

  const { error } = await supabase.from('library_loans').insert({
    tenant_id: context.tenant.id,
    book_id: d.bookId,
    student_id: d.studentId,
    loaned_at: istanbulDateKey(new Date()),
    due_at: d.dueAt,
    status: 'on_loan',
  })
  if (error) return { error: 'Ödünç kaydı oluşturulamadı.' }
  revalidatePath(`/${tenantSlug}/kutuphane`)
  return { success: true }
}

export async function iadeAl(tenantSlug: string, loanId: string): Promise<{ error?: string; success?: boolean }> {
  const context = await requireModuleContext(tenantSlug, 'library')
  if (!hasPermission(context, 'library.loan.manage')) return { error: 'Bu işlem için yetkiniz yok.' }
  const supabase = await createClient()
  const { error } = await supabase.from('library_loans')
    .update({ status: 'returned', returned_at: istanbulDateKey(new Date()) })
    .eq('id', loanId).eq('tenant_id', context.tenant.id)
  if (error) return { error: 'İade alınamadı.' }
  revalidatePath(`/${tenantSlug}/kutuphane`)
  return { success: true }
}
