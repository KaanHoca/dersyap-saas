'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { sinavEkle, sinavGuncelle, type SinavFormState } from './actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { EXAM_TYPES, examTypePenalty } from '@/lib/exams'

type Exam = {
  id: string
  name: string
  exam_type: string
  exam_date: string
  total_questions: number | null
  wrong_penalty: number
  description: string | null
}

export function SinavDialog({ tenantSlug, exam, trigger, showPenalty }: {
  tenantSlug: string
  exam?: Exam
  trigger?: 'button' | 'icon'
  /** performance.penalty kapalıysa yanlış cezası alanı formda yer almaz. */
  showPenalty: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<SinavFormState>({})
  const [penalty, setPenalty] = useState(String(exam?.wrong_penalty ?? 4))

  const isEdit = Boolean(exam)
  const action = isEdit ? sinavGuncelle.bind(null, tenantSlug, exam!.id) : sinavEkle.bind(null, tenantSlug)

  function onSubmit(fd: FormData) {
    startTransition(async () => {
      const r = await action(state, fd)
      if (r.success) {
        setOpen(false)
        if (r.createdId) router.push(`/${tenantSlug}/sinavlar/${r.createdId}`)
        else router.refresh()
      } else setState(r)
    })
  }

  const err = (n: string) => (state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null)
  const today = new Date().toISOString().slice(0, 10)

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) { setState({}); setPenalty(String(exam?.wrong_penalty ?? 4)) } }}>
      <DialogTrigger render={trigger === 'icon' ? <Button variant="ghost" size="icon-sm" aria-label="Düzenle" /> : <Button />}>
        {trigger === 'icon' ? <Pencil className="size-4" /> : <><Plus className="size-4" />Yeni Sınav</>}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Sınavı düzenle' : 'Yeni sınav'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {state.error && (
            <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>
          )}
          <div className="grid gap-2">
            <Label htmlFor="e-name">Sınav adı *</Label>
            <Input id="e-name" name="name" defaultValue={exam?.name ?? ''} placeholder="Örn. 1. TYT Denemesi" required autoFocus />
            {err('name')}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="e-type">Tür</Label>
              <Select
                name="examType"
                defaultValue={exam?.exam_type ?? 'practice'}
                items={Object.fromEntries(EXAM_TYPES.map((t) => [t.value, t.label]))}
                onValueChange={(v) => typeof v === 'string' && setPenalty(String(examTypePenalty(v)))}
              >
                <SelectTrigger id="e-type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {EXAM_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="e-date">Tarih *</Label>
              <Input id="e-date" name="examDate" type="date" defaultValue={exam?.exam_date ?? today} required />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="e-total">Soru sayısı</Label>
              <Input id="e-total" name="totalQuestions" type="number" min={1} defaultValue={exam?.total_questions ?? ''} />
            </div>
            {showPenalty && (
            <div className="grid gap-2">
              <Label htmlFor="e-pen">Yanlış cezası (payda)</Label>
              <Input id="e-pen" name="wrongPenalty" type="number" min={1} step="0.5" value={penalty} onChange={(e) => setPenalty(e.target.value)} />
              <p className="text-xs text-muted-foreground">Net = doğru − yanlış / {penalty || '4'}</p>
              {err('wrongPenalty')}
            </div>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="e-desc">Açıklama</Label>
            <Textarea id="e-desc" name="description" rows={2} defaultValue={exam?.description ?? ''} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              {isEdit ? 'Kaydet' : 'Oluştur'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
