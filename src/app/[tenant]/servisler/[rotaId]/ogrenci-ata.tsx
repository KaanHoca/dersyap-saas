'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertCircle, Loader2, Plus, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ogrenciAta, ogrenciCikar } from '../actions'

export function OgrenciAtaDialog({ tenantSlug, rotaId, students, showPickup }: {
  tenantSlug: string
  rotaId: string
  students: { id: string; full_name: string }[]
  /** transport.pickup_details kapalıysa biniş noktası/saati alanları yok. */
  showPickup: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [studentId, setStudentId] = useState('')
  const [stop, setStop] = useState('')
  const [time, setTime] = useState('')
  const [error, setError] = useState('')

  const items = Object.fromEntries(students.map((s) => [s.id, s.full_name]))

  function ata() {
    if (!studentId) { setError('Öğrenci seçin.'); return }
    startTransition(async () => {
      const r = await ogrenciAta(tenantSlug, rotaId, studentId, showPickup ? stop || null : null, showPickup ? time || null : null)
      if (r.error) setError(r.error)
      else { setOpen(false); setStudentId(''); setStop(''); setTime(''); toast.success('Öğrenci eklendi.'); router.refresh() }
    })
  }

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); setError('') }}>
      <DialogTrigger render={<Button size="sm" disabled={students.length === 0} />}>
        <Plus className="size-4" />Öğrenci ekle
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Güzergaha öğrenci ekle</DialogTitle></DialogHeader>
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
          {showPickup && (
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-2">
              <Label htmlFor="stop">Biniş noktası</Label>
              <Input id="stop" value={stop} onChange={(e) => setStop(e.target.value)} placeholder="Örn. Meydan" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="ptime">Saat</Label>
              <Input id="ptime" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button onClick={ata} disabled={isPending}>{isPending && <Loader2 className="size-4 animate-spin" />}Ekle</Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function OgrenciCikar({ tenantSlug, rotaId, kayitId }: { tenantSlug: string; rotaId: string; kayitId: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  return (
    <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive" disabled={isPending}
      aria-label="Çıkar" title="Çıkar"
      onClick={() => startTransition(async () => {
        const r = await ogrenciCikar(tenantSlug, rotaId, kayitId)
        if (r.error) toast.error(r.error); else { toast.success('Öğrenci çıkarıldı.'); router.refresh() }
      })}>
      <X className="size-4" />
    </Button>
  )
}
