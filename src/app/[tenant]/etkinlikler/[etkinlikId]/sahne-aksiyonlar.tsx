'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, ArrowDown, ArrowUp, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'

import { sahneKaydet, sahneSil, sahneTasi, type SahneFormState } from '../actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

export type Katilimci = {
  id: string
  student_id: string
  piece_id: string | null
  piece_title: string | null
  accompanist: string | null
  notes: string | null
}

const YOK = '__yok'

export function KatilimciDialog({ tenantSlug, etkinlikId, katilimci, students, pieces, trigger }: {
  tenantSlug: string
  etkinlikId: string
  katilimci?: Katilimci
  students: { id: string; full_name: string }[]
  /** null: eser kataloğu kapalı (gelişim modülü yok) — yalnızca serbest metin. */
  pieces: { id: string; title: string }[] | null
  trigger?: 'button' | 'icon'
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<SahneFormState>({})
  const [studentId, setStudentId] = useState(katilimci?.student_id ?? '')
  const [pieceId, setPieceId] = useState(katilimci?.piece_id ?? YOK)

  const isEdit = Boolean(katilimci)
  const ogrenciItems = Object.fromEntries(students.map((s) => [s.id, s.full_name]))
  const eserItems: Record<string, string> = {
    [YOK]: 'Serbest metin',
    ...Object.fromEntries((pieces ?? []).map((p) => [p.id, p.title])),
  }

  function gonder(fd: FormData) {
    startTransition(async () => {
      const r = await sahneKaydet(tenantSlug, etkinlikId, katilimci?.id ?? null, state, fd)
      if (r.success) {
        setOpen(false)
        toast.success(isEdit ? 'Katılımcı güncellendi.' : 'Katılımcı eklendi.')
        router.refresh()
      } else setState(r)
    })
  }
  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) setState({}) }}>
      <DialogTrigger render={trigger === 'icon' ? <Button variant="ghost" size="icon-sm" aria-label="Düzenle" /> : <Button size="sm" />}>
        {trigger === 'icon' ? <Pencil className="size-4" /> : <><Plus className="size-4" />Katılımcı ekle</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{isEdit ? 'Katılımcıyı düzenle' : 'Katılımcı ekle'}</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); gonder(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {state.error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label>Öğrenci *</Label>
            <input type="hidden" name="studentId" value={studentId} />
            <Select items={ogrenciItems} value={studentId} onValueChange={(v) => setStudentId(v ?? '')}>
              <SelectTrigger><SelectValue placeholder="Öğrenci seçin" /></SelectTrigger>
              <SelectContent>
                {students.map((s) => <SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>)}
              </SelectContent>
            </Select>
            {err('studentId')}
          </div>
          {pieces && (
            <div className="grid gap-2">
              <Label>Katalogdan eser</Label>
              <input type="hidden" name="pieceId" value={pieceId === YOK ? '' : pieceId} />
              <Select items={eserItems} value={pieceId} onValueChange={(v) => setPieceId(v ?? YOK)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={YOK}>Serbest metin</SelectItem>
                  {pieces.map((p) => <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          {(!pieces || pieceId === YOK) && (
            <div className="grid gap-2">
              <Label htmlFor="s-piece">Eser adı</Label>
              <Input id="s-piece" name="pieceTitle" defaultValue={katilimci?.piece_title ?? ''} />
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="s-acc">Eşlikçi</Label>
            <Input id="s-acc" name="accompanist" defaultValue={katilimci?.accompanist ?? ''} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="s-notes">Not</Label>
            <Textarea id="s-notes" name="notes" rows={2} defaultValue={katilimci?.notes ?? ''} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}{isEdit ? 'Kaydet' : 'Ekle'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function SahneSatirAksiyon({ tenantSlug, etkinlikId, katilimciId, ilk, son }: {
  tenantSlug: string
  etkinlikId: string
  katilimciId: string
  ilk: boolean
  son: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  function tasi(yon: 'up' | 'down') {
    startTransition(async () => {
      const r = await sahneTasi(tenantSlug, etkinlikId, katilimciId, yon)
      if (r.error) toast.error(r.error)
      else router.refresh()
    })
  }
  function sil() {
    if (!window.confirm('Katılımcı programdan çıkarılsın mı?')) return
    startTransition(async () => {
      const r = await sahneSil(tenantSlug, etkinlikId, katilimciId)
      if (r.error) toast.error(r.error)
      else { toast.success('Katılımcı çıkarıldı.'); router.refresh() }
    })
  }
  return (
    <>
      <Button size="icon-sm" variant="ghost" onClick={() => tasi('up')} disabled={isPending || ilk}
        aria-label="Yukarı taşı" title="Yukarı taşı"><ArrowUp className="size-4" /></Button>
      <Button size="icon-sm" variant="ghost" onClick={() => tasi('down')} disabled={isPending || son}
        aria-label="Aşağı taşı" title="Aşağı taşı"><ArrowDown className="size-4" /></Button>
      <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive"
        onClick={sil} disabled={isPending} aria-label="Çıkar" title="Çıkar"><Trash2 className="size-4" /></Button>
    </>
  )
}
