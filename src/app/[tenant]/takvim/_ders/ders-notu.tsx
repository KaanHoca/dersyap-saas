'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Loader2, Save } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { dersNotuKaydet } from './actions'

/** Öğretmenin ders notu: çalışılan konu + sonraki derse not/ödev. */
export function DersNotu({
  tenantSlug,
  sessionId,
  topic,
  notes,
  readOnly,
}: {
  tenantSlug: string
  sessionId: string
  topic: string | null
  notes: string | null
  readOnly?: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [t, setT] = useState(topic ?? '')
  const [n, setN] = useState(notes ?? '')
  const dirty = t !== (topic ?? '') || n !== (notes ?? '')

  function kaydet() {
    startTransition(async () => {
      const r = await dersNotuKaydet(tenantSlug, sessionId, t, n)
      if (r.error) toast.error(r.error)
      else { toast.success('Ders notu kaydedildi.'); router.refresh() }
    })
  }

  if (readOnly) {
    return (
      <div className="flex flex-col gap-2 text-sm">
        <div><span className="text-muted-foreground">Konu: </span>{topic || '—'}</div>
        <div className="whitespace-pre-wrap"><span className="text-muted-foreground">Not: </span>{notes || '—'}</div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-2">
        <Label htmlFor="dn-topic">Derste çalışılan</Label>
        <Input id="dn-topic" value={t} onChange={(e) => setT(e.target.value)} placeholder="Gam çalışması, Für Elise 1. bölüm…" maxLength={200} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="dn-notes">Sonraki derse not / ödev</Label>
        <Textarea id="dn-notes" rows={3} value={n} onChange={(e) => setN(e.target.value)} maxLength={2000} />
      </div>
      <div>
        <Button size="sm" onClick={kaydet} disabled={isPending || !dirty}>
          {isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}Kaydet
        </Button>
      </div>
    </div>
  )
}
