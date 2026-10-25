import type { TenantContext } from '@/lib/auth/types'
import { hasFeature } from '@/lib/modules/features'

/**
 * Net hesabında kullanılacak yanlış cezası paydası.
 *
 * `performance.penalty` kapalıyken 0 döner: computeNet bunu "ceza yok"
 * (net = doğru) olarak yorumlar. Sınavda saklı wrong_penalty silinmez;
 * özellik yeniden açılınca aynı değerle hesap devam eder.
 */
export function sinavCezasi(context: TenantContext, wrongPenalty: number | string): number {
  return hasFeature(context, 'performance.penalty') ? Number(wrongPenalty) : 0
}
