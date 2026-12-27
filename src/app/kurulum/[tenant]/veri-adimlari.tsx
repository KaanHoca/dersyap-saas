'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Check, Loader2, Plus, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { GunSecici } from '@/components/panel/gun-secici'
import { formatCurrency } from '@/lib/format'
import { weekdayShort } from '@/lib/schedule'
import { cogul } from '@/lib/onboarding'
import { bransEkle, derslikEkle, kayitKaldir, ogretmenEkle, paketEkle, programEkle, standartUcretKaydet } from './actions'
import { AdimAlti, useAdimGecisi, type SihirbazVerisi } from './ortak'

type AdimProps = { veri: SihirbazVerisi; onceki: string | null; sonraki: string | null }
type Sonuc = { error?: string }

/** Boş → null, değilse sayı (virgül ondalık kabul edilir). */
function sayi(v: string): number | null {
  const t = v.trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

/** Eylem çağırıp hatayı bildiren küçük yardımcı. */
function useEylem() {
  const [isPending, startTransition] = useTransition()
  function calistir(fn: () => Promise<Sonuc>, basari?: () => void) {
    startTransition(async () => {
      const r = await fn()
      if (r.error) toast.error(r.error)
      else basari?.()
    })
  }
  return { calistir, isPending }
}

function Cerceve({
  baslik,
  aciklama,
  children,
  veri,
  onceki,
  sonraki,
  bos,
}: AdimProps & { baslik: string; aciklama: string; children: React.ReactNode; bos: boolean }) {
  const { git, isPending } = useAdimGecisi(veri.slug)
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">{baslik}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{aciklama}</p>
      </div>
      {children}
      <AdimAlti
        onceki={onceki ? () => git(onceki) : undefined}
        devam={() => sonraki && git(sonraki)}
        bekliyor={isPending}
        devamEtiketi={bos ? 'Şimdilik atla' : 'Devam'}
        not="Eklediklerinizi sonradan panelden düzenleyebilirsiniz."
      />
    </div>
  )
}

/** Eklenen kayıtların listesi; her satırda kaldır düğmesi. */
function Liste({
  ogeler,
  onKaldir,
  bosMetin,
}: {
  ogeler: { id: string; baslik: string; alt?: string }[]
  onKaldir: (id: string) => void
  bosMetin: string
}) {
  if (!ogeler.length) {
    return <div className="rounded-lg bg-background p-4 text-center text-sm text-muted-foreground neu-inset-sm">{bosMetin}</div>
  }
  return (
    <ul className="divide-y overflow-hidden rounded-lg bg-background shadow-xs">
      {ogeler.map((o) => (
        <li key={o.id} className="flex items-center gap-3 px-3 py-2 text-sm">
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">{o.baslik}</div>
            {o.alt && <div className="truncate text-xs text-muted-foreground">{o.alt}</div>}
          </div>
          <Button variant="ghost" size="icon-sm" aria-label="Kaldır" title="Kaldır" onClick={() => onKaldir(o.id)}>
            <X className="size-4" />
          </Button>
        </li>
      ))}
    </ul>
  )
}

function Oneriler({ oneriler, onSec, disabled }: { oneriler: string[]; onSec: (ad: string) => void; disabled: boolean }) {
  if (!oneriler.length) return null
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs text-muted-foreground">Öneriler — tıklayınca eklenir</span>
      <div className="flex flex-wrap gap-1.5">
        {oneriler.map((o) => (
          <button
            key={o}
            type="button"
            disabled={disabled}
            onClick={() => onSec(o)}
            className="inline-flex items-center gap-1 rounded-full border bg-background px-3 py-1 text-sm transition-colors hover:border-primary/50 disabled:opacity-50"
          >
            <Plus className="size-3.5" />{o}
          </button>
        ))}
      </div>
    </div>
  )
}

const kucuk = (s: string) => s.toLocaleLowerCase('tr-TR')
const BRANS_YOK = '__yok'

// -----------------------------------------------------------------------------

export function BranslarAdimi(props: AdimProps) {
  const { veri } = props
  const { calistir, isPending } = useEylem()
  const [metin, setMetin] = useState('')
  const terim = veri.terimler.brans
  const mevcut = new Set(veri.branslar.map((b) => kucuk(b.name)))

  function ekle(adlar: string[]) {
    calistir(() => bransEkle(veri.slug, adlar), () => setMetin(''))
  }

  return (
    <Cerceve
      {...props}
      baslik={cogul(terim)}
      aciklama={`Ders verdiğiniz ${kucuk(cogul(terim))}. Takvimde dersler bunlara göre renklendirilir, öğretmen ve paketler bunlara bağlanır.`}
      bos={veri.branslar.length === 0}
    >
      <Oneriler
        oneriler={veri.oneriler.branslar.filter((o) => !mevcut.has(kucuk(o)))}
        onSec={(o) => ekle([o])}
        disabled={isPending}
      />
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          ekle(metin.split(','))
        }}
      >
        <Input
          value={metin}
          onChange={(e) => setMetin(e.target.value)}
          placeholder={`${terim} adı (virgülle birden fazla)`}
          aria-label={`${terim} adı`}
        />
        <Button type="submit" variant="outline" disabled={isPending || !metin.trim()}>
          {isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}Ekle
        </Button>
      </form>
      <Liste
        ogeler={veri.branslar.map((b) => ({ id: b.id, baslik: b.name }))}
        onKaldir={(id) => calistir(() => kayitKaldir(veri.slug, 'brans', id))}
        bosMetin={`Henüz ${kucuk(terim)} eklenmedi.`}
      />
    </Cerceve>
  )
}

export function DersliklerAdimi(props: AdimProps) {
  const { veri } = props
  const { calistir, isPending } = useEylem()
  const [f, setF] = useState({ name: '', capacity: '' })
  const terim = veri.terimler.derslik
  const mevcut = new Set(veri.derslikler.map((d) => kucuk(d.name)))

  return (
    <Cerceve
      {...props}
      baslik={cogul(terim)}
      aciklama="Derslerin yapıldığı yerler. Aynı saatte bir odaya iki ders konulmasın diye takvim bunları kullanır."
      bos={veri.derslikler.length === 0}
    >
      <Oneriler
        oneriler={veri.oneriler.derslikler.filter((o) => !mevcut.has(kucuk(o)))}
        onSec={(o) => calistir(() => derslikEkle(veri.slug, { name: o, capacity: null }))}
        disabled={isPending}
      />
      <form
        className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_8rem_auto]"
        onSubmit={(e) => {
          e.preventDefault()
          calistir(
            () => derslikEkle(veri.slug, { name: f.name, capacity: sayi(f.capacity) }),
            () => setF({ name: '', capacity: '' }),
          )
        }}
      >
        <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={`${terim} adı`} aria-label={`${terim} adı`} />
        <Input
          value={f.capacity}
          onChange={(e) => setF({ ...f, capacity: e.target.value })}
          type="number"
          min={1}
          placeholder="Kapasite"
          aria-label="Kapasite"
        />
        <Button type="submit" variant="outline" disabled={isPending || !f.name.trim()}>
          {isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}Ekle
        </Button>
      </form>
      <Liste
        ogeler={veri.derslikler.map((d) => ({ id: d.id, baslik: d.name, alt: d.capacity ? `${d.capacity} kişilik` : undefined }))}
        onKaldir={(id) => calistir(() => kayitKaldir(veri.slug, 'derslik', id))}
        bosMetin={`Henüz ${kucuk(terim)} eklenmedi.`}
      />
    </Cerceve>
  )
}

const ODEME_TURLERI: Record<string, { ad: string; ucret: string; kisa: string }> = {
  per_session: { ad: 'Ders başı', ucret: 'Ders başı ücret (₺)', kisa: 'ders başı' },
  monthly: { ad: 'Aylık maaş', ucret: 'Aylık maaş (₺)', kisa: 'aylık' },
}

type OdemeTuru = 'per_session' | 'monthly'

export function OgretmenlerAdimi(props: AdimProps) {
  const { veri } = props
  const { calistir, isPending } = useEylem()
  const turler = veri.ozellikler.odemeTurleri
  const hakEdis = turler.length > 0
  const bosForm = { firstName: '', lastName: '', phone: '', rate: '', rateType: (turler[0] ?? 'per_session') as OdemeTuru, offDays: [] as number[] }
  const [f, setF] = useState(bosForm)
  const turItems = Object.fromEntries(turler.map((t) => [t, ODEME_TURLERI[t]?.ad ?? t]))

  return (
    <Cerceve
      {...props}
      baslik="Öğretmenler"
      aciklama="Ders verecek öğretmenleri ekleyin. Diğer bilgileri ve giriş hesaplarını sonradan Personel ekranından tamamlayabilirsiniz."
      bos={veri.ogretmenler.length === 0}
    >
      <form
        className="grid gap-3 rounded-lg bg-background p-3 sm:grid-cols-2 shadow-xs"
        onSubmit={(e) => {
          e.preventDefault()
          calistir(
            () =>
              ogretmenEkle(veri.slug, {
                firstName: f.firstName,
                lastName: f.lastName,
                phone: f.phone.trim() || null,
                rate: hakEdis ? sayi(f.rate) : null,
                rateType: f.rateType,
                offDays: f.offDays,
              }),
            () => setF(bosForm),
          )
        }}
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="o-ad">Ad</Label>
          <Input id="o-ad" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="o-soyad">Soyad</Label>
          <Input id="o-soyad" value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="o-tel">Telefon <span className="font-normal text-muted-foreground">(isteğe bağlı)</span></Label>
          <Input id="o-tel" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="05xx xxx xx xx" />
        </div>
        {turler.length > 1 && (
          <div className="flex flex-col gap-1.5">
            <Label>Ödeme türü</Label>
            <Select items={turItems} value={f.rateType} onValueChange={(v) => v && setF({ ...f, rateType: v as OdemeTuru })}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {turler.map((t) => <SelectItem key={t} value={t}>{turItems[t]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}
        {hakEdis && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="o-ucret">
              {ODEME_TURLERI[f.rateType]?.ucret ?? 'Ücret (₺)'} <span className="font-normal text-muted-foreground">(isteğe bağlı)</span>
            </Label>
            <Input id="o-ucret" type="number" inputMode="decimal" min={0} value={f.rate} onChange={(e) => setF({ ...f, rate: e.target.value })} />
          </div>
        )}
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label>Sabit izin günleri <span className="font-normal text-muted-foreground">(isteğe bağlı)</span></Label>
          <GunSecici value={f.offDays} onChange={(g) => setF({ ...f, offDays: g })} ton="izin" aria-label="Sabit izin günleri" />
          <p className="text-xs text-muted-foreground">
            Her hafta çalışmadığı günler; çizelgesinde gri kapanır. Kurumun kapalı günleri zaten herkes için izinlidir.
          </p>
        </div>
        <Button type="submit" variant="outline" className="sm:col-span-2 sm:justify-self-end" disabled={isPending || !f.firstName.trim() || !f.lastName.trim()}>
          {isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}Öğretmen ekle
        </Button>
      </form>
      <Liste
        ogeler={veri.ogretmenler.map((o) => ({
          id: o.id,
          baslik: o.ad,
          alt:
            [
              o.telefon,
              o.izinGunleri.length > 0 ? `İzin: ${o.izinGunleri.map((g) => weekdayShort(g)).join(', ')}` : null,
              o.ucret != null
                ? `${formatCurrency(Number(o.ucret), 'TRY')}${o.ucretTuru && ODEME_TURLERI[o.ucretTuru] ? ` (${ODEME_TURLERI[o.ucretTuru].kisa})` : ''}`
                : null,
            ]
              .filter(Boolean)
              .join(' · ') || undefined,
        }))}
        onKaldir={(id) => calistir(() => kayitKaldir(veri.slug, 'ogretmen', id))}
        bosMetin="Henüz öğretmen eklenmedi."
      />
    </Cerceve>
  )
}

export function UcretlerAdimi(props: AdimProps) {
  const { veri } = props
  const { calistir, isPending } = useEylem()
  const bosPaket = { name: '', lessonCount: '', sessionMinutes: '45', price: '' }
  const bosProgram = { name: '', subjectId: BRANS_YOK, sessionMinutes: '45', fee: '' }
  const [p, setP] = useState(bosPaket)
  const [g, setG] = useState(bosProgram)
  const ozl = veri.ozellikler
  const bos = veri.paketler.length === 0 && veri.programlar.length === 0 && veri.standartUcret === null
  const [ucret, setUcret] = useState(veri.standartUcret != null ? String(veri.standartUcret) : '')
  const bransItems: Record<string, string> = Object.fromEntries([[BRANS_YOK, 'Seçilmedi'], ...veri.branslar.map((b) => [b.id, b.name])])

  return (
    <Cerceve
      {...props}
      baslik="Ücretler"
      aciklama={
        ozl.dersBasi && !ozl.paketler && !ozl.programUcreti
          ? 'Ders başı ücretinizi girin; yapılan her ders bu tutarla öğrencinin hesabına yazılır.'
          : 'Sattığınız paketleri ve ücretleri tanımlayın. Öğrenci kaydederken bunlardan seçeceksiniz.'
      }
      bos={bos}
    >
      {ozl.dersBasi && (
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="text-sm font-medium">Ders ücretiniz ne kadar?</h2>
            <p className="text-xs text-muted-foreground">
              Bir dersin standart ücreti. Yapılan her ders bu tutarla hesaba yazılır; farklı ücretli bir ders olursa
              ders eklerken o derse özel ücret girebilirsiniz.
            </p>
          </div>
          <form
            className="grid gap-2 rounded-lg bg-background p-3 sm:grid-cols-[12rem_auto] sm:items-end sm:justify-start shadow-xs"
            onSubmit={(e) => {
              e.preventDefault()
              calistir(() => standartUcretKaydet(veri.slug, sayi(ucret)), () => toast.success('Ders ücreti kaydedildi.'))
            }}
          >
            <Alan etiket="Ders başı ücret (₺)">
              <Input type="number" inputMode="decimal" min={0} value={ucret} onChange={(e) => setUcret(e.target.value)} placeholder="Ör. 800" />
            </Alan>
            <Button type="submit" variant="outline" disabled={isPending || sayi(ucret) === (veri.standartUcret ?? null)}>
              {isPending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}Kaydet
            </Button>
          </form>
          <p className="text-xs text-muted-foreground">
            {veri.standartUcret != null
              ? `Kayıtlı: ders başı ${formatCurrency(veri.standartUcret, 'TRY')}. Ayarlar → Modüller → Ders paketleri'nden de değiştirebilirsiniz.`
              : 'Henüz kaydedilmedi. Ücret girilmeyen dersler hesaba tutarsız yazılır.'}
          </p>
        </section>
      )}

      {ozl.paketler && (
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="text-sm font-medium">Ders paketleri</h2>
            <p className="text-xs text-muted-foreground">Ör. “8 Derslik Paket”: öğrenci 8 ders hakkı satın alır, her derste bir hak düşer.</p>
          </div>
          {veri.oneriler.paketler.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {veri.oneriler.paketler.map((o) => (
                <button
                  key={o.name}
                  type="button"
                  onClick={() => setP({ name: o.name, lessonCount: String(o.lessonCount), sessionMinutes: String(o.sessionMinutes), price: '' })}
                  className="inline-flex items-center gap-1 rounded-full border bg-background px-3 py-1 text-sm transition-colors hover:border-primary/50"
                >
                  <Plus className="size-3.5" />{o.name}
                </button>
              ))}
            </div>
          )}
          <form
            className="grid gap-2 rounded-lg bg-background p-3 sm:grid-cols-[minmax(0,1fr)_6rem_6rem_8rem_auto] sm:items-end shadow-xs"
            onSubmit={(e) => {
              e.preventDefault()
              calistir(
                () =>
                  paketEkle(veri.slug, {
                    name: p.name,
                    lessonCount: Number(p.lessonCount),
                    sessionMinutes: sayi(p.sessionMinutes),
                    price: sayi(p.price),
                  }),
                () => setP(bosPaket),
              )
            }}
          >
            <Alan etiket="Paket adı"><Input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></Alan>
            <Alan etiket="Ders sayısı"><Input type="number" min={1} value={p.lessonCount} onChange={(e) => setP({ ...p, lessonCount: e.target.value })} /></Alan>
            <Alan etiket="Süre (dk)"><Input type="number" min={5} value={p.sessionMinutes} onChange={(e) => setP({ ...p, sessionMinutes: e.target.value })} /></Alan>
            <Alan etiket="Fiyat (₺)"><Input type="number" inputMode="decimal" min={0} value={p.price} onChange={(e) => setP({ ...p, price: e.target.value })} /></Alan>
            <Button type="submit" variant="outline" disabled={isPending || !p.name.trim() || !p.lessonCount}>
              {isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}Ekle
            </Button>
          </form>
          {ozl.paketSuresi && (
            <p className="text-xs text-muted-foreground">Paketler, seçtiğiniz kullanım süresiyle oluşturulur; süreyi paket bazında Paketler ekranından değiştirebilirsiniz.</p>
          )}
          <Liste
            ogeler={veri.paketler.map((x) => ({
              id: x.id,
              baslik: x.name,
              alt: [`${x.lessonCount} ders`, x.sessionMinutes ? `${x.sessionMinutes} dk` : null, x.price != null ? formatCurrency(x.price, 'TRY') : null]
                .filter(Boolean)
                .join(' · '),
            }))}
            onKaldir={(id) => calistir(() => kayitKaldir(veri.slug, 'paket', id))}
            bosMetin="Henüz paket eklenmedi."
          />
        </section>
      )}

      {ozl.programUcreti && (
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="text-sm font-medium">Aylık ücretli {kucuk(cogul(veri.terimler.program))}</h2>
            <p className="text-xs text-muted-foreground">Ör. “Piyano — haftada 1 ders”: öğrenci kaydında aylık ücret buradan gelir.</p>
          </div>
          <form
            className="grid gap-2 rounded-lg bg-background p-3 sm:grid-cols-[minmax(0,1fr)_9rem_6rem_8rem_auto] sm:items-end shadow-xs"
            onSubmit={(e) => {
              e.preventDefault()
              calistir(
                () =>
                  programEkle(veri.slug, {
                    name: g.name,
                    subjectId: g.subjectId === BRANS_YOK ? null : g.subjectId,
                    sessionMinutes: sayi(g.sessionMinutes),
                    fee: sayi(g.fee),
                  }),
                () => setG(bosProgram),
              )
            }}
          >
            <Alan etiket="Ad"><Input value={g.name} onChange={(e) => setG({ ...g, name: e.target.value })} /></Alan>
            <Alan etiket={veri.terimler.brans}>
              <Select items={bransItems} value={g.subjectId} onValueChange={(v) => setG({ ...g, subjectId: v ?? BRANS_YOK })} disabled={!ozl.branslar}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(bransItems).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </Alan>
            <Alan etiket="Süre (dk)"><Input type="number" min={5} value={g.sessionMinutes} onChange={(e) => setG({ ...g, sessionMinutes: e.target.value })} /></Alan>
            <Alan etiket="Aylık (₺)"><Input type="number" inputMode="decimal" min={0} value={g.fee} onChange={(e) => setG({ ...g, fee: e.target.value })} /></Alan>
            <Button type="submit" variant="outline" disabled={isPending || !g.name.trim()}>
              {isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}Ekle
            </Button>
          </form>
          <Liste
            ogeler={veri.programlar.map((x) => ({
              id: x.id,
              baslik: x.name,
              alt: [x.sessionMinutes ? `${x.sessionMinutes} dk` : null, x.fee != null ? `${formatCurrency(x.fee, 'TRY')} / ay` : null]
                .filter(Boolean)
                .join(' · ') || undefined,
            }))}
            onKaldir={(id) => calistir(() => kayitKaldir(veri.slug, 'program', id))}
            bosMetin={`Henüz ${kucuk(veri.terimler.program)} eklenmedi.`}
          />
        </section>
      )}
    </Cerceve>
  )
}

function Alan({ etiket, children }: { etiket: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="text-muted-foreground">{etiket}</span>
      {children}
    </label>
  )
}
