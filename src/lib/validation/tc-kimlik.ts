/**
 * T.C. kimlik numarası doğrulaması.
 *
 * Numaranın gerçekten var olduğunu kanıtlamaz — bunu yalnızca NVİ sorgusu
 * yapar. Ama yanlış yazılmış numaraların büyük kısmını kayıt anında yakalar;
 * hatalı kimlik numarası sözleşme ve fatura aşamasında sorun çıkarır.
 *
 * Kural:
 *   - 11 hane, ilk hane 0 olamaz
 *   - 10. hane: (tek sıradakilerin toplamı × 7 − çift sıradakilerin toplamı) mod 10
 *   - 11. hane: ilk 10 hanenin toplamı mod 10
 */
export function isValidTcKimlik(value: string): boolean {
  const digits = value.trim()

  if (!/^[1-9][0-9]{10}$/.test(digits)) {
    return false
  }

  const n = digits.split('').map(Number)

  const oddSum = n[0]! + n[2]! + n[4]! + n[6]! + n[8]!
  const evenSum = n[1]! + n[3]! + n[5]! + n[7]!

  const tenth = (oddSum * 7 - evenSum) % 10
  if (tenth !== n[9]) {
    return false
  }

  const firstTenSum = n.slice(0, 10).reduce((total, digit) => total + digit, 0)
  return firstTenSum % 10 === n[10]
}

/** Ekranda gösterirken ortayı gizler: 123****8901 */
export function maskTcKimlik(value: string | null | undefined): string {
  if (!value || value.length !== 11) return '—'
  return `${value.slice(0, 3)}****${value.slice(7)}`
}
