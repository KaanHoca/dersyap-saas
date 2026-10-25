'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { denemeEkle, denemeGuncelle, type DenemeFormState } from './actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { MOCK_EXAM_TYPES, mockExamTypePenalty } from '@/lib/mock-exams'

export type Deneme = {
  id: string
  name: string
  exam_type: string
  exam_date: string
  total_questions: number | null
  wrong_penalty: number
  description: string | null
}

export function DenemeDialog({ tenantSlug, today, deneme, trigger, defaultType, defaultPenalty, showPenalty }: {
  tenantSlug: string
  /** mock_exams.penalty kapalıysa yanlış cezası alanı formda yer almaz. */
  showPenalty: boolean
  today: string
  deneme?: Deneme
  trigger?: 'button' | 'icon'
  defaultType?: string
  defaultPenalty?: number
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<DenemeFormState>({})
  const [type, setType] = useState(deneme?.exam_type ?? defaultType ?? 'tyt')
  const [penalty, setPenalty] = useState(String(deneme?.wrong_penalty ?? defaultPenalty ?? 4))

  const isEdit = Boolean(deneme)
  const action = isEdit ? denemeGuncelle.bind(null, tenantSlug, deneme!.id) : denemeEkle.bind(null, tenantSlug)
  const typeItems = Object.fromEntries(MOCK_EXAM_TYPES.map((t) => [t.value, t.label]))

  function onSubmit(fd: FormData) {
    startTransition(async () => {
      const r = await action(state, fd)
      if (r.success) { setOpen(false); router.refresh() } else setState(r)
    })
  }
  const err = (n: string) => state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) setState({}) }}>
      <DialogTrigger render={trigger === 'icon' ? <Button variant="ghost" size="icon-sm" aria-label="Düzenle" /> : <Button />}>
        {trigger === 'icon' ? <Pencil className="size-4" /> : <><Plus className="size-4" />Yeni Deneme</>}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader><DialogTitle>{isEdit ? 'Denemeyi düzenle' : 'Yeni deneme'}</DialogTitle></DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {state.error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{state.error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label htmlFor="d-name">Deneme adı *</Label>
            <Input id="d-name" name="name" defaultValue={deneme?.name ?? ''} required autoFocus placeholder="Örn. 3. TYT Denemesi" />
            {err('name')}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="d-type">Tür</Label>
              <Select
                name="examType"
                value={type}
                onValueChange={(v) => { const nv = v ?? 'tyt'; setType(nv); setPenalty(String(mockExamTypePenalty(nv))) }}
                items={typeItems}
              >
                <SelectTrigger id="d-type"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MOCK_EXAM_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="d-date">Tarih *</Label>
              <Input id="d-date" name="examDate" type="date" defaultValue={deneme?.exam_date ?? today} required />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {showPenalty && (
              <div className="grid gap-2">
                <Label htmlFor="d-penalty">Yanlış cezası (böl.)</Label>
                <Input id="d-penalty" name="wrongPenalty" type="number" step="0.01" min={0.01} value={penalty} onChange={(e) => setPenalty(e.target.value)} />
                {err('wrongPenalty')}
              </div>
            )}
            <div className="grid gap-2">
              <Label htmlFor="d-total">Toplam soru</Label>
              <Input id="d-total" name="totalQuestions" type="number" min={1} defaultValue={deneme?.total_questions ?? ''} />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="d-desc">Açıklama</Label>
            <Textarea id="d-desc" name="description" rows={2} defaultValue={deneme?.description ?? ''} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending}>{isPending && <Loader2 className="size-4 animate-spin" />}{isEdit ? 'Kaydet' : 'Ekle'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
