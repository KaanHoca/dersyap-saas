/** Deneme sınavı türleri ve net cezaları. computeNet için @/lib/exams kullanılır. */
export const MOCK_EXAM_TYPES = [
  { value: 'tyt', label: 'TYT', penalty: 4 },
  { value: 'ayt', label: 'AYT', penalty: 4 },
  { value: 'ydt', label: 'YDT', penalty: 4 },
  { value: 'lgs', label: 'LGS', penalty: 3 },
  { value: 'practice', label: 'Genel Deneme', penalty: 4 },
  { value: 'other', label: 'Diğer', penalty: 4 },
] as const

export function mockExamTypeLabel(v: string): string {
  return MOCK_EXAM_TYPES.find((e) => e.value === v)?.label ?? v
}
export function mockExamTypePenalty(v: string): number {
  return MOCK_EXAM_TYPES.find((e) => e.value === v)?.penalty ?? 4
}
