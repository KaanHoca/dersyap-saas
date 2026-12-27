'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, Check, Loader2, Trash2, Wallet } from 'lucide-react'

import { dersHesabiDokumu, dersOdemesiAl, dersOdemesiSil, type DersOdemeState } from './actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DERS_GEREKCESI, odemeTutari, type HesapDokumu } from '@/lib/ders-hesabi'
import { PAYMENT_METHODS, paymentMethodLabel } from '@/lib/finance'
import { formatCurrency, formatDate } from '@/lib/format'
import { formatSessionTime } from '@/lib/schedule'
import { cn } from '@/lib/utils'

const GOSTERILEN_DERS = 12

export function DersHesabiDialog({
  tenantSlug, ogrenciId, grupId, baslik, currency, today, canPay, canDelete, paymentDetails,
  label = 'Ödeme al', variant = 'outline',
}: {
  tenantSlug: string
  ogrenciId: string
  grupId: string
  /** Pencere başlığı, ör. "Ayşe Yılmaz · Piyano". */
  baslik: string
  currency: string
  /** Kurumun bugünü (YYYY-MM-DD). */
  today: string
  canPay: boolean
  canDelete: boolean
  /** `finance.payment_details`: ödeme yöntemi ve referans. */
  paymentDetails: boolean
  label?: string
  variant?: 'default' | 'outline'
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [dokum, setDokum] = useState<HesapDokumu | null>(null)
  const [yukleHata, setYukleHata] = useState('')
  const [state, setState] = useState<DersOdemeState>({})
  const [isPending, startTransition] = useTransition()
  const [silinen, setSilinen] = useState<string | null>(null)

  const [adet, setAdet] = useState('1')
  const [tutar, setTutar] = useState('')
  const [tutarElle, setTutarElle] = useState(false)

  function yukle(adetBaslangic?: boolean) {
    setYukleHata('')
    dersHesabiDokumu(tenantSlug, ogrenciId, grupId).then((r) => {
      if (r.error || !r.dokum) { setYukleHata(r.error ?? 'Ders hesabı alınamadı.'); return }
      setDokum(r.dokum)
      if (adetBaslangic) {
        const borc = r.dokum.lessons.filter((d) => !d.paid).length
        adetDegisti(String(borc > 0 ? borc : 1), r.dokum, true)
      }
    })
  }

  /** `sifirla`: elle girilmiş tutarı bırakıp yeniden hesapla (açılış, silme sonrası). */
  function adetDegisti(v: string, d: HesapDokumu | null = dokum, sifirla = false) {
    setAdet(v)
    if (sifirla) setTutarElle(false)
    const n = Number(v)
    if ((sifirla || !tutarElle) && d && Number.isInteger(n) && n > 0) {
      const { tutar: t } = odemeTutari(d, n)
      setTutar(t === null ? '' : String(t))
    }
  }

  function acilis(n: boolean) {
    setOpen(n)
    if (n) {
      setDokum(null); setState({}); setTutarElle(false); setAdet('1'); setTutar('')
      yukle(true)
    }
  }

  function onSubmit(fd: FormData) {
    startTransition(async () => {
      const r = await dersOdemesiAl(tenantSlug, fd)
      if (r.success) {
        toast.success('Ödeme kaydedildi.')
        setOpen(false)
        router.refresh()
      } else setState(r)
    })
  }

  function sil(odemeId: string) {
    setSilinen(odemeId)
    startTransition(async () => {
      const r = await dersOdemesiSil(tenantSlug, ogrenciId, odemeId)
      setSilinen(null)
      if (r.error) { toast.error(r.error); return }
      toast.success('Ödeme silindi.')
      setTutarElle(false)
      yukle(true)
      router.refresh()
    })
  }

  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  const odenmemis = dokum ? dokum.lessons.filter((d) => !d.paid) : []
  const pesinKalan = dokum ? Math.max(dokum.paid_count - dokum.lessons.length, 0) : 0
  const borcTutari = dokum ? odenmemis.reduce((t, d) => t + Number(d.amount ?? 0), 0) : 0
  const n = Number(adet)
  const onizleme = dokum && Number.isInteger(n) && n > 0 ? odemeTutari(dokum, n) : null
  const secenekler = [
    ...(odenmemis.length > 0 ? [{ adet: odenmemis.length, etiket: `Borcu kapat (${odenmemis.length} ders)` }] : []),
    // Borç varsa: borç + 4 ders peşin; her durumda 1, 4, 8 ders.
    ...(odenmemis.length > 0 ? [{ adet: odenmemis.length + 4, etiket: 'Borç + 4 ders peşin' }] : []),
    ...[1, 4, 8]
      .filter((x) => x !== odenmemis.length && x !== odenmemis.length + 4)
      .map((x) => ({ adet: x, etiket: `${x} ders` })),
  ]

  return (
    <Dialog open={open} onOpenChange={acilis}>
      <DialogTrigger render={<Button size="sm" variant={variant} />}>
        <Wallet className="size-4" />
        {label}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>{baslik}</DialogTitle></DialogHeader>

        {yukleHata ? (
          <Alert variant="destructive"><AlertCircle /><AlertDescription>{yukleHata}</AlertDescription></Alert>
        ) : !dokum ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />Ders hesabı yükleniyor…
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Özet */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg p-2 shadow-xs">
                <div className="text-lg font-semibold tabular-nums">{dokum.lessons.length}</div>
                <div className="text-xs text-muted-foreground">yapılan ders</div>
              </div>
              <div className={cn('rounded-lg p-2 shadow-xs', odenmemis.length > 0 && 'border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/30')}>
                <div className={cn('text-lg font-semibold tabular-nums', odenmemis.length > 0 && 'text-rose-600 dark:text-rose-400')}>
                  {odenmemis.length}
                </div>
                <div className="text-xs text-muted-foreground">
                  ödenmemiş{odenmemis.length > 0 && borcTutari > 0 ? ` · ${formatCurrency(borcTutari, currency)}` : ''}
                </div>
              </div>
              <div className={cn('rounded-lg p-2 shadow-xs', pesinKalan > 0 && 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30')}>
                <div className={cn('text-lg font-semibold tabular-nums', pesinKalan > 0 && 'text-emerald-600 dark:text-emerald-400')}>
                  {pesinKalan}
                </div>
                <div className="text-xs text-muted-foreground">peşin ödenmiş</div>
              </div>
            </div>

            {dokum.fee === null && (
              <Alert>
                <AlertCircle />
                <AlertDescription>
                  Bu dersin ücreti tanımlı değil. Tutarı elle girebilir; ya da Ayarlar → Modüller → Ders paketleri&apos;nden standart ders ücretini, bireysel ders sayfasından bu derse özel ücreti tanımlayabilirsiniz.
                </AlertDescription>
              </Alert>
            )}

            {/* Ödeme formu */}
            {canPay && (
              <form
                onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }}
                className="flex flex-col gap-4 rounded-lg p-3 shadow-xs"
              >
                {state.error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>}
                <input type="hidden" name="ogrenciId" value={ogrenciId} />
                <input type="hidden" name="grupId" value={grupId} />

                <div className="flex flex-wrap gap-1.5">
                  {secenekler.map((s) => (
                    <button
                      key={s.adet}
                      type="button"
                      onClick={() => adetDegisti(String(s.adet))}
                      className={cn(
                        'rounded-full border px-3 py-1 text-sm transition-colors hover:border-primary/50',
                        Number(adet) === s.adet && 'border-primary bg-primary/10 text-primary-accent',
                      )}
                    >
                      {s.etiket}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-2">
                    <Label htmlFor="do-adet">Ödenen ders sayısı *</Label>
                    <Input id="do-adet" name="adet" type="number" min={1} max={500} value={adet} onChange={(e) => adetDegisti(e.target.value)} required />
                    {err('adet')}
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="do-tutar">Tutar ({currency}) *</Label>
                    <Input
                      id="do-tutar" name="tutar" inputMode="decimal" value={tutar} required
                      onChange={(e) => { setTutar(e.target.value); setTutarElle(true) }}
                    />
                    {err('tutar')}
                  </div>
                </div>
                {onizleme && (
                  <p className="-mt-2 text-xs text-muted-foreground">
                    {[
                      onizleme.borc > 0 ? `${onizleme.borc} ödenmemiş ders kapanır` : null,
                      onizleme.pesin > 0 ? `${onizleme.pesin} ders peşin ödenir` : null,
                    ].filter(Boolean).join(', ')}
                    {tutarElle && onizleme.tutar !== null && Number(tutar.replace(',', '.')) !== onizleme.tutar
                      ? ` · hesaplanan tutar ${formatCurrency(onizleme.tutar, currency)}`
                      : ''}
                  </p>
                )}

                <div className={paymentDetails ? 'grid grid-cols-2 gap-3' : 'grid gap-3'}>
                  <div className="grid gap-2">
                    <Label htmlFor="do-tarih">Tarih *</Label>
                    <Input id="do-tarih" name="tarih" type="date" defaultValue={today} required />
                    {err('tarih')}
                  </div>
                  {paymentDetails && (
                    <div className="grid gap-2">
                      <Label htmlFor="do-yontem">Yöntem</Label>
                      <Select name="yontem" defaultValue="cash" items={Object.fromEntries(PAYMENT_METHODS.map((m) => [m.value, m.label]))}>
                        <SelectTrigger id="do-yontem"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {PAYMENT_METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
                {paymentDetails && (
                  <div className="grid gap-2">
                    <Label htmlFor="do-ref">Referans</Label>
                    <Input id="do-ref" name="referans" placeholder="Dekont no…" />
                  </div>
                )}
                <div className="grid gap-2">
                  <Label htmlFor="do-not">Not</Label>
                  <Input id="do-not" name="not" />
                </div>

                <DialogFooter>
                  <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Kapat</Button>
                  <Button type="submit" disabled={isPending}>
                    {isPending && !silinen && <Loader2 className="size-4 animate-spin" />}Ödemeyi kaydet
                  </Button>
                </DialogFooter>
              </form>
            )}

            {/* Dersler */}
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-medium">Yapılan dersler</h3>
              {dokum.lessons.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Henüz yapılan ders yok. Yoklama girildikçe dersler buraya yazılır.
                </p>
              ) : (
                <ul className="flex flex-col divide-y rounded-lg shadow-xs">
                  {dokum.lessons.slice(0, GOSTERILEN_DERS).map((d) => (
                    <li key={d.session_id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                      <div className="min-w-0">
                        <span className="tabular-nums">{formatDate(d.starts_at)} {formatSessionTime(d.starts_at)}</span>
                        {d.reason !== 'attended' && (
                          <span className="ml-2 text-xs text-muted-foreground">{DERS_GEREKCESI[d.reason]}</span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {d.amount !== null ? formatCurrency(d.amount, currency) : 'ücret yok'}
                        </span>
                        {d.paid ? (
                          <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400"><Check className="size-3.5" />Ödendi</span>
                        ) : (
                          <span className="text-xs font-medium text-rose-600 dark:text-rose-400">Ödenmedi</span>
                        )}
                      </div>
                    </li>
                  ))}
                  {dokum.lessons.length > GOSTERILEN_DERS && (
                    <li className="px-3 py-2 text-xs text-muted-foreground">
                      ve {dokum.lessons.length - GOSTERILEN_DERS} eski ders
                    </li>
                  )}
                </ul>
              )}
            </section>

            {/* Ödemeler */}
            {dokum.payments.length > 0 && (
              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-medium">Ödemeler</h3>
                <ul className="flex flex-col divide-y rounded-lg shadow-xs">
                  {dokum.payments.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                      <div className="min-w-0">
                        <div>
                          <span className="tabular-nums">{formatDate(p.paid_at)}</span>
                          <span className="ml-2 text-muted-foreground">{p.lesson_count} ders</span>
                        </div>
                        {(paymentDetails || p.notes) && (
                          <div className="truncate text-xs text-muted-foreground">
                            {[paymentDetails ? paymentMethodLabel(p.method) : null, paymentDetails ? p.reference : null, p.notes]
                              .filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <span className="font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(p.amount, currency)}
                        </span>
                        {canDelete && (
                          <Button
                            variant="ghost" size="icon-sm" aria-label="Ödemeyi sil" disabled={isPending}
                            onClick={() => sil(p.id)} className="text-muted-foreground hover:text-destructive"
                          >
                            {silinen === p.id ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-3.5" />}
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
