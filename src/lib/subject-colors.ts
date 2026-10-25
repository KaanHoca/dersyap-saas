/**
 * Branş renk paleti.
 *
 * Temayla uyumlu, birbirinden ayırt edilebilir pastel tonlar. Takvimde ve
 * listelerde dersleri renkle ayırmak için kullanılır. Yeni branşa sırayla
 * atanır; kullanıcı isterse değiştirir.
 */
export const SUBJECT_COLORS = [
  '#7fc8f3', // bebek mavisi (marka)
  '#f6a5c0', // pembe
  '#a8d5a2', // yeşil
  '#f5c26b', // amber
  '#b8a1e3', // mor
  '#f29c8e', // mercan
  '#7fd4c8', // turkuaz
  '#e3b587', // ten
  '#9db8e0', // gök
  '#d4a5d4', // lila
] as const

/** Listede sıradaki branşa atanacak varsayılan rengi verir. */
export function defaultSubjectColor(index: number): string {
  return SUBJECT_COLORS[index % SUBJECT_COLORS.length]!
}
