'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Plus, Search, UserPlus } from 'lucide-react'
import { toast } from 'sonner'

import { ogrenciKaydet } from '../actions'
import { createClient } from '@/lib/supabase/client'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

type Result = {
  id: string
  full_name: string
  student_no: string | null
  grade_level: string | null
}

function initials(name: string): string {
  const p = name.trim().split(/\s+/).filter(Boolean)
  if (!p.length) return '?'
  return ((p[0]![0] ?? '') + (p.length > 1 ? p[p.length - 1]![0] : '')).toLocaleUpperCase('tr-TR')
}

/**
 * Gruba öğrenci ekleme dialog'u.
 *
 * search_students RPC'siyle canlı arama yapar (aksan duyarsız), tarayıcı
 * istemcisi üzerinden — sonuçlar RLS'ten geçtiği için yalnızca bu kurumun
 * öğrencileri görünür. Zaten kayıtlı öğrenciyi eklemek 23505 döner ve uyarılır.
 */
export function OgrenciEkle({
  tenantSlug,
  tenantId,
  grupId,
  studentTerm,
}: {
  tenantSlug: string
  tenantId: string
  grupId: string
  studentTerm: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Result[]>([])
  const [searching, setSearching] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [addingId, setAddingId] = useState<string | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!open) return
    if (debounceRef.current) clearTimeout(debounceRef.current)

    debounceRef.current = setTimeout(async () => {
      setSearching(true)
      const supabase = createClient()
      const { data } = await supabase.rpc('search_students', {
        p_tenant_id: tenantId,
        p_query: query || undefined,
        p_status: 'active',
        p_branch_id: undefined,
        p_limit: 8,
        p_offset: 0,
      })
      setResults(
        (data ?? []).map((s: Result) => ({
          id: s.id,
          full_name: s.full_name,
          student_no: s.student_no,
          grade_level: s.grade_level,
        })),
      )
      setSearching(false)
    }, 300)

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [query, open, tenantId])

  function ekle(studentId: string) {
    setAddingId(studentId)
    startTransition(async () => {
      const r = await ogrenciKaydet(tenantSlug, grupId, studentId)
      setAddingId(null)
      if (r.error) {
        toast.error(r.error)
      } else {
        toast.success('Öğrenci gruba eklendi.')
        router.refresh()
        // Eklenen öğrenciyi listeden çıkar ki tekrar eklenmesin
        setResults((prev) => prev.filter((s) => s.id !== studentId))
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) { setQuery(''); setResults([]) } }}>
      <DialogTrigger render={<Button size="sm" />}>
        <UserPlus className="size-4" />
        {studentTerm} Ekle
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Gruba {studentTerm.toLocaleLowerCase('tr-TR')} ekle</DialogTitle>
        </DialogHeader>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="İsim veya numara ile ara…"
            className="pl-9"
            autoFocus
          />
        </div>

        <div className="flex max-h-72 flex-col gap-1 overflow-y-auto">
          {searching ? (
            <div className="flex items-center justify-center py-8 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
            </div>
          ) : results.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              {query ? 'Eşleşen öğrenci yok.' : 'Aramak için yazın.'}
            </p>
          ) : (
            results.map((s) => (
              <div
                key={s.id}
                className="flex items-center gap-3 rounded-lg p-2 hover:bg-muted/50"
              >
                <Avatar className="size-8">
                  <AvatarFallback className="text-xs">{initials(s.full_name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{s.full_name}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {[s.student_no, s.grade_level].filter(Boolean).join(' · ') || '—'}
                  </div>
                </div>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => ekle(s.id)}
                  disabled={isPending && addingId === s.id}
                  aria-label="Ekle"
                >
                  {isPending && addingId === s.id ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Plus className="size-4" />
                  )}
                </Button>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
