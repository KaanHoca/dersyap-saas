import Link from 'next/link'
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
import { formatCurrency, formatDate, formatPhone } from '@/lib/format'
import type { DersHesabi } from '@/lib/ders-hesabi'
import { studentStatusMeta } from '@/lib/students'
import { maskTcKimlik } from '@/lib/validation/tc-kimlik'
import { cn } from '@/lib/utils'
import { GUARDIAN_RELATIONSHIPS } from '@/lib/students'
import { ATTENDANCE_STATUS, type AttendanceStatus } from '@/lib/attendance'
import { formatSessionTime, istanbulDateKey, weekdayShort } from '@/lib/schedule'
import { ozelAlanlariGetir, ozelDegerleriOku, ozelDegerMetni } from '../ozel-alanlar'
import { OgrenciArsivle } from './ogrenci-arsivle'
import { DersHesabiDialog } from '../../paketler/ders-basi/ders-hesabi-dialog'
import { DURUM_ETIKETLERI as MESAJ_DURUMLARI, OLAY_ETIKETLERI } from '../../mesajlar/etiketler'
import { DURUM_ETIKETLERI as ESER_DURUMLARI } from '../../gelisim/ortak'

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

  const bireyselOzellik = gruplar && hasFeature(context, 'academics.private_lessons')
  // Haftalık çizelgede boş saate yerleştirme (bireysel ders oluşturur).
  const yerlestirilebilir =
    bireyselOzellik &&
    isModuleEnabled(context, 'scheduling') &&
    hasPermission(context, 'scheduling.session.manage') &&
    hasPermission(context, 'academics.enrollment.manage')
  const paketler = isModuleEnabled(context, 'lesson_packages') && hasPermission(context, 'lesson_packages.package.read')
  const gelisim = isModuleEnabled(context, 'music_progress') && hasPermission(context, 'music_progress.record.read')
  const kiralama = isModuleEnabled(context, 'instrument_rental') && hasPermission(context, 'instrument_rental.instrument.read')
  const dersler = isModuleEnabled(context, 'scheduling') && hasPermission(context, 'scheduling.session.read')
  const mesajlar = isModuleEnabled(context, 'communication') && hasPermission(context, 'communication.message.send')
  // Ders başı ücret: yapılan, ödenen ve peşin dersler (sözleşmesiz).
  const dersHesabi =
    isModuleEnabled(context, 'lesson_packages') &&
    hasFeature(context, 'lesson_packages.pay_per_lesson') &&
    isModuleEnabled(context, 'finance') &&
    hasPermission(context, 'finance.payment.read')
  const simdi = new Date().toISOString()

  // Veliler, kayıtlar ve modül kartlarının verisi paralel çekilir.
  const [guardiansRes, enrollmentsRes, ozelAlanlar] = await Promise.all([
    canReadGuardian
      ? supabase
          .from('student_guardians')
          .select(
            'relationship, is_primary, is_financially_responsible, guardians(id, full_name, phone, email)',
          )
          .eq('student_id', ogrenciId)
      : Promise.resolve({ data: [] as never[] }),
    gruplar || dersler
      ? supabase
          .from('enrollments')
          .select('id, status, enrolled_at, class_groups(id, name, group_type, primary_teacher_id, courses(name))')
          .eq('student_id', ogrenciId)
          .eq('tenant_id', context.tenant.id)
          .eq('status', 'active')
          .order('enrolled_at', { ascending: false })
      : Promise.resolve({ data: [] as never[] }),
    ozelAlanlariGetir(supabase, context.tenant.id),
  ])

  const guardians = (guardiansRes.data ?? []) as Array<{
    relationship: string
    is_primary: boolean
    is_financially_responsible: boolean
    guardians: { id: string; full_name: string; phone: string | null; email: string | null } | null
  }>
  const tumKayitlar = (enrollmentsRes.data ?? []) as Array<{
    id: string
    enrolled_at: string
    class_groups: {
      id: string
      name: string
      group_type: string
      primary_teacher_id: string | null
      courses: { name: string } | null
    } | null
  }>
  const enrollments = gruplar
    ? tumKayitlar.filter((e) => !(bireyselOzellik && e.class_groups?.group_type === 'private'))
    : []
  const bireyselKayitlar = bireyselOzellik
    ? tumKayitlar.filter((e) => e.class_groups?.group_type === 'private' && e.class_groups)
    : []
  const grupKimlikleri = tumKayitlar.map((e) => e.class_groups?.id).filter((v): v is string => Boolean(v))
  const ogretmenKimlikleri = [
    ...new Set(bireyselKayitlar.map((e) => e.class_groups?.primary_teacher_id).filter((v): v is string => Boolean(v))),
  ]
  const bireyselKimlikleri = bireyselKayitlar.map((e) => e.class_groups!.id)

  // Modül kartları: her biri kendi modülü/izni açıksa sorgulanır.
  const [
    ogretmenRes, seriRes, sonrakiRes, paketRes, seviyeRes, eserRes, kiraRes, sonDersRes, mesajRes, hesapRes,
  ] = await Promise.all([
    ogretmenKimlikleri.length > 0
      ? supabase.from('staff').select('id, full_name').eq('tenant_id', context.tenant.id).in('id', ogretmenKimlikleri)
      : Promise.resolve({ data: [] as { id: string; full_name: string | null }[] }),
    bireyselKimlikleri.length > 0
      ? supabase
          .from('session_series')
          .select('class_group_id, day_of_week, start_time')
          .eq('tenant_id', context.tenant.id)
          .eq('is_active', true)
          .in('class_group_id', bireyselKimlikleri)
          .order('day_of_week')
          .order('start_time')
      : Promise.resolve({ data: [] as { class_group_id: string; day_of_week: number; start_time: string }[] }),
    bireyselKimlikleri.length > 0
      ? supabase
          .from('sessions')
          .select('class_group_id, starts_at')
          .eq('tenant_id', context.tenant.id)
          .eq('status', 'scheduled')
          .gt('starts_at', simdi)
          .in('class_group_id', bireyselKimlikleri)
          .order('starts_at')
          .limit(50)
      : Promise.resolve({ data: [] as { class_group_id: string; starts_at: string }[] }),
    paketler
      ? supabase.rpc('package_balances', { p_tenant_id: context.tenant.id, p_student_id: ogrenciId })
      : Promise.resolve({ data: null }),
    gelisim
      ? supabase.rpc('student_current_levels', { p_tenant_id: context.tenant.id, p_student_id: ogrenciId })
      : Promise.resolve({ data: null }),
    gelisim
      ? supabase
          .from('student_repertoire')
          .select('id, status, started_on, repertoire_pieces(title, composer)')
          .eq('tenant_id', context.tenant.id)
          .eq('student_id', ogrenciId)
          .order('started_on', { ascending: false })
          .limit(10)
      : Promise.resolve({ data: null }),
    kiralama
      ? supabase
          .from('instrument_rentals')
          .select('id, due_on, starts_on, instruments(name)')
          .eq('tenant_id', context.tenant.id)
          .eq('student_id', ogrenciId)
          .eq('status', 'active')
          .order('starts_on', { ascending: false })
      : Promise.resolve({ data: null }),
    dersler && grupKimlikleri.length > 0
      ? supabase
          .from('sessions')
          .select('id, starts_at, status, is_makeup, topic, class_groups(name), attendance(status, student_id)')
          .eq('tenant_id', context.tenant.id)
          .in('class_group_id', grupKimlikleri)
          .lt('starts_at', simdi)
          .order('starts_at', { ascending: false })
          .limit(10)
      : Promise.resolve({ data: null }),
    mesajlar
      ? supabase
          .from('messages')
          .select('id, status, event_code, announcement_id, created_at')
          .eq('tenant_id', context.tenant.id)
          .eq('student_id', ogrenciId)
          .order('created_at', { ascending: false })
          .limit(10)
      : Promise.resolve({ data: null }),
    dersHesabi
      ? supabase.rpc('lesson_accounts', { p_tenant_id: context.tenant.id, p_student_id: ogrenciId })
      : Promise.resolve({ data: null }),
  ])

  const ogretmenAdi = new Map((ogretmenRes.data ?? []).map((t) => [t.id, t.full_name ?? '—']))
  const seriler = seriRes.data ?? []
  const sonrakiDers = new Map<string, string>()
  for (const d of sonrakiRes.data ?? []) {
    if (!sonrakiDers.has(d.class_group_id)) sonrakiDers.set(d.class_group_id, d.starts_at)
  }
  const paketListesi = (paketRes.data ?? []).filter((b) => b.effective_status === 'active')
  const seviyeler = seviyeRes.data ?? []
  const eserler = (eserRes.data ?? []) as Array<{
    id: string
    status: string
    repertoire_pieces: { title: string; composer: string | null } | null
  }>
  const kiralamalar = (kiraRes.data ?? []) as Array<{
    id: string
    due_on: string | null
    instruments: { name: string } | null
  }>
  const sonDersler = (sonDersRes.data ?? []) as unknown as Array<{
    id: string
    starts_at: string
    status: string
    is_makeup: boolean
    topic: string | null
    class_groups: { name: string } | null
    attendance: Array<{ status: string; student_id: string }> | null
  }>
  const mesajListesi = mesajRes.data ?? []
  const hesaplar = (hesapRes.data ?? []) as DersHesabi[]
  const ozelDegerler = ozelDegerleriOku(student.custom_fields)
  const ozelSatirlar = ozelAlanlar
    .map((a) => ({ alan: a, metin: ozelDegerMetni(a, ozelDegerler[a.field_key]) }))
    .filter((x) => x.metin !== null)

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


          {ozelSatirlar.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Özel alanlar</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                {ozelSatirlar.map(({ alan, metin }) => (
                  <div key={alan.id} className="text-sm">
                    <div className="text-xs text-muted-foreground">{alan.label}</div>
                    <div className="whitespace-pre-wrap">{metin}</div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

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
                        className="flex items-center justify-between gap-3 rounded-lg p-3 shadow-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-8 items-center justify-center rounded-md bg-primary/10 text-primary-accent ring-1 ring-primary/10">
                            <Layers className="size-4" />
                          </span>
                          <div>
                            <div className="flex items-center gap-1.5 text-sm font-medium">
                              {e.class_groups?.name ?? '—'}
                              {e.class_groups?.group_type === 'private' && (
                                <Badge variant="outline" className="text-[0.65rem]">Bireysel</Badge>
                              )}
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

          {bireyselOzellik && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle className="text-base">Bireysel dersler</CardTitle>
                {yerlestirilebilir && (
                  <ButtonLink href={`/${slug}/cizelge?ogrenci=${ogrenciId}`} variant="outline" size="sm">
                    <CalendarDays className="size-4" />
                    Derse yerleştir
                  </ButtonLink>
                )}
              </CardHeader>
              <CardContent>
                {bireyselKayitlar.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aktif bireysel ders kaydı yok.</p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {bireyselKayitlar.map((e) => {
                      const g = e.class_groups!
                      const saatler = seriler
                        .filter((x) => x.class_group_id === g.id)
                        .map((x) => `${weekdayShort(x.day_of_week)} ${x.start_time.slice(0, 5)}`)
                        .join(', ')
                      const sonraki = sonrakiDers.get(g.id)
                      return (
                        <li key={e.id} className="rounded-lg p-3 shadow-xs">
                          <div className="flex items-center justify-between gap-3">
                            <Link href={`/${slug}/bireysel/${g.id}`} className="text-sm font-medium hover:underline">
                              {g.name}
                            </Link>
                            <span className="text-xs text-muted-foreground">
                              {g.primary_teacher_id ? (ogretmenAdi.get(g.primary_teacher_id) ?? '—') : 'Öğretmen atanmamış'}
                            </span>
                          </div>
                          <div className="mt-1 text-xs text-muted-foreground">
                            Haftalık: {saatler || 'program yok'}
                            {' · '}
                            Sonraki ders: {sonraki ? `${formatDate(sonraki)} ${formatSessionTime(sonraki)}` : 'planlı ders yok'}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}

          {dersler && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Son dersler ve devam</CardTitle>
              </CardHeader>
              <CardContent>
                {sonDersler.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Geçmiş ders yok.</p>
                ) : (
                  <ul className="flex flex-col gap-1.5">
                    {sonDersler.map((d) => {
                      const yoklama = d.attendance?.find((a) => a.student_id === ogrenciId)
                      const meta = yoklama ? ATTENDANCE_STATUS[yoklama.status as AttendanceStatus] : null
                      return (
                        <li key={d.id}>
                          <Link
                            href={`/${slug}/takvim/${d.id}`}
                            className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-muted/50"
                          >
                            <span className="min-w-0 truncate">
                              <span className="text-muted-foreground">
                                {formatDate(d.starts_at)} {formatSessionTime(d.starts_at)}
                              </span>
                              {' · '}
                              {d.class_groups?.name ?? '—'}
                            </span>
                            <span className="flex shrink-0 items-center gap-1.5">
                              {d.is_makeup && <Badge variant="outline" className="text-[0.65rem]">Telafi</Badge>}
                              {d.status === 'cancelled' && <Badge variant="outline" className="text-[0.65rem]">İptal</Badge>}
                              {d.status === 'postponed' && <Badge variant="outline" className="text-[0.65rem]">Ertelendi</Badge>}
                              {d.status !== 'cancelled' && (
                                meta ? (
                                  <span className={cn('text-xs font-medium', meta.className)}>{meta.label}</span>
                                ) : (
                                  <span className="text-xs text-muted-foreground">Yoklama yok</span>
                                )
                              )}
                            </span>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}

          {mesajlar && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Mesajlar</CardTitle>
              </CardHeader>
              <CardContent>
                {mesajListesi.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Bu {studentTerm.toLocaleLowerCase('tr-TR')} için mesaj yok.</p>
                ) : (
                  <ul className="flex flex-col gap-1.5">
                    {mesajListesi.map((m) => (
                      <li key={m.id} className="flex items-center justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate">
                          {m.event_code ? (OLAY_ETIKETLERI[m.event_code] ?? m.event_code) : m.announcement_id ? 'Duyuru' : 'Mesaj'}
                          <span className="text-muted-foreground">
                            {' · '}{formatDate(m.created_at)}
                          </span>
                        </span>
                        <Badge variant="outline" className="shrink-0 text-[0.65rem]">
                          {MESAJ_DURUMLARI[m.status] ?? m.status}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sağ: veliler */}
        <div className="flex flex-col gap-5">
          {veliler && (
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
          )}

          {dersHesabi && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Ders ödemeleri</CardTitle>
              </CardHeader>
              <CardContent>
                {hesaplar.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Ders başı ücretli dersi yok.</p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {hesaplar.map((h) => (
                      <li key={h.class_group_id} className="flex flex-col gap-1.5 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">{h.group_name}</span>
                          <span className="text-xs text-muted-foreground">
                            {h.fee !== null ? `ders başı ${formatCurrency(h.fee, context.tenant.currency)}` : 'ücret tanımsız'}
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {h.lessons_done} ders yapıldı · {h.lessons_paid} ders ödendi
                        </div>
                        {h.unpaid_count > 0 ? (
                          <div className="text-xs font-medium text-rose-600 dark:text-rose-400">
                            {h.unpaid_count} ders ödenmedi
                            {Number(h.unpaid_amount) > 0 ? ` · ${formatCurrency(h.unpaid_amount, context.tenant.currency)}` : ''}
                          </div>
                        ) : h.prepaid_count > 0 ? (
                          <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                            {h.prepaid_count} ders peşin ödenmiş
                          </div>
                        ) : (
                          <div className="text-xs text-muted-foreground">Borç yok</div>
                        )}
                        <div>
                          <DersHesabiDialog
                            tenantSlug={slug}
                            ogrenciId={ogrenciId}
                            grupId={h.class_group_id}
                            baslik={`${student.full_name} · ${h.group_name}`}
                            currency={context.tenant.currency}
                            today={istanbulDateKey(new Date())}
                            canPay={hasPermission(context, 'finance.payment.create')}
                            canDelete={hasPermission(context, 'finance.payment.delete')}
                            paymentDetails={hasFeature(context, 'finance.payment_details')}
                            label={hasPermission(context, 'finance.payment.create') ? 'Ödeme al' : 'Hesabı gör'}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}

          {paketler && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Paketler</CardTitle>
              </CardHeader>
              <CardContent>
                {paketListesi.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aktif paket yok.</p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {paketListesi.map((b) => (
                      <li key={b.id} className="text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">{b.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {b.remaining} / {b.lesson_count} ders kaldı
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {b.expires_on
                            ? `Son kullanma: ${formatDate(b.expires_on)}${b.days_left !== null ? ` (${b.days_left} gün)` : ''}`
                            : 'Süresiz'}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <Link href={`/${slug}/paketler`} className="mt-3 inline-block text-xs text-primary-accent hover:underline">
                  Tüm paketler
                </Link>
              </CardContent>
            </Card>
          )}

          {gelisim && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Gelişim</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {seviyeler.length === 0 && eserler.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Henüz gelişim kaydı yok.</p>
                ) : (
                  <>
                    {seviyeler.length > 0 && (
                      <ul className="flex flex-col gap-1.5">
                        {seviyeler.map((l) => (
                          <li key={`${l.subject_id}-${l.level_id}`} className="flex items-center justify-between gap-2 text-sm">
                            <span>{l.subject_name}</span>
                            <Badge variant="outline" className="text-[0.65rem]">{l.level_name}</Badge>
                          </li>
                        ))}
                      </ul>
                    )}
                    {eserler.length > 0 && (
                      <ul className="flex flex-col gap-1.5 border-t pt-3">
                        {eserler.map((e) => (
                          <li key={e.id} className="flex items-center justify-between gap-2 text-sm">
                            <span className="min-w-0 truncate">{e.repertoire_pieces?.title ?? '—'}</span>
                            <span className="shrink-0 text-xs text-muted-foreground">
                              {ESER_DURUMLARI[e.status] ?? e.status}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
                <Link href={`/${slug}/gelisim`} className="inline-block text-xs text-primary-accent hover:underline">
                  Gelişim ekranı
                </Link>
              </CardContent>
            </Card>
          )}

          {kiralama && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Enstrüman kiralama</CardTitle>
              </CardHeader>
              <CardContent>
                {kiralamalar.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aktif kiralama yok.</p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {kiralamalar.map((k) => (
                      <li key={k.id} className="flex items-center justify-between gap-2 text-sm">
                        <span>{k.instruments?.name ?? '—'}</span>
                        <span className="text-xs text-muted-foreground">
                          {k.due_on ? `İade: ${formatDate(k.due_on)}` : 'Süresiz'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
