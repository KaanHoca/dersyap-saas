'use client'

import { useState, useTransition } from 'react'
import { AlertCircle, Loader2 } from 'lucide-react'

import type { OgrenciFormState } from './actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { ButtonLink } from '@/components/ui/button-link'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
import {
  GRADE_LEVELS,
  GUARDIAN_RELATIONSHIPS,
  STUDENT_SOURCES,
  STUDENT_STATUS_OPTIONS,
} from '@/lib/students'

type Branch = { id: string; name: string }

export type OgrenciFormValues = {
  first_name?: string
  last_name?: string
  student_no?: string | null
  national_id?: string | null
  birth_date?: string | null
  gender?: string | null
  phone?: string | null
  email?: string | null
  school_name?: string | null
  grade_level?: string | null
  address?: string | null
  city?: string | null
  district?: string | null
  branch_id?: string | null
  status?: string | null
  source?: string | null
  notes?: string | null
}

export type OgrenciFormOzellikleri = {
  identity: boolean
  studentNo: boolean
  schoolInfo: boolean
  address: boolean
  source: boolean
}

type Props = {
  action: (state: OgrenciFormState, formData: FormData) => Promise<OgrenciFormState>
  branches: Branch[]
  cancelHref: string
  submitLabel: string
  studentTerm: string
  /** Düzenlemede mevcut değerler; eklemede boş. */
  defaults?: OgrenciFormValues
  /** Ekleme ekranında veli alanları gösterilir; düzenlemede veliler ayrı yönetilir. */
  showGuardian?: boolean
  /** Kurumun açık özellikleri; kapalı özelliğin alanları formda yer almaz. */
  ozellikler: OgrenciFormOzellikleri
  /** T.C. Kimlik No zorunlu mu (students.require_national_id). */
  nationalIdRequired?: boolean
  /** Yeni kayıtta varsayılan durum (students.default_student_status). */
  newDefaultStatus?: string
}

/** Zod hata mesajını ilgili alanın altında gösterir. */
function FieldError({ name, errors }: { name: string; errors?: Record<string, string> }) {
  const msg = errors?.[name]
  if (!msg) return null
  return <p className="text-xs text-destructive">{msg}</p>
}

export function OgrenciFormu({
  action,
  branches,
  cancelHref,
  submitLabel,
  studentTerm,
  defaults = {},
  showGuardian = false,
  ozellikler,
  nationalIdRequired = false,
  newDefaultStatus = 'active',
}: Props) {
  const [isPending, startTransition] = useTransition()
  const [state, setState] = useState<OgrenciFormState>({})
  const fe = state.fieldErrors

  // React 19'un form-action reset'ini atlamak için elle gönderiyoruz; böylece
  // doğrulama hatasında kullanıcının girdiği veri kaybolmaz. Başarıda action
  // sunucu tarafında yönlendirir (redirect), dönüş beklenmez.
  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const result = await action(state, formData)
      if (result) setState(result)
    })
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        handleSubmit(new FormData(e.currentTarget))
      }}
      className="flex flex-col gap-5"
    >
      {state.error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}

      {/* Kimlik bilgileri */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Kimlik bilgileri</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="firstName">Ad *</Label>
            <Input id="firstName" name="firstName" defaultValue={defaults.first_name ?? ''} required />
            <FieldError name="firstName" errors={fe} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="lastName">Soyad *</Label>
            <Input id="lastName" name="lastName" defaultValue={defaults.last_name ?? ''} required />
            <FieldError name="lastName" errors={fe} />
          </div>
          {ozellikler.identity && (
            <>
            <div className="grid gap-2">
              <Label htmlFor="nationalId">T.C. Kimlik No{nationalIdRequired && ' *'}</Label>
              <Input
                id="nationalId"
                name="nationalId"
                inputMode="numeric"
                maxLength={11}
                defaultValue={defaults.national_id ?? ''}
                placeholder="11 haneli"
                required={nationalIdRequired}
              />
              <FieldError name="nationalId" errors={fe} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="birthDate">Doğum tarihi</Label>
              <Input id="birthDate" name="birthDate" type="date" defaultValue={defaults.birth_date ?? ''} />
              <FieldError name="birthDate" errors={fe} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="gender">Cinsiyet</Label>
              <Select name="gender" defaultValue={defaults.gender ?? ''} items={{ female: 'Kız', male: 'Erkek', other: 'Diğer' }}>
                <SelectTrigger id="gender">
                  <SelectValue placeholder="Seçin" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="female">Kız</SelectItem>
                  <SelectItem value="male">Erkek</SelectItem>
                  <SelectItem value="other">Diğer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            </>
          )}
          {ozellikler.studentNo && (
            <div className="grid gap-2">
              <Label htmlFor="studentNo">Öğrenci No</Label>
              <Input id="studentNo" name="studentNo" defaultValue={defaults.student_no ?? ''} />
              <FieldError name="studentNo" errors={fe} />
            </div>
          )}
        </CardContent>
      </Card>

      {/* İletişim ve eğitim */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">İletişim ve eğitim</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="phone">Telefon</Label>
            <Input id="phone" name="phone" type="tel" inputMode="tel" defaultValue={defaults.phone ?? ''} placeholder="05XX XXX XX XX" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="email">E-posta</Label>
            <Input id="email" name="email" type="email" defaultValue={defaults.email ?? ''} />
            <FieldError name="email" errors={fe} />
          </div>
          {ozellikler.schoolInfo && (
            <>
            <div className="grid gap-2">
              <Label htmlFor="schoolName">Okul</Label>
              <Input id="schoolName" name="schoolName" defaultValue={defaults.school_name ?? ''} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="gradeLevel">Sınıf / seviye</Label>
              <Select name="gradeLevel" defaultValue={defaults.grade_level ?? ''} items={Object.fromEntries(GRADE_LEVELS.map((g) => [g, g]))}>
                <SelectTrigger id="gradeLevel">
                  <SelectValue placeholder="Seçin" />
                </SelectTrigger>
                <SelectContent>
                  {GRADE_LEVELS.map((g) => (
                    <SelectItem key={g} value={g}>{g}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            </>
          )}
          {ozellikler.address && (
            <>
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="address">Adres</Label>
              <Input id="address" name="address" defaultValue={defaults.address ?? ''} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="city">İl</Label>
              <Input id="city" name="city" defaultValue={defaults.city ?? ''} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="district">İlçe</Label>
              <Input id="district" name="district" defaultValue={defaults.district ?? ''} />
            </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Veli — yalnızca yeni kayıtta */}
      {showGuardian && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Veli bilgileri</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="guardianFirstName">Veli adı</Label>
              <Input id="guardianFirstName" name="guardianFirstName" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="guardianLastName">Veli soyadı</Label>
              <Input id="guardianLastName" name="guardianLastName" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="guardianPhone">Veli telefonu</Label>
              <Input id="guardianPhone" name="guardianPhone" type="tel" inputMode="tel" placeholder="05XX XXX XX XX" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="guardianRelationship">Yakınlık</Label>
              <Select name="guardianRelationship" defaultValue="parent" items={Object.fromEntries(GUARDIAN_RELATIONSHIPS.map((r) => [r.value, r.label]))}>
                <SelectTrigger id="guardianRelationship">
                  <SelectValue placeholder="Seçin" />
                </SelectTrigger>
                <SelectContent>
                  {GUARDIAN_RELATIONSHIPS.map((r) => (
                    <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground sm:col-span-2">
              Veli adını girerseniz kayıtla birlikte oluşturulur ve birincil veli
              olarak bağlanır. Sonra detay sayfasından düzenleyebilirsiniz.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Kayıt durumu */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Kayıt bilgileri</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="status">Durum</Label>
            <Select name="status" defaultValue={defaults.status ?? newDefaultStatus} items={Object.fromEntries(STUDENT_STATUS_OPTIONS.map((o) => [o.value, o.label]))}>
              <SelectTrigger id="status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STUDENT_STATUS_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {ozellikler.source && (
            <div className="grid gap-2">
              <Label htmlFor="source">Nereden geldi?</Label>
              <Select name="source" defaultValue={defaults.source ?? ''} items={Object.fromEntries(STUDENT_SOURCES.map((s) => [s, s]))}>
                <SelectTrigger id="source">
                  <SelectValue placeholder="Seçin" />
                </SelectTrigger>
                <SelectContent>
                  {STUDENT_SOURCES.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {branches.length > 1 && (
            <div className="grid gap-2">
              <Label htmlFor="branchId">Şube</Label>
              <Select name="branchId" defaultValue={defaults.branch_id ?? ''} items={Object.fromEntries(branches.map((b) => [b.id, b.name]))}>
                <SelectTrigger id="branchId">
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
          <div className="grid gap-2 sm:col-span-2">
            <Label htmlFor="notes">Notlar</Label>
            <Textarea id="notes" name="notes" rows={3} defaultValue={defaults.notes ?? ''} />
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-2">
        <ButtonLink href={cancelHref} variant="ghost">
          İptal
        </ButtonLink>
        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="size-4 animate-spin" />}
          {submitLabel}
        </Button>
        <span className="sr-only">{studentTerm}</span>
      </div>
    </form>
  )
}
