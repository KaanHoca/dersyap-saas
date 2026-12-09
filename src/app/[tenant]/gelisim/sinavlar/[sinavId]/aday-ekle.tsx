'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2, UserPlus } from 'lucide-react'

import { adayEkle } from './actions'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

/** Aday ekleme: seçim temizlenir, art arda birden çok öğrenci eklenebilir. */
export function AdayEkle({ tenantSlug, sinavId, students }: {
  tenantSlug: string
  sinavId: string
  students: { id: string; name: string }[]
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [studentId, setStudentId] = useState('')
  const items = Object.fromEntries(students.map((s) => [s.id, s.name]))

  function ekle() {
    if (!studentId) { toast.error('Öğrenci seçin.'); return }
    startTransition(async () => {
      const r = await adayEkle(tenantSlug, sinavId, studentId)
      if (r.error) toast.error(r.error)
      else { setStudentId(''); toast.success('Aday eklendi.'); router.refresh() }
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select items={items} value={studentId} onValueChange={(v) => setStudentId(v ?? '')}>
        <SelectTrigger className="w-64"><SelectValue placeholder="Aday olarak öğrenci seçin" /></SelectTrigger>
        <SelectContent>
          {students.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
        </SelectContent>
      </Select>
      <Button onClick={ekle} disabled={isPending || !studentId}>
        {isPending ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}Aday ekle
      </Button>
    </div>
  )
}
