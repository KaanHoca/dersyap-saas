'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { AlertCircle, Loader2, Megaphone } from 'lucide-react'

import { duyuruGonder } from './actions'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

type Hedef = 'all_guardians' | 'group' | 'all_students'
type Kanal = 'sms' | 'email' | 'whatsapp'

const HEDEF_ETIKETLERI: Record<Hedef, string> = {
  all_guardians: 'Tüm veliler',
  group: 'Bir grup',
  all_students: 'Öğrenciler',
}

export function DuyuruDialog({ tenantSlug, gruplar, kanallar, varsayilanKanal, grupAdi }: {
  tenantSlug: string
  gruplar: { id: string; label: string }[]
  /** Yalnız açık olan kanallar. */
  kanallar: { value: Kanal; label: string }[]
  varsayilanKanal: Kanal
  grupAdi: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const [audience, setAudience] = useState<Hedef>('all_guardians')
  const [classGroupId, setClassGroupId] = useState('')
  const [channel, setChannel] = useState<Kanal>(varsayilanKanal)

  const hedefItems = { ...HEDEF_ETIKETLERI, group: grupAdi }
  const kanalItems = Object.fromEntries(kanallar.map((k) => [k.value, k.label]))
  const grupItems = Object.fromEntries(gruplar.map((g) => [g.id, g.label]))

  function gonder(fd: FormData) {
    setError('')
    startTransition(async () => {
      const r = await duyuruGonder(tenantSlug, {
        title: String(fd.get('title') ?? ''),
        body: String(fd.get('body') ?? ''),
        audience,
        channel,
        classGroupId: audience === 'group' ? classGroupId || null : null,
      })
      if (r.error) { setError(r.error); return }
      setOpen(false)
      toast.success(`${r.recipientCount ?? 0} alıcıya kuyruğa alındı.`, {
        action: {
          label: 'Mesajlar',
          onClick: () => router.push(`/${tenantSlug}/mesajlar`),
        },
      })
      router.refresh()
    })
  }

  return (
    <Dialog open={open} onOpenChange={(n) => { setOpen(n); if (n) setError('') }}>
      <DialogTrigger render={<Button />}>
        <Megaphone className="size-4" />Yeni duyuru
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Yeni duyuru</DialogTitle>
          <DialogDescription>
            Duyuru her alıcı için ayrı mesaj olarak kuyruğa alınır.{' '}
            <Link href={`/${tenantSlug}/mesajlar`} className="underline underline-offset-2">Mesajlar</Link> sayfasından izleyebilirsiniz.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); gonder(new FormData(e.currentTarget)) }} className="flex flex-col gap-4">
          {error && <Alert variant="destructive"><AlertCircle /><AlertDescription>{error}</AlertDescription></Alert>}
          <div className="grid gap-2">
            <Label htmlFor="d-title">Başlık *</Label>
            <Input id="d-title" name="title" required maxLength={200} autoFocus />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="d-body">Metin *</Label>
            <Textarea id="d-body" name="body" rows={5} required maxLength={2000}
              placeholder="Merhaba {{alici}}, {{ogrenci}} ile ilgili duyuru…" />
            <p className="text-xs text-muted-foreground">
              Yer tutucular: {'{{alici}}'}, {'{{ogrenci}}'}, {'{{kurum}}'} — her alıcı için doldurulur.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>Hedef *</Label>
              <Select items={hedefItems} value={audience} onValueChange={(v) => setAudience((v ?? 'all_guardians') as Hedef)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(hedefItems) as Hedef[]).map((k) => (
                    <SelectItem key={k} value={k}>{hedefItems[k]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Kanal *</Label>
              <Select items={kanalItems} value={channel} onValueChange={(v) => setChannel((v ?? varsayilanKanal) as Kanal)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {kanallar.map((k) => <SelectItem key={k.value} value={k.value}>{k.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          {audience === 'group' && (
            <div className="grid gap-2">
              <Label>{grupAdi} *</Label>
              <Select items={grupItems} value={classGroupId} onValueChange={(v) => setClassGroupId(v ?? '')}>
                <SelectTrigger><SelectValue placeholder={`${grupAdi} seçin`} /></SelectTrigger>
                <SelectContent>
                  {gruplar.map((g) => <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>İptal</Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}Gönder
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
