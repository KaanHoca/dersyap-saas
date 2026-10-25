/** Rehberlik görüşme türleri. */
export const GUIDANCE_TYPES: { value: string; label: string }[] = [
  { value: 'student', label: 'Öğrenci görüşmesi' },
  { value: 'parent', label: 'Veli görüşmesi' },
  { value: 'survey', label: 'Anket' },
  { value: 'observation', label: 'Gözlem' },
  { value: 'other', label: 'Diğer' },
]
export function guidanceTypeLabel(v: string): string {
  return GUIDANCE_TYPES.find((t) => t.value === v)?.label ?? v
}
