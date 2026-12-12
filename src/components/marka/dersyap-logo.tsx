import { useId } from 'react'
import { cn } from '@/lib/utils'

/*
 * DersYap markası: Devoloria'nın DV monogramıyla aynı dilde çizilmiş DY.
 * Kaynak dosyalar ve üretici: tasarim/logo/ (ayarlar.json + dy2.py).
 * Simge küçük boylar için ayrıca çizildi (48'lik ızgara, ölçüler 3'ün katı);
 * büyük logonun küçültülmüşü değildir, birbirinin yerine kullanmayın.
 */

const LOGO_YOLLARI = [
  'M4,6 H52 A33 33 0 0 1 78.16,18.88 L94.59,40.24 L120.92,6 H143.63 L103.59,58.06 L103.59,94 L85.59,94 L85.59,58.06 L63.89,29.85 A15 15 0 0 0 52,24 H17.85 Z',
  'M13,38.4 H31 V76 H40 A11 11 0 0 0 48.72,71.71 L69.25,45.02 L80.6,59.78 L62.99,82.68 A29 29 0 0 1 40,94 H13 Z',
]

const SIMGE_YOLLARI = [
  'M3,9 H13 A10 10 0 0 1 20.55,12.44 L29.53,22.77 L37.63,9 H44.59 L33,28.7 L33,39 L27,39 L27,29.01 L16.02,16.38 A4 4 0 0 0 13,15 H8.22 Z',
  'M3,9 H9 V33 H12 A7 7 0 0 0 16.82,31.07 L21.2,26.91 L25.15,31.44 L20.95,35.42 A13 13 0 0 1 12,39 H3 Z',
]

/** Geniş DY monogramı. Yüksekliği className ile verin (ör. h-7); genişlik orana göre gelir. */
export function DersYapLogo({
  className,
  tekRenk = false,
}: {
  className?: string
  /** true: renk geçişi yerine currentColor (metin rengi) kullanılır. */
  tekRenk?: boolean
}) {
  const id = useId()
  const dolgu = tekRenk ? 'currentColor' : `url(#${id})`
  return (
    <svg viewBox="2 4 143.63 92" aria-hidden="true" className={cn('h-8 w-auto shrink-0', className)}>
      {!tekRenk && (
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="4" y1="94" x2="143.63" y2="6">
            <stop offset="0" stopColor="#23366B" />
            <stop offset="0.5" stopColor="#3D6FB6" />
            <stop offset="1" stopColor="#7EC4EE" />
          </linearGradient>
        </defs>
      )}
      {LOGO_YOLLARI.map((d) => (
        <path key={d} d={d} fill={dolgu} />
      ))}
    </svg>
  )
}

/** Kare uygulama simgesi (lacivert zemin, açık mavi DY). Boyutu className ile verin (ör. size-8). */
export function DersYapSimge({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={cn('size-8 shrink-0', className)}>
      <rect width="48" height="48" rx="11" fill="#1E2B4D" />
      {SIMGE_YOLLARI.map((d) => (
        <path key={d} d={d} fill="#9CCEF0" />
      ))}
    </svg>
  )
}
