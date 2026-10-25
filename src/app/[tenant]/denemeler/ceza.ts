import type { TenantContext } from '@/lib/auth/types'
import { hasFeature } from '@/lib/modules/features'

/**
 * Net hesabında kullanılacak yanlış cezası paydası.
 *
 * `mock_exams.penalty` kapalıyken 0 döner: computeNet bunu "ceza yok"
 * (net = doğru) olarak yorumlar. Denemede saklı wrong_penalty silinmez;
 * özellik yeniden açılınca aynı değerle hesap devam eder.
 */
export function denemeCezasi(context: TenantContext, wrongPenalty: number | string): number {
  return hasFeature(context, 'mock_exams.penalty') ? Number(wrongPenalty) : 0
}
