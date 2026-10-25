/** Sınav modülü sabitleri ve net hesabı. */
export const EXAM_TYPES = [
  { value: 'tyt', label: 'TYT', penalty: 4 },
  { value: 'ayt', label: 'AYT', penalty: 4 },
  { value: 'lgs', label: 'LGS', penalty: 3 },
  { value: 'practice', label: 'Deneme', penalty: 4 },
  { value: 'quiz', label: 'Kısa sınav', penalty: 4 },
  { value: 'other', label: 'Diğer', penalty: 4 },
] as const

export function examTypeLabel(v: string): string {
  return EXAM_TYPES.find((e) => e.value === v)?.label ?? v
}
export function examTypePenalty(v: string): number {
  return EXAM_TYPES.find((e) => e.value === v)?.penalty ?? 4
}

/** Net = doğru - yanlış / ceza. Negatifse 0'a çekilmez (bazı sistemler ister). */
export function computeNet(correct: number, wrong: number, penalty: number): number {
  const net = correct - (penalty > 0 ? wrong / penalty : 0)
  return Math.round(net * 100) / 100
}
