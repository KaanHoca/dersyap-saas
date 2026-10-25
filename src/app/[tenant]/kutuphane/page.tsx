import { notFound } from 'next/navigation'
import { BookOpen, Library } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { hasPermission, requireTenantContext } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/format'
import { istanbulDateKey, addDays } from '@/lib/schedule'
import { hasFeature } from '@/lib/modules/features'
import { moduleSetting } from '@/lib/modules/settings'
import { cn } from '@/lib/utils'
import { KitapDialog } from './kitap-dialog'
import { OduncVerDialog, KitapSil, IadeAl } from './kitap-aksiyonlar'

type Book = {
  id: string
  title: string
  author: string | null
  isbn: string | null
  category: string | null
  total_copies: number
  notes: string | null
}
type Loan = {
  id: string
  book_id: string
  student_id: string | null
  loaned_at: string
  due_at: string | null
  status: string
  library_books: { title: string } | null
  students: { full_name: string | null } | null
}

export default async function KutuphanePage({ params }: PageProps<'/[tenant]/kutuphane'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'library.book.read')) notFound()

  const canManageBooks = hasPermission(context, 'library.book.manage')
  const canLoan = hasPermission(context, 'library.loan.manage')
  const showCatalog = hasFeature(context, 'library.catalog_details')

  const supabase = await createClient()
  const [booksRes, loansRes, studentsRes] = await Promise.all([
    supabase.from('library_books').select('id, title, author, isbn, category, total_copies, notes')
      .eq('tenant_id', context.tenant.id).is('deleted_at', null).order('title'),
    supabase.from('library_loans')
      .select('id, book_id, student_id, loaned_at, due_at, status, library_books(title), students(full_name)')
      .eq('tenant_id', context.tenant.id).eq('status', 'on_loan').order('loaned_at', { ascending: false }),
    supabase.from('students').select('id, full_name').eq('tenant_id', context.tenant.id).is('deleted_at', null).order('full_name'),
  ])

  const books = (booksRes.data ?? []) as Book[]
  const activeLoans = (loansRes.data ?? []) as unknown as Loan[]
  const students = (studentsRes.data ?? []).map((s) => ({ id: s.id, full_name: s.full_name ?? '—' }))
  const today = istanbulDateKey(new Date())
  const loanDays = moduleSetting<number>(context, 'library', 'default_loan_days')
  const defaultDueDate = loanDays > 0 ? istanbulDateKey(addDays(new Date(), loanDays)) : ''

  // Kitap başına aktif ödünç sayısı
  const loanCount = new Map<string, number>()
  for (const l of activeLoans) loanCount.set(l.book_id, (loanCount.get(l.book_id) ?? 0) + 1)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Kütüphane</h1>
          <p className="text-sm text-muted-foreground">
            {books.length > 0 ? `${books.length} kitap · ${activeLoans.length} ödünçte` : 'Henüz kitap yok'}
          </p>
        </div>
        {canManageBooks && <KitapDialog tenantSlug={slug} showCatalog={showCatalog} />}
      </div>

      {books.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <Library className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz kitap yok</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Kütüphane envanterinizi oluşturun; öğrencilere ödünç verip iade takibi yapın.
          </p>
          {canManageBooks && <KitapDialog tenantSlug={slug} showCatalog={showCatalog} />}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border shadow-xs">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Kitap</TableHead>
                {showCatalog && <TableHead className="hidden sm:table-cell">Kategori</TableHead>}
                <TableHead className="text-center">Müsait</TableHead>
                {(canLoan || canManageBooks) && <TableHead className="text-right">İşlem</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {books.map((b) => {
                const used = loanCount.get(b.id) ?? 0
                const available = b.total_copies - used
                return (
                  <TableRow key={b.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded bg-muted">
                          <BookOpen className="size-4 text-muted-foreground" />
                        </span>
                        <div className="min-w-0">
                          <div className="font-medium">{b.title}</div>
                          <div className="text-xs text-muted-foreground">{b.author || '—'}</div>
                        </div>
                      </div>
                    </TableCell>
                    {showCatalog && (
                      <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">{b.category || '—'}</TableCell>
                    )}
                    <TableCell className="text-center">
                      <Badge variant="outline" className={cn('tabular-nums', available > 0 ? 'text-emerald-600 dark:text-emerald-400 border-emerald-500/20 bg-emerald-500/10' : 'text-muted-foreground')}>
                        {available} / {b.total_copies}
                      </Badge>
                    </TableCell>
                    {(canLoan || canManageBooks) && (
                      <TableCell>
                        <div className="flex items-center justify-end gap-1.5">
                          {canLoan && <OduncVerDialog tenantSlug={slug} bookId={b.id} students={students} available={available} defaultDueDate={defaultDueDate} />}
                          {canManageBooks && <KitapDialog tenantSlug={slug} kitap={b} trigger="icon" showCatalog={showCatalog} />}
                          {canManageBooks && <KitapSil tenantSlug={slug} kitapId={b.id} />}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Ödünçte olanlar */}
      {activeLoans.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Ödünçte olanlar</CardTitle></CardHeader>
          <CardContent className="flex flex-col divide-y">
            {activeLoans.map((l) => {
              const gecikti = l.due_at && l.due_at < today
              return (
                <div key={l.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{l.library_books?.title ?? '—'}</div>
                    <div className="text-xs text-muted-foreground">
                      {l.students?.full_name ?? '—'} · {formatDate(l.loaned_at)}
                      {l.due_at && (
                        <span className={gecikti ? 'text-rose-600 dark:text-rose-400' : ''}> · son {formatDate(l.due_at)}</span>
                      )}
                    </div>
                  </div>
                  {gecikti && (
                    <Badge variant="outline" className="text-[0.6rem] border-rose-500/20 bg-rose-500/10 text-rose-600 dark:text-rose-400">Gecikti</Badge>
                  )}
                  {canLoan && <IadeAl tenantSlug={slug} loanId={l.id} />}
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
