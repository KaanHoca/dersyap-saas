import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ChevronLeft, ChevronRight, UserPlus, X } from 'lucide-react'

import { ButtonLink } from '@/components/ui/button-link'
import { hasPermission, isModuleEnabled, requireModuleContext, term } from '@/lib/auth/tenant-context'
import {
  CALISMA_GUNLERI,
  saatNo,
  saatSatirlari,
  type CizelgeDersi,
  type CizelgeGunu,
} from '@/lib/cizelge'
import { formatDate } from '@/lib/format'
import { hasFeature } from '@/lib/modules/features'
import { gunleriAyikla, moduleSetting } from '@/lib/modules/settings'
import { gecerliTatiller, type GecerliTatil } from '@/lib/tatiller'
import {
  buildWeek,
  formatTime,
  istanbulDateKey,
  istanbulTimeKey,
  isoWeekdayOfKey,
  weekRangeLabel,
  weekdayLabel,
} from '@/lib/schedule'
import { createClient } from '@/lib/supabase/server'
import { cn } from '@/lib/utils'
import { sihirbazSecenekleri } from '../bireysel/secenekler'
import { CizelgeIzgarasi } from './cizelge-izgarasi'

export const metadata: Metadata = { title: 'Haftalık Çizelge' }

type Grup = {
  id: string
  name: string
  group_type: string
  status: string
  deleted_at: string | null
  courses: { subject_id: string | null; subjects: { name: string; color: string | null } | null } | null
  enrollments: { status: string; students: { id: string; full_name: string | null } | null }[]
}
type Seri = {
  id: string
  day_of_week: number
  start_time: string
  end_time: string
  valid_from: string
  valid_until: string | null
  classroom_id: string | null
  classrooms: { name: string } | null
  class_groups: Grup | null
}
type Ders = {
  id: string
  starts_at: string
  ends_at: string
  status: string
  is_makeup: boolean
  classroom_id: string | null
  classrooms: { name: string } | null
  class_groups: Grup | null
}

const GRUP_SECIMI =
  'id, name, group_type, status, deleted_at, ' +
  'courses!class_groups_course_id_fkey(subject_id, subjects!courses_subject_id_fkey(name, color)), ' +
  'enrollments!enrollments_class_group_id_fkey(status, students!enrollments_student_id_fkey(id, full_name))'

const str = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined)
const tarihMi = (v: string | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v)
const uuidMi = (v: string | undefined): v is string => !!v && /^[0-9a-f-]{36}$/i.test(v)

/** En sık geçen değer (varsayılan bölüm/oda önerisi için). */
function enSik(list: (string | null | undefined)[]): string {
  const say = new Map<string, number>()
  for (const v of list) if (v) say.set(v, (say.get(v) ?? 0) + 1)
  return [...say.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
}

export default async function CizelgePage({ params, searchParams }: PageProps<'/[tenant]/cizelge'>) {
  const { tenant: slug } = await params
  const sp = await searchParams
  const context = await requireModuleContext(slug, 'scheduling')
  if (!hasPermission(context, 'scheduling.session.read')) notFound()

  const tid = context.tenant.id
  const supabase = await createClient()
  const canManage = hasPermission(context, 'scheduling.session.manage')
  // Boş saate ders eklemek bireysel ders akışını kullanır.
  const canPlace =
    canManage &&
    isModuleEnabled(context, 'academics') &&
    hasFeature(context, 'academics.private_lessons') &&
    hasPermission(context, 'academics.enrollment.manage')
  const bugun = istanbulDateKey(new Date())

  const [ogretmenRes, benRes, sayimRes] = await Promise.all([
    supabase.from('staff').select('id, full_name, off_days').eq('tenant_id', tid).eq('staff_type', 'teacher')
      .eq('status', 'active').is('deleted_at', null).order('full_name'),
    supabase.from('staff').select('id').eq('tenant_id', tid).eq('membership_id', context.membership.id)
      .is('deleted_at', null).maybeSingle(),
    supabase.from('session_series').select('teacher_id').eq('tenant_id', tid).eq('is_active', true)
      .or(`valid_until.is.null,valid_until.gte.${bugun}`),
  ])
  const benimId = benRes.data?.id ?? null
  // Program yönetemeyen öğretmen yalnız kendi çizelgesini görür.
  const yalnizKendi = !canManage && !!benimId
  const tumOgretmenler = (ogretmenRes.data ?? []).map((t) => ({ id: t.id, ad: t.full_name ?? '—', izin: t.off_days ?? [] }))
  const ogretmenler = yalnizKendi ? tumOgretmenler.filter((t) => t.id === benimId) : tumOgretmenler
  const dersSayisi = new Map<string, number>()
  for (const s of sayimRes.data ?? []) {
    if (s.teacher_id) dersSayisi.set(s.teacher_id, (dersSayisi.get(s.teacher_id) ?? 0) + 1)
  }

  const istenen = str(sp.ogretmen)
  const ogretmen =
    ogretmenler.find((t) => t.id === istenen) ??
    ogretmenler.find((t) => t.id === benimId) ??
    ogretmenler[0] ??
    null

  // Öğrenci kaydından "derse yerleştir" ile gelindiyse
  const ogrenciParam = str(sp.ogrenci)
  const yerlestirilecek = canPlace && uuidMi(ogrenciParam)
    ? (await supabase.from('students').select('id, full_name').eq('tenant_id', tid).eq('id', ogrenciParam)
        .is('deleted_at', null).maybeSingle()).data
    : null

  const haftaParam = str(sp.hafta)
  const haftaGorunumu = tarihMi(haftaParam)
  const hafta = buildWeek(haftaGorunumu ? haftaParam : undefined, new Date())

  const sessionTerm = term(context, 'session', 'Ders')
  const roomTerm = term(context, 'classroom', 'Derslik')

  // URL üretimi: mevcut parametreleri koruyarak değiştirir.
  const href = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries(sp)) if (typeof v === 'string') p.set(k, v)
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) p.delete(k)
      else p.set(k, v)
    }
    const qs = p.toString()
    return `/${slug}/cizelge${qs ? `?${qs}` : ''}`
  }

  const ust = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold">Haftalık Çizelge</h1>
        <p className="text-sm text-muted-foreground">
          {haftaGorunumu
            ? `${weekRangeLabel(hafta)} haftası; iptal ve telafiler işaretli.`
            : yalnizKendi
              ? 'Her hafta tekrarlanan ders programınız.'
              : `Öğretmenlerin her hafta tekrarlanan ${sessionTerm.toLocaleLowerCase('tr-TR')} programı.`}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg p-0.5 neu-inset-sm">
          <Link
            href={href({ hafta: null })}
            className={cn('rounded-md px-2.5 py-1 text-sm transition-all', !haftaGorunumu ? 'bg-card font-medium shadow-xs' : 'text-muted-foreground hover:text-foreground')}
          >
            Sabit program
          </Link>
          <Link
            href={href({ hafta: bugun })}
            className={cn('rounded-md px-2.5 py-1 text-sm transition-all', haftaGorunumu ? 'bg-card font-medium shadow-xs' : 'text-muted-foreground hover:text-foreground')}
          >
            Hafta hafta
          </Link>
        </div>
        {haftaGorunumu && (
          <>
            <ButtonLink href={href({ hafta: hafta.prevKey })} variant="outline" size="icon-sm" aria-label="Önceki hafta">
              <ChevronLeft className="size-4" />
            </ButtonLink>
            <ButtonLink href={href({ hafta: bugun })} variant="outline" size="sm">Bu hafta</ButtonLink>
            <ButtonLink href={href({ hafta: hafta.nextKey })} variant="outline" size="icon-sm" aria-label="Sonraki hafta">
              <ChevronRight className="size-4" />
            </ButtonLink>
          </>
        )}
      </div>
    </div>
  )

  if (!ogretmen) {
    return (
      <div className="flex flex-col gap-5">
        {ust}
        <div className="rounded-lg p-8 text-center text-sm text-muted-foreground neu-inset-sm">
          {yalnizKendi || !canManage
            ? 'Görüntülenecek öğretmen çizelgesi yok.'
            : 'Henüz öğretmen yok. Personel ekranından öğretmen ekleyin; çizelgeleri burada görünür.'}
          {canManage && hasPermission(context, 'hr.staff.manage') && (
            <div className="mt-3">
              <ButtonLink href={`/${slug}/personel`} size="sm" variant="outline">Personel ekranı</ButtonLink>
            </div>
          )}
        </div>
      </div>
    )
  }

  // --- Veriler -----------------------------------------------------------------
  const musaitlikAcik = isModuleEnabled(context, 'hr') && hasFeature(context, 'hr.availability')
  const [seriRes, dersRes, tatilRes, musaitlikRes, secenekler] = await Promise.all([
    supabase.from('session_series')
      .select(`id, day_of_week, start_time, end_time, valid_from, valid_until, classroom_id, ` +
        `classrooms!session_series_classroom_id_fkey(name), class_groups!session_series_class_group_id_fkey(${GRUP_SECIMI})`)
      .eq('tenant_id', tid).eq('teacher_id', ogretmen.id).eq('is_active', true)
      .or(`valid_until.is.null,valid_until.gte.${bugun}`)
      .order('start_time'),
    haftaGorunumu
      ? supabase.from('sessions')
          .select(`id, starts_at, ends_at, status, is_makeup, classroom_id, ` +
            `classrooms!sessions_classroom_id_fkey(name), class_groups!sessions_class_group_id_fkey(${GRUP_SECIMI})`)
          .eq('tenant_id', tid).eq('teacher_id', ogretmen.id)
          .gte('starts_at', hafta.startUtc.toISOString()).lt('starts_at', hafta.endUtc.toISOString())
          .order('starts_at')
      : Promise.resolve({ data: [] }),
    haftaGorunumu
      ? gecerliTatiller(supabase, tid).then((data) => ({ data }))
      : Promise.resolve({ data: [] as GecerliTatil[] }),
    musaitlikAcik
      ? supabase.from('staff_availability').select('day_of_week, start_time, end_time')
          .eq('tenant_id', tid).eq('staff_id', ogretmen.id)
      : Promise.resolve({ data: [] as { day_of_week: number; start_time: string; end_time: string }[] }),
    canPlace ? sihirbazSecenekleri(supabase, context) : Promise.resolve(null),
  ])

  const seriler = ((seriRes.data ?? []) as unknown as Seri[]).filter(
    (s) => s.class_groups && !s.class_groups.deleted_at && s.class_groups.status !== 'cancelled' && s.class_groups.status !== 'completed',
  )
  const dersler = (dersRes.data ?? []) as unknown as Ders[]

  /** Grubun çizelgede görünen adı ve bağlantısı. */
  function grupBilgisi(g: Grup) {
    const aktif = g.enrollments.filter((e) => e.status === 'active' || e.status === 'frozen')
    const ogrenci = aktif[0]?.students
    const bireysel = g.group_type === 'private'
    const baslik = bireysel && ogrenci?.full_name ? ogrenci.full_name : g.name
    let grupHref: string | null = null
    if (canManage) grupHref = bireysel ? `/${slug}/bireysel/${g.id}` : `/${slug}/gruplar/${g.id}`
    else if (bireysel && ogrenci) grupHref = `/${slug}/ogrenciler/${ogrenci.id}`
    return {
      baslik,
      ogrenciId: bireysel ? (ogrenci?.id ?? null) : null,
      bolum: g.courses?.subjects?.name ?? null,
      renk: g.courses?.subjects?.color ?? null,
      grup: !bireysel,
      ogrenciSayisi: aktif.length,
      grupHref,
    }
  }

  let ogeler: CizelgeDersi[]
  if (haftaGorunumu) {
    ogeler = dersler.filter((d) => d.class_groups).map((d) => {
      const g = grupBilgisi(d.class_groups!)
      const durum: CizelgeDersi['durum'] =
        d.status === 'cancelled' || d.status === 'postponed' ? 'iptal'
          : d.is_makeup ? 'telafi'
          : d.status === 'completed' ? 'yapildi'
          : 'normal'
      return {
        key: d.id,
        gun: isoWeekdayOfKey(istanbulDateKey(d.starts_at)),
        bas: istanbulTimeKey(d.starts_at),
        bit: istanbulTimeKey(d.ends_at),
        baslik: g.baslik,
        bolum: g.bolum,
        oda: d.classrooms?.name ?? null,
        renk: g.renk,
        grup: g.grup,
        ogrenciSayisi: g.ogrenciSayisi,
        href: `/${slug}/takvim/${d.id}`,
        not: durum === 'iptal' ? (d.status === 'postponed' ? 'Ertelendi' : 'İptal') : durum === 'telafi' ? 'Telafi' : null,
        durum,
      }
    })
  } else {
    ogeler = seriler.map((s) => {
      const g = grupBilgisi(s.class_groups!)
      const gelecek = s.valid_from > bugun
      return {
        key: s.id,
        gun: s.day_of_week,
        bas: formatTime(s.start_time),
        bit: formatTime(s.end_time),
        baslik: g.baslik,
        bolum: g.bolum,
        oda: s.classrooms?.name ?? null,
        renk: g.renk,
        grup: g.grup,
        ogrenciSayisi: g.ogrenciSayisi,
        href: g.grupHref,
        not: gelecek
          ? `${formatDate(s.valid_from)} itibarıyla`
          : s.valid_until
            ? `${formatDate(s.valid_until)} tarihine kadar`
            : null,
        durum: gelecek ? 'gelecek' : 'normal',
        tasi:
          canPlace && !g.grup && g.ogrenciId
            ? { seriId: s.id, grupId: s.class_groups!.id, ogrenciId: g.ogrenciId, odaId: s.classroom_id, baslangic: s.valid_from }
            : undefined,
      } satisfies CizelgeDersi
    })
  }

  // --- Satır ve sütunlar ------------------------------------------------------
  let bas = saatNo(moduleSetting<string>(context, 'scheduling', 'day_start'), 9)
  let bit = saatNo(moduleSetting<string>(context, 'scheduling', 'day_end'), 21)
  for (const o of ogeler) {
    bas = Math.min(bas, saatNo(o.bas, bas))
    bit = Math.max(bit, saatNo(o.bas, bit) + 1)
  }
  // Haftanın 7 günü hep görünür; kurumun kapalı günü ve öğretmenin sabit
  // izin günü gri kapatılır. Ayarı kaydetmemiş kurumda eski work_days yedektir.
  const zamanAyari = (context.modules.find((m) => m.code === 'scheduling')?.settings ?? {}) as Record<string, unknown>
  const acikGunler = new Set(
    zamanAyari.open_days !== undefined
      ? gunleriAyikla(moduleSetting<string>(context, 'scheduling', 'open_days'))
      : (CALISMA_GUNLERI[String(zamanAyari.work_days)] ?? gunleriAyikla('1,2,3,4,5,6')),
  )
  const izinGunleri = new Set(ogretmen.izin)

  const tatiller = tatilRes.data ?? []
  const gunler: CizelgeGunu[] = [1, 2, 3, 4, 5, 6, 7].map((iso) => {
    const tarih = haftaGorunumu ? (hafta.days[iso - 1]?.key ?? null) : null
    const tatil = tarih
      ? tatiller.find((t) => t.holiday_date === tarih || (t.is_recurring && t.holiday_date.slice(5) === tarih.slice(5)))?.name ?? null
      : null
    const kapali = !acikGunler.has(iso) ? 'kurum' : izinGunleri.has(iso) ? 'izin' : null
    return { iso, ad: weekdayLabel(iso), tarih, tatil, kapali }
  })

  const varsayilanBolum = enSik(seriler.map((s) => s.class_groups?.courses?.subject_id))
  const varsayilanOda = enSik(seriler.map((s) => s.classroom_id))

  return (
    <div className="flex flex-col gap-5">
      {ust}

      {yerlestirilecek && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/[0.05] px-4 py-3 text-sm">
          <span className="flex items-center gap-2">
            <UserPlus className="size-4 text-primary-accent" />
            <span>
              <span className="font-medium">{yerlestirilecek.full_name}</span> için öğretmeni seçin ve çizelgede
              boş bir saate tıklayın.
            </span>
          </span>
          <ButtonLink href={href({ ogrenci: null })} variant="ghost" size="sm">
            <X className="size-4" />
            Vazgeç
          </ButtonLink>
        </div>
      )}

      {ogretmenler.length > 1 && (
        <nav className="-mx-2 flex gap-2.5 overflow-x-auto px-2 pt-1 pb-2" aria-label="Öğretmenler">
          {ogretmenler.map((t) => {
            const secili = t.id === ogretmen.id
            const sayi = dersSayisi.get(t.id) ?? 0
            return (
              <Link
                key={t.id}
                href={href({ ogretmen: t.id })}
                aria-current={secili ? 'page' : undefined}
                className={cn(
                  'flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm transition-all',
                  secili
                    ? 'font-medium text-primary-accent neu-inset-sm'
                    : 'bg-card text-muted-foreground shadow-xs hover:text-foreground active:neu-inset-sm',
                )}
              >
                {t.ad}
                <span
                  className={cn(
                    'min-w-5 rounded-full px-1.5 text-center text-xs tabular-nums',
                    secili ? 'bg-primary/15 text-primary-accent' : 'bg-muted text-muted-foreground',
                  )}
                >
                  {sayi}
                </span>
              </Link>
            )
          })}
        </nav>
      )}

      <CizelgeIzgarasi
        tenantSlug={slug}
        ogretmen={ogretmen}
        gunler={gunler}
        saatler={saatSatirlari(bas, bit)}
        dersler={ogeler}
        musaitlik={(musaitlikRes.data ?? []).map((m) => ({ gun: m.day_of_week, bas: formatTime(m.start_time), bit: formatTime(m.end_time) }))}
        bugun={bugun}
        ekleme={
          canPlace && secenekler
            ? {
                secenekler,
                dersSuresi: moduleSetting<number>(context, 'scheduling', 'lesson_minutes'),
                varsayilanBolum,
                varsayilanOda,
                ogrenciId: yerlestirilecek?.id ?? null,
                yeniOgrenciHref: hasPermission(context, 'students.student.create')
                  ? `/${slug}/ogrenciler/yeni?ogretmen=${ogretmen.id}`
                  : null,
              }
            : null
        }
        roomTerm={roomTerm}
      />

      <p className="text-xs text-muted-foreground">
        {haftaGorunumu
          ? `Bir derse tıklayarak ayrıntısını açabilir; iptal, telafi ve yoklama işlemlerini oradan yapabilirsiniz.`
          : canPlace
            ? `Boş bir saate tıklayarak öğrenciyi her hafta aynı saatte tekrarlanan derse yerleştirin. Saatini kalıcı değiştirmek için dersi tutup boş bir saate sürükleyin; tıklayınca ders sayfası açılır (kaydı bitirme, öğretmen değiştirme).`
            : `Belirli bir haftanın iptal ve telafilerini görmek için “Hafta hafta” görünümüne geçin.`}
      </p>
    </div>
  )
}
