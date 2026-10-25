import { notFound } from 'next/navigation'
import {
  ArrowLeft,
  CalendarDays,
  GraduationCap,
  Layers,
  Mail,
  MapPin,
  Pencil,
  Phone,
  School,
  UserRound,
} from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { ButtonLink } from '@/components/ui/button-link'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  hasPermission,
  isModuleEnabled,
  requireTenantContext,
  term,
} from '@/lib/auth/tenant-context'
import { hasFeature } from '@/lib/modules/features'
import { createClient } from '@/lib/supabase/server'
import { formatDate, formatPhone } from '@/lib/format'
import { studentStatusMeta } from '@/lib/students'
import { maskTcKimlik } from '@/lib/validation/tc-kimlik'
import { cn } from '@/lib/utils'
import { GUARDIAN_RELATIONSHIPS } from '@/lib/students'
import { OgrenciArsivle } from './ogrenci-arsivle'

function initials(name: string | null): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0]!.charAt(0)
  const last = parts.length > 1 ? parts[parts.length - 1]!.charAt(0) : ''
  return (first + last).toLocaleUpperCase('tr-TR')
}

function iliskiEtiketi(value: string | null): string {
  return GUARDIAN_RELATIONSHIPS.find((r) => r.value === value)?.label ?? 'Veli'
}

/** Etiket + değer satırı; değer yoksa satır gizlenir. */
function Satir({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Mail
  label: string
  value: string | null | undefined
}) {
  if (!value) return null
  return (
    <div className="flex items-start gap-2.5 text-sm">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div>
        <div className="text-xs text-muted-foreground">{label}</div>
        <div>{value}</div>
      </div>
    </div>
  )
}

export default async function OgrenciDetayPage({
  params,
}: PageProps<'/[tenant]/ogrenciler/[ogrenciId]'>) {
  const { tenant: slug, ogrenciId } = await params
  const context = await requireTenantContext(slug)

  if (!hasPermission(context, 'students.student.read')) {
    notFound()
  }

  const supabase = await createClient()

  const { data: student } = await supabase
    .from('students')
    .select('*')
    .eq('id', ogrenciId)
    .eq('tenant_id', context.tenant.id)
    .is('deleted_at', null)
    .single()

  if (!student) {
    notFound()
  }

  const canEdit = hasPermission(context, 'students.student.update')
  const canDelete = hasPermission(context, 'students.student.delete')
  const veliler = hasFeature(context, 'students.guardians')
  const canReadGuardian = veliler && hasPermission(context, 'students.guardian.read')
  const gruplar = isModuleEnabled(context, 'academics')
  const kimlik = hasFeature(context, 'students.identity')
  const okulBilgisi = hasFeature(context, 'students.school_info')
  const adres = hasFeature(context, 'students.address')
  const studentTerm = term(context, 'student', 'Öğrenci')
  const meta = studentStatusMeta(student.status)

  // Veliler ve aktif grup kayıtları paralel çekilir.
  const [guardiansRes, enrollmentsRes] = await Promise.all([
    canReadGuardian
      ? supabase
          .from('student_guardians')
          .select(
            'relationship, is_primary, is_financially_responsible, guardians(id, full_name, phone, email)',
          )
          .eq('student_id', ogrenciId)
      : Promise.resolve({ data: [] as never[] }),
    gruplar
      ? supabase
          .from('enrollments')
          .select('id, status, enrolled_at, class_groups(id, name, courses(name))')
          .eq('student_id', ogrenciId)
          .eq('status', 'active')
          .order('enrolled_at', { ascending: false })
      : Promise.resolve({ data: [] as never[] }),
  ])

  const guardians = (guardiansRes.data ?? []) as Array<{
    relationship: string
    is_primary: boolean
    is_financially_responsible: boolean
    guardians: { id: string; full_name: string; phone: string | null; email: string | null } | null
  }>
  const enrollments = (enrollmentsRes.data ?? []) as Array<{
    id: string
    enrolled_at: string
    class_groups: { id: string; name: string; courses: { name: string } | null } | null
  }>

  const groupTerm = term(context, 'class_group', 'Grup')

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      {/* Başlık */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <ButtonLink
            href={`/${slug}/ogrenciler`}
            variant="ghost"
            size="icon-sm"
            aria-label="Listeye dön"
          >
            <ArrowLeft className="size-4" />
          </ButtonLink>
          <Avatar className="size-12 shadow-sm ring-1 ring-foreground/5">
            <AvatarFallback>{initials(student.full_name)}</AvatarFallback>
          </Avatar>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold">{student.full_name}</h1>
              <Badge variant="outline" className={cn('font-medium', meta.className)}>
                {meta.label}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {[
                hasFeature(context, 'students.student_no') && student.student_no,
                okulBilgisi && student.grade_level,
              ].filter(Boolean).join(' · ') ||
                `${studentTerm} kaydı`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {canEdit && (
            <ButtonLink href={`/${slug}/ogrenciler/${ogrenciId}/duzenle`} variant="outline" size="sm">
              <Pencil className="size-4" />
              Düzenle
            </ButtonLink>
          )}
          {canDelete && (
            <OgrenciArsivle
              tenantSlug={slug}
              ogrenciId={ogrenciId}
              ogrenciAdi={student.full_name ?? ''}
            />
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Sol: bilgiler */}
        <div className="flex flex-col gap-5 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">İletişim ve eğitim</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Satir icon={Phone} label="Telefon" value={formatPhone(student.phone)} />
              <Satir icon={Mail} label="E-posta" value={student.email} />
              {okulBilgisi && (
                <>
                  <Satir icon={School} label="Okul" value={student.school_name} />
                  <Satir icon={GraduationCap} label="Sınıf / seviye" value={student.grade_level} />
                </>
              )}
              {adres && (
                <Satir
                  icon={MapPin}
                  label="Adres"
                  value={[student.address, student.district, student.city].filter(Boolean).join(', ') || null}
                />
              )}
              {kimlik && (
                <Satir icon={CalendarDays} label="Doğum tarihi" value={formatDate(student.birth_date)} />
              )}
              {kimlik && student.national_id && (
                <Satir icon={UserRound} label="T.C. Kimlik No" value={maskTcKimlik(student.national_id)} />
              )}
              <Satir icon={CalendarDays} label="Kayıt tarihi" value={formatDate(student.enrolled_at)} />
            </CardContent>
          </Card>

          {student.notes && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Notlar</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm text-muted-foreground">{student.notes}</p>
              </CardContent>
            </Card>
          )}

          {gruplar && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Kayıtlı {groupTerm.toLocaleLowerCase('tr-TR')}lar</CardTitle>
              </CardHeader>
              <CardContent>
                {enrollments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Henüz bir {groupTerm.toLocaleLowerCase('tr-TR')}a kayıtlı değil.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {enrollments.map((e) => (
                      <li
                        key={e.id}
                        className="flex items-center justify-between gap-3 rounded-lg border p-3"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-8 items-center justify-center rounded-md bg-primary/10 text-primary-accent ring-1 ring-primary/10">
                            <Layers className="size-4" />
                          </span>
                          <div>
                            <div className="text-sm font-medium">
                              {e.class_groups?.name ?? '—'}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {e.class_groups?.courses?.name ?? ''}
                            </div>
                          </div>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {formatDate(e.enrolled_at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sağ: veliler */}
        {veliler && (
          <div className="flex flex-col gap-5">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Veliler</CardTitle>
              </CardHeader>
              <CardContent>
                {!canReadGuardian ? (
                  <p className="text-sm text-muted-foreground">
                    Veli bilgilerini görme yetkiniz yok.
                  </p>
                ) : guardians.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Veli eklenmemiş.</p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {guardians.map((g, i) => (
                      <li key={g.guardians?.id ?? i} className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">
                            {g.guardians?.full_name ?? '—'}
                          </span>
                          {g.is_primary && (
                            <Badge variant="outline" className="border-primary/20 bg-primary/15 text-primary-accent text-[0.65rem]">
                              Birincil
                            </Badge>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {iliskiEtiketi(g.relationship)}
                          {g.is_financially_responsible ? ' · Ücretten sorumlu' : ''}
                        </span>
                        {g.guardians?.phone && (
                          <a
                            href={`tel:${g.guardians.phone}`}
                            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
                          >
                            <Phone className="size-3.5" />
                            {formatPhone(g.guardians.phone)}
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}
