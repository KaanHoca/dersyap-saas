'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Gift, Loader2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { kurumHediye, kurumModulAcKapa } from '../../actions'

/** Kurumdaki bir modül için aç/kapa anahtarı ve hediye düğmesi. */
export function KurumModulKontrol({
  tenantId,
  moduleCode,
  moduleName,
  isCore,
  acik,
  hakVar,
  hediye,
  ucretli,
  planda,
}: {
  tenantId: string
  moduleCode: string
  moduleName: string
  isCore: boolean
  acik: boolean
  hakVar: boolean
  hediye: boolean
  ucretli: boolean
  /** Kurumun planına dahil mi (hediyeye gerek yok). */
  planda: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  function calistir(fn: () => Promise<{ error?: string }>, mesaj: string) {
    startTransition(async () => {
      const r = await fn()
      if (r.error) toast.error(r.error)
      else {
        toast.success(mesaj)
        router.refresh()
      }
    })
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      {isPending && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
      {!isCore && !ucretli && (
        hediye ? (
          <Button
            variant="ghost"
            size="sm"
            disabled={isPending}
            onClick={() => calistir(() => kurumHediye(tenantId, moduleCode, false), `“${moduleName}” hediyesi geri alındı.`)}
          >
            Hediyeyi geri al
          </Button>
        ) : (
          !planda && (
            <Button
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => calistir(() => kurumHediye(tenantId, moduleCode, true), `“${moduleName}” hediye edildi ve açıldı.`)}
            >
              <Gift className="size-3.5" />Hediye et
            </Button>
          )
        )
      )}
      <Switch
        checked={acik}
        disabled={isPending || isCore || !hakVar}
        onCheckedChange={(v) =>
          calistir(
            () => kurumModulAcKapa(tenantId, moduleCode, v),
            v ? `“${moduleName}” açıldı.` : `“${moduleName}” ve ona bağlı modüller kapatıldı.`,
          )
        }
        aria-label={`${moduleName} açık`}
        title={isCore ? 'Çekirdek modül kapatılamaz' : !hakVar ? 'Kurumun bu modüle hakkı yok' : undefined}
      />
    </div>
  )
}
