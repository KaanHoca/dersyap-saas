import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Phone, Plus, UserRound, Users } from 'lucide-react'

import { ButtonLink } from '@/components/ui/button-link'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  hasPermission,
  isModuleEnabled,
  requireTenantContext,
  term,
} from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatPhone } from '@/lib/format'
import { studentStatusMeta } from '@/lib/students'
import { cn } from '@/lib/utils'
import { OgrenciArama } from './ogrenci-arama'

const PER_PAGE = 25

type StudentRow = {
  id: string
  student_no: string | null
  full_name: string
  phone: string | null
  status: string
  grade_level: string | null
  branch_name: string | null
  guardian_name: string | null
  guardian_phone: string | null
  group_count: number
  total_count: number
}

/** Ad-soyad baş harfleri. Türkçe için toLocaleUpperCase('tr') şart. */
function initials(name: string | null): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0]!.charAt(0)
  const last = parts.length > 1 ? parts[parts.length - 1]!.charAt(0) : ''
  return (first + last).toLocaleUpperCase('tr-TR')
}

export default async function OgrencilerPage({
  params,
  searchParams,
}: PageProps<'/[tenant]/ogrenciler'>) {
  const { tenant: slug } = await params
  const sp = await searchParams
  const context = await requireTenantContext(slug)

  // Öğrenci modülü kapalıysa ya da okuma yetkisi yoksa bu ekran yok sayılır.
  if (!hasPermission(context, 'students.student.read')) {
    notFound()
  }

  const veliler = hasFeature(context, 'students.guardians')
  const gruplar = isModuleEnabled(context, 'academics')
  const ogrenciNo = hasFeature(context, 'students.student_no')
  const okulBilgisi = hasFeature(context, 'students.school_info')

  const query = typeof sp.q === 'string' ? sp.q : ''
  const status = typeof sp.durum === 'string' ? sp.durum : ''
  const page = Math.max(1, Number(sp.sayfa) || 1)

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('search_students', {
    p_tenant_id: context.tenant.id,
    // null yerine undefined: üretilen RPC tipleri null kabul etmiyor, argümanı
    // atlamak SQL'deki default null ile aynı sonucu verir.
    p_query: query || undefined,
    p_status: status || undefined,
    p_branch_id: undefined,
    p_limit: PER_PAGE,
    p_offset: (page - 1) * PER_PAGE,
  })

  const rows = (data ?? []) as StudentRow[]
  const total = rows[0]?.total_count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE))
  const canCreate = hasPermission(context, 'students.student.create')
  const studentTerm = term(context, 'student', 'Öğrenci')

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{studentTerm}ler</h1>
          <p className="text-sm text-muted-foreground">
            {total > 0
              ? `${total} kayıt`
              : 'Henüz kayıt yok'}
          </p>
        </div>
        {canCreate && (
          <ButtonLink href={`/${slug}/ogrenciler/yeni`}>
            <Plus className="size-4" />
            Yeni {studentTerm}
          </ButtonLink>
        )}
      </div>

      <OgrenciArama initialQuery={query} initialStatus={status} />

      {error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          Liste yüklenemedi. Lütfen sayfayı yenileyin.
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          hasFilter={Boolean(query || status)}
          canCreate={canCreate}
          slug={slug}
          studentTerm={studentTerm}
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-lg border shadow-xs">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead>{studentTerm}</TableHead>
                  {veliler && <TableHead className="hidden md:table-cell">Veli</TableHead>}
                  <TableHead className="hidden lg:table-cell">İletişim</TableHead>
                  {gruplar && <TableHead className="hidden sm:table-cell text-center">Grup</TableHead>}
                  <TableHead className="text-right">Durum</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((s) => {
                  const telefon = s.phone ?? (veliler ? s.guardian_phone : null)
                  const meta = studentStatusMeta(s.status)
                  return (
                    <TableRow key={s.id} className="group">
                      <TableCell>
                        <Link
                          href={`/${slug}/ogrenciler/${s.id}`}
                          className="flex items-center gap-3"
                        >
                          <Avatar className="size-9">
                            <AvatarFallback className="text-xs">
                              {initials(s.full_name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="font-medium group-hover:text-primary-accent">
                              {s.full_name}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {[ogrenciNo && s.student_no, okulBilgisi && s.grade_level, s.branch_name]
                                .filter(Boolean)
                                .join(' · ') || '—'}
                            </div>
                          </div>
                        </Link>
                      </TableCell>
                      {veliler && (
                        <TableCell className="hidden md:table-cell">
                          {s.guardian_name ? (
                            <div className="flex items-center gap-1.5 text-sm">
                              <UserRound className="size-3.5 text-muted-foreground" />
                              {s.guardian_name}
                            </div>
                          ) : (
                            <span className="text-sm text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      )}
                      <TableCell className="hidden lg:table-cell">
                        {telefon ? (
                          <a
                            href={`tel:${telefon}`}
                            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
                          >
                            <Phone className="size-3.5" />
                            {formatPhone(telefon)}
                          </a>
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      {gruplar && (
                        <TableCell className="hidden sm:table-cell text-center tabular-nums">
                          {s.group_count > 0 ? (
                            <span className="inline-flex items-center gap-1 text-sm">
                              <Users className="size-3.5 text-muted-foreground" />
                              {s.group_count}
                            </span>
                          ) : (
                            <span className="text-sm text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      )}
                      <TableCell className="text-right">
                        <Badge variant="outline" className={cn('font-medium', meta.className)}>
                          {meta.label}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <Sayfalama
              slug={slug}
              page={page}
              totalPages={totalPages}
              query={query}
              status={status}
            />
          )}
        </>
      )}
    </div>
  )
}

function EmptyState({
  hasFilter,
  canCreate,
  slug,
  studentTerm,
}: {
  hasFilter: boolean
  canCreate: boolean
  slug: string
  studentTerm: string
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
        <Users className="size-6 text-muted-foreground" />
      </span>
      {hasFilter ? (
        <>
          <p className="font-medium">Sonuç bulunamadı</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Arama veya filtreyle eşleşen kayıt yok. Farklı bir arama deneyin.
          </p>
        </>
      ) : (
        <>
          <p className="font-medium">Henüz {studentTerm.toLocaleLowerCase('tr-TR')} yok</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            İlk kaydı ekleyerek başlayın. İsim, veli ve iletişim bilgileriyle
            hızlıca kayıt oluşturabilirsiniz.
          </p>
          {canCreate && (
            <ButtonLink href={`/${slug}/ogrenciler/yeni`} className="mt-1">
              <Plus className="size-4" />
              Yeni {studentTerm}
            </ButtonLink>
          )}
        </>
      )}
    </div>
  )
}

function Sayfalama({
  slug,
  page,
  totalPages,
  query,
  status,
}: {
  slug: string
  page: number
  totalPages: number
  query: string
  status: string
}) {
  const href = (p: number) => {
    const params = new URLSearchParams()
    if (query) params.set('q', query)
    if (status) params.set('durum', status)
    if (p > 1) params.set('sayfa', String(p))
    const qs = params.toString()
    return `/${slug}/ogrenciler${qs ? `?${qs}` : ''}`
  }

  return (
    <div className="flex items-center justify-between">
      <p className="text-sm text-muted-foreground">
        Sayfa {page} / {totalPages}
      </p>
      <div className="flex gap-2">
        <ButtonLink
          href={href(page - 1)}
          variant="outline"
          size="sm"
          className={cn(page <= 1 && 'pointer-events-none opacity-50')}
          aria-disabled={page <= 1}
        >
          Önceki
        </ButtonLink>
        <ButtonLink
          href={href(page + 1)}
          variant="outline"
          size="sm"
          className={cn(page >= totalPages && 'pointer-events-none opacity-50')}
          aria-disabled={page >= totalPages}
        >
          Sonraki
        </ButtonLink>
      </div>
    </div>
  )
}
