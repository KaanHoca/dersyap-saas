/** Kurum temaları. Değerler globals.css'teki :root:has([data-tema]) bloklarındadır. */
export const TEMALAR = [
  { kod: 'krem', ad: 'Krem ve bebek mavisi', aciklama: 'Sıcak, yumuşak; varsayılan', zemin: '#efebe2', vurgu: '#7fc8f3', yazi: '#006aa0' },
  { kod: 'sis', ad: 'Sis grisi ve çivit', aciklama: 'Serin, kurumsal, sade', zemin: '#e4e8ed', vurgu: '#405ec9', yazi: '#3552bc' },
  { kod: 'adacayi', ad: 'Adaçayı ve orman yeşili', aciklama: 'Sakin ve doğal', zemin: '#e5ece5', vurgu: '#237961', yazi: '#00654d' },
  { kod: 'kum', ad: 'Kum ve kiremit', aciklama: 'Sıcak, atölye havası', zemin: '#f2eae0', vurgu: '#d8714c', yazi: '#a73b15' },
  { kod: 'lavanta', ad: 'Lavanta ve mor', aciklama: 'Yaratıcı, müzik ve sanata yakın', zemin: '#eae8f1', vurgu: '#7250ba', yazi: '#6441a9' },
  { kod: 'gece', ad: 'Gece ve buz mavisi', aciklama: 'Koyu tema', zemin: '#282f35', vurgu: '#7bc8f6', yazi: '#82cefc' },
] as const

export type TemaKodu = (typeof TEMALAR)[number]['kod']

export function temaKodu(v: unknown): TemaKodu {
  return TEMALAR.some((t) => t.kod === v) ? (v as TemaKodu) : 'krem'
}
