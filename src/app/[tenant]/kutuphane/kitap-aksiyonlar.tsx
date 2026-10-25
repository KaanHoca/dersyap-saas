'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, BookUp, Loader2, Trash2, Undo2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { kitapSil, oduncVer, iadeAl } from './actions'

/** Kitaba ödünç ver (öğrenci + son teslim tarihi). */
export function OduncVerDialog({ tenantSlug, bookId, students, available, defaultDueDate }: {
  tenantSlug: string
  bookId: string
  students: { id: string; full_name: string }[]
  available: number
  defaultDueDate?: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [studentId, setStudentId] = useState<string>('')
  const [dueAt, setDueAt] = useState<string>(defaultDueDate ?? '')
  const [error, setError] = useState<string>('')

  const items = Object.fromEntries(students.map((s) => [s.id, s.full_name]))

  function ver() {
    if (!studentId) { setError('Öğrenci seçin.'); return }
    startTransition(async () => {
      const r = await oduncVer(tenantSlug, bookId, studentId, dueAt || null)
      if (r.error) setError(r.error)
      else { setOpen(false); setStudentId(''); setDueAt(''); toast.success('Kitap ödünç verildi.'); router.refresh() }
    })
  }

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); setError('') }}>
      <DialogTrigger render={<Button variant="outline" size="sm" disabled={available <= 0} />}>
        <BookUp className="size-4" />
        Ödünç ver
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Kitap ödünç ver</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4">
          {error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label>Öğrenci *</Label>
            <Select items={items} value={studentId} onValueChange={(v) => setStudentId(v ?? '')}>
              <SelectTrigger><SelectValue placeholder="Öğrenci seçin" /></SelectTrigger>
              <SelectContent>
                {students.map((s) => <SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="due">Son teslim tarihi</Label>
            <Input id="due" type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button onClick={ver} disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}Ödünç ver
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function KitapSil({ tenantSlug, kitapId }: { tenantSlug: string; kitapId: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function sil() {
    if (!window.confirm('Kitap silinsin mi?')) return
    startTransition(async () => {
      const r = await kitapSil(tenantSlug, kitapId)
      if (r.error) toast.error(r.error)
      else { toast.success('Kitap silindi.'); router.refresh() }
    })
  }
  return (
    <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive"
      onClick={sil} disabled={isPending} aria-label="Sil" title="Sil"><Trash2 className="size-4" /></Button>
  )
}

export function IadeAl({ tenantSlug, loanId }: { tenantSlug: string; loanId: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  function iade() {
    startTransition(async () => {
      const r = await iadeAl(tenantSlug, loanId)
      if (r.error) toast.error(r.error)
      else { toast.success('İade alındı.'); router.refresh() }
    })
  }
  return (
    <Button size="sm" variant="outline" onClick={iade} disabled={isPending}>
      <Undo2 className="size-4" />İade al
    </Button>
  )
}
