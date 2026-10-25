'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { grupEkle, grupGuncelle, type GrupFormState } from './actions'
import type { GrupFormOzellikleri } from './secenekler'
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
import { CLASS_GROUP_STATUS_OPTIONS } from '@/lib/students'

type Option = { id: string; name: string }
type Group = {
  id: string
  name: string
  code: string | null
  course_id: string
  primary_teacher_id: string | null
  classroom_id: string | null
  branch_id: string | null
  start_date: string | null
  end_date: string | null
  capacity: number | null
  status: string
  notes: string | null
}

export function GrupDialog({
  tenantSlug,
  courses,
  teachers,
  classrooms,
  branches,
  group,
  groupTerm,
  courseTerm,
  trigger,
  defaultCapacity,
  ozellikler,
}: {
  tenantSlug: string
  courses: Option[]
  teachers: Option[]
  classrooms: Option[]
  branches: Option[]
  group?: Group
  groupTerm: string
  courseTerm: string
  trigger?: 'button' | 'icon'
  defaultCapacity?: number
  /** Kurumda açık alan grupları; kapalı olanın alanı formda yer almaz. */
  ozellikler: GrupFormOzellikleri
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<GrupFormState>({})

  const isEdit = Boolean(group)
  const action = isEdit
    ? grupGuncelle.bind(null, tenantSlug, group!.id)
    : grupEkle.bind(null, tenantSlug)

  function onSubmit(fd: FormData) {
    startTransition(async () => {
      const r = await action(state, fd)
      if (r.success) {
        setOpen(false)
        // Yeni grup oluşturulduysa detayına git; düzenlemede sadece tazele.
        if (r.createdId) router.push(`/${tenantSlug}/gruplar/${r.createdId}`)
        else router.refresh()
      } else setState(r)
    })
  }

  const err = (n: string) =>
    state.fieldErrors?.[n] ? <p className="text-xs text-destructive">{state.fieldErrors[n]}</p> : null

  const optMap = (arr: Option[]) => Object.fromEntries(arr.map((o) => [o.id, o.name]))

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) setState({}) }}>
      <DialogTrigger
        render={
          trigger === 'icon' ? (
            <Button variant="ghost" size="icon-sm" aria-label="Düzenle" />
          ) : (
            <Button />
          )
        }
      >
        {trigger === 'icon' ? (
          <Pencil className="size-4" />
        ) : (
          <>
            <Plus className="size-4" />
            Yeni {groupTerm}
          </>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? `${groupTerm} düzenle` : `Yeni ${groupTerm.toLocaleLowerCase('tr-TR')}`}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            onSubmit(new FormData(e.currentTarget))
          }}
          className="flex flex-col gap-4"
        >
          {state.error && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-2">
            <Label htmlFor="g-name">{groupTerm} adı *</Label>
            <Input id="g-name" name="name" defaultValue={group?.name ?? ''} placeholder="Örn. 2026 Güz - A" required autoFocus />
            {err('name')}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="g-course">{courseTerm} *</Label>
            <Select
              name="courseId"
              defaultValue={group?.course_id ?? ''}
              items={optMap(courses)}
            >
              <SelectTrigger id="g-course">
                <SelectValue placeholder={`${courseTerm} seçin`} />
              </SelectTrigger>
              <SelectContent>
                {courses.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {err('courseId')}
          </div>

          {(ozellikler.teacher || ozellikler.classroom) && (
            <div className="grid gap-4 sm:grid-cols-2">
              {ozellikler.teacher && (
                <div className="grid gap-2">
                  <Label htmlFor="g-teacher">Öğretmen</Label>
                  <Select name="teacherId" defaultValue={group?.primary_teacher_id ?? ''} items={optMap(teachers)}>
                    <SelectTrigger id="g-teacher">
                      <SelectValue placeholder={teachers.length ? 'Seçin' : 'Personel yok'} />
                    </SelectTrigger>
                    <SelectContent>
                      {teachers.map((t) => (
                        <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {ozellikler.classroom && (
                <div className="grid gap-2">
                  <Label htmlFor="g-room">Derslik</Label>
                  <Select name="classroomId" defaultValue={group?.classroom_id ?? ''} items={optMap(classrooms)}>
                    <SelectTrigger id="g-room">
                      <SelectValue placeholder={classrooms.length ? 'Seçin' : 'Derslik yok'} />
                    </SelectTrigger>
                    <SelectContent>
                      {classrooms.map((r) => (
                        <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}

          {(ozellikler.dates || ozellikler.capacity) && (
            <div className="grid gap-4 sm:grid-cols-3">
              {ozellikler.dates && (
                <>
                <div className="grid gap-2">
                  <Label htmlFor="g-start">Başlangıç</Label>
                  <Input id="g-start" name="startDate" type="date" defaultValue={group?.start_date ?? ''} />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="g-end">Bitiş</Label>
                  <Input id="g-end" name="endDate" type="date" defaultValue={group?.end_date ?? ''} />
                  {err('endDate')}
                </div>
                </>
              )}
              {ozellikler.capacity && (
                <div className="grid gap-2">
                  <Label htmlFor="g-cap">Kapasite</Label>
                  <Input id="g-cap" name="capacity" type="number" inputMode="numeric" min={1} defaultValue={group?.capacity ?? defaultCapacity ?? ''} />
                </div>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="g-status">Durum</Label>
              <Select
                name="status"
                defaultValue={group?.status ?? 'planned'}
                items={Object.fromEntries(CLASS_GROUP_STATUS_OPTIONS.map((o) => [o.value, o.label]))}
              >
                <SelectTrigger id="g-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CLASS_GROUP_STATUS_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {branches.length > 1 && (
              <div className="grid gap-2">
                <Label htmlFor="g-branch">Şube</Label>
                <Select name="branchId" defaultValue={group?.branch_id ?? ''} items={optMap(branches)}>
                  <SelectTrigger id="g-branch">
                    <SelectValue placeholder="Seçin" />
                  </SelectTrigger>
                  <SelectContent>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="g-notes">Notlar</Label>
            <Textarea id="g-notes" name="notes" rows={2} defaultValue={group?.notes ?? ''} />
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
