'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Loader2, Pencil, Plus } from 'lucide-react'

import { programEkle, programGuncelle, type ProgramFormState } from './actions'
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

type Subject = { id: string; name: string }

type Program = {
  id: string
  name: string
  code: string | null
  subject_id: string | null
  level: string | null
  description: string | null
  duration_weeks: number | null
  total_sessions: number | null
  session_minutes: number | null
  default_fee: number | null
}

/**
 * Program (kurs) ekleme/düzenleme dialog'u. Branşa bağlanır; süre, ders sayısı,
 * ders dakikası ve varsayılan ücret tutar. Bu değerler sınıf/grup ve sözleşme
 * oluşturulurken öneri olarak kullanılır.
 */
export function ProgramDialog({
  tenantSlug,
  subjects,
  program,
  courseTerm,
  subjectTerm,
  trigger,
  showSubject,
  showFee,
}: {
  tenantSlug: string
  subjects: Subject[]
  program?: Program
  courseTerm: string
  subjectTerm: string
  trigger?: 'button' | 'icon'
  /** academics.subjects */
  showSubject: boolean
  /** academics.course_fee */
  showFee: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<ProgramFormState>({})

  const isEdit = Boolean(program)
  const action = isEdit
    ? programGuncelle.bind(null, tenantSlug, program!.id)
    : programEkle.bind(null, tenantSlug)

  function onSubmit(formData: FormData) {
    startTransition(async () => {
      const result = await action(state, formData)
      if (result.success) {
        setOpen(false)
        router.refresh()
      } else {
        setState(result)
      }
    })
  }

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (next) setState({})
  }

  const err = (name: string) =>
    state.fieldErrors?.[name] ? (
      <p className="text-xs text-destructive">{state.fieldErrors[name]}</p>
    ) : null

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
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
            Yeni {courseTerm}
          </>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? `${courseTerm} düzenle` : `Yeni ${courseTerm.toLocaleLowerCase('tr-TR')}`}</DialogTitle>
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
            <Label htmlFor="p-name">{courseTerm} adı *</Label>
            <Input id="p-name" name="name" defaultValue={program?.name ?? ''} required autoFocus />
            {err('name')}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {showSubject && (
              <div className="grid gap-2">
                <Label htmlFor="p-subject">{subjectTerm}</Label>
                <Select
                  name="subjectId"
                  defaultValue={program?.subject_id ?? ''}
                  items={Object.fromEntries(subjects.map((s) => [s.id, s.name]))}
                >
                  <SelectTrigger id="p-subject">
                    <SelectValue placeholder="Seçin" />
                  </SelectTrigger>
                  <SelectContent>
                    {subjects.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="grid gap-2">
              <Label htmlFor="p-level">Seviye</Label>
              <Input id="p-level" name="level" defaultValue={program?.level ?? ''} placeholder="Başlangıç / A1 / 8. sınıf…" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="grid gap-2">
              <Label htmlFor="p-weeks">Süre (hafta)</Label>
              <Input id="p-weeks" name="durationWeeks" type="number" inputMode="numeric" min={1} defaultValue={program?.duration_weeks ?? ''} />
              {err('durationWeeks')}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="p-sessions">Toplam ders</Label>
              <Input id="p-sessions" name="totalSessions" type="number" inputMode="numeric" min={1} defaultValue={program?.total_sessions ?? ''} />
              {err('totalSessions')}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="p-minutes">Ders (dk) *</Label>
              <Input id="p-minutes" name="sessionMinutes" type="number" inputMode="numeric" min={5} defaultValue={program?.session_minutes ?? 60} required />
              {err('sessionMinutes')}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {showFee && (
              <div className="grid gap-2">
                <Label htmlFor="p-fee">Varsayılan ücret (₺)</Label>
                <Input id="p-fee" name="defaultFee" type="number" inputMode="decimal" min={0} step="0.01" defaultValue={program?.default_fee ?? ''} />
                {err('defaultFee')}
              </div>
            )}
            <div className="grid gap-2">
              <Label htmlFor="p-code">
                Kod <span className="font-normal text-muted-foreground">(isteğe bağlı)</span>
              </Label>
              <Input id="p-code" name="code" defaultValue={program?.code ?? ''} maxLength={20} />
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="p-desc">Açıklama</Label>
            <Textarea id="p-desc" name="description" rows={2} defaultValue={program?.description ?? ''} />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              {isEdit ? 'Kaydet' : 'Ekle'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
