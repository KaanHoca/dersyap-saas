'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { CalendarClock, Loader2, Plus, Trash2 } from 'lucide-react'

import { musaitlikEkle, musaitlikSil } from './musaitlik-actions'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { formatTime, weekdayLabel, WEEKDAYS } from '@/lib/schedule'

export type MusaitlikSatiri = { id: string; day_of_week: number; start_time: string; end_time: string }

export function MusaitlikDialog({
  tenantSlug,
  staffId,
  staffName,
  rows,
}: {
  tenantSlug: string
  staffId: string
  staffName: string
  rows: MusaitlikSatiri[]
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [day, setDay] = useState<string>('1')

  const dayItems = Object.fromEntries(WEEKDAYS.map((d) => [String(d.value), d.label]))

  function ekle(fd: FormData) {
    startTransition(async () => {
      const r = await musaitlikEkle(tenantSlug, staffId, {
        dayOfWeek: day,
        startTime: String(fd.get('startTime') ?? ''),
        endTime: String(fd.get('endTime') ?? ''),
      })
      if (r.error) toast.error(r.error)
      else { toast.success('Müsaitlik eklendi.'); router.refresh() }
    })
  }

  function sil(id: string) {
    if (!window.confirm('Bu müsaitlik aralığı silinsin mi?')) return
    startTransition(async () => {
      const r = await musaitlikSil(tenantSlug, id)
      if (r.error) toast.error(r.error)
      else { toast.success('Müsaitlik silindi.'); router.refresh() }
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <CalendarClock className="size-4" />
        Müsaitlik
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{staffName} — Müsaitlik</DialogTitle>
          <DialogDescription>
            Kayıt yoksa öğretmen her saat müsait sayılır. Tanımlı aralıklar dışına ders eklenirse uyarı verilir.
          </DialogDescription>
        </DialogHeader>

        {rows.length === 0 ? (
          <p className="rounded-lg border border-dashed py-4 text-center text-sm text-muted-foreground">
            Müsaitlik tanımlı değil: her saat müsait.
          </p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {rows.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                <span>
                  <span className="font-medium">{weekdayLabel(r.day_of_week)}</span>{' '}
                  <span className="text-muted-foreground">{formatTime(r.start_time)}–{formatTime(r.end_time)}</span>
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => sil(r.id)}
                  disabled={isPending}
                  aria-label="Sil"
                >
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault()
            ekle(new FormData(e.currentTarget))
          }}
          className="grid grid-cols-2 gap-3 border-t pt-4 sm:grid-cols-4"
        >
          <div className="col-span-2 grid gap-2 sm:col-span-1">
            <Label htmlFor="m-gun">Gün</Label>
            <Select items={dayItems} value={day} onValueChange={(v) => v && setDay(v)}>
              <SelectTrigger id="m-gun"><SelectValue /></SelectTrigger>
              <SelectContent>
                {WEEKDAYS.map((d) => <SelectItem key={d.value} value={String(d.value)}>{d.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="m-bas">Başlangıç</Label>
            <Input id="m-bas" name="startTime" type="time" defaultValue="14:00" required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="m-bit">Bitiş</Label>
            <Input id="m-bit" name="endTime" type="time" defaultValue="20:00" required />
          </div>
          <div className="col-span-2 flex items-end sm:col-span-1">
            <Button type="submit" disabled={isPending} className="w-full">
              {isPending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              Ekle
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
