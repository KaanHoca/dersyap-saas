'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'

type Option = { id: string; name: string }

/** Takvim filtreleri: öğretmen, oda, iptalleri göster, günlük ızgara ekseni. URL'de tutulur. */
export function TakvimFiltre({
  teachers,
  rooms,
  teacher,
  room,
  showCancelled,
  view,
  axis,
  roomTerm,
  canAxisRoom,
}: {
  teachers: Option[]
  rooms: Option[]
  teacher: string
  room: string
  showCancelled: boolean
  view: 'hafta' | 'gun'
  axis: 'oda' | 'ogretmen'
  roomTerm: string
  canAxisRoom: boolean
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()

  function set(key: string, value: string | null) {
    const p = new URLSearchParams(params.toString())
    if (value === null || value === '') p.delete(key)
    else p.set(key, value)
    const qs = p.toString()
    router.push(qs ? `${pathname}?${qs}` : pathname)
  }

  const teacherItems = { tum: 'Tüm öğretmenler', ...Object.fromEntries(teachers.map((t) => [t.id, t.name])) }
  const roomItems = { tum: `Tüm ${roomTerm.toLocaleLowerCase('tr-TR')}lar`, ...Object.fromEntries(rooms.map((r) => [r.id, r.name])) }

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-muted/20 p-3">
      {teachers.length > 0 && (
        <div className="grid gap-1.5">
          <Label className="text-xs text-muted-foreground">Öğretmen</Label>
          <Select items={teacherItems} value={teacher || 'tum'} onValueChange={(v) => set('ogretmen', v === null ? null : v)}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="tum">Tüm öğretmenler</SelectItem>
              {teachers.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}
      {rooms.length > 0 && (
        <div className="grid gap-1.5">
          <Label className="text-xs text-muted-foreground">{roomTerm}</Label>
          <Select items={roomItems} value={room || 'tum'} onValueChange={(v) => set('oda', !v || v === 'tum' ? null : v)}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="tum">{roomItems.tum}</SelectItem>
              {rooms.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      )}
      {view === 'gun' && canAxisRoom && teachers.length > 0 && (
        <div className="grid gap-1.5">
          <Label className="text-xs text-muted-foreground">Sütunlar</Label>
          <Select
            items={{ oda: roomTerm, ogretmen: 'Öğretmen' }}
            value={axis}
            onValueChange={(v) => set('eksen', v === 'ogretmen' ? 'ogretmen' : null)}
          >
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="oda">{roomTerm}</SelectItem>
              <SelectItem value="ogretmen">Öğretmen</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
      <label className="flex h-9 items-center gap-2 text-sm">
        <Switch checked={showCancelled} onCheckedChange={(c) => set('iptal', c ? '1' : null)} />
        İptalleri göster
      </label>
    </div>
  )
}
