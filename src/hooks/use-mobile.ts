import * as React from 'react'

const MOBILE_BREAKPOINT = 768
const MOBILE_QUERY = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(MOBILE_QUERY)
  mql.addEventListener('change', onChange)
  return () => mql.removeEventListener('change', onChange)
}

function getSnapshot() {
  return window.matchMedia(MOBILE_QUERY).matches
}

/** Sunucuda medya sorgusu yok; masaüstü varsayılıyor. */
function getServerSnapshot() {
  return false
}

/**
 * Ekranın mobil genişlikte olup olmadığı.
 *
 * useSyncExternalStore kullanılıyor: effect içinde setState çağırmak ilk
 * render'dan sonra ikinci bir render tetikler ve kenar menü açılışta bir kare
 * yanlış modda görünür.
 */
export function useIsMobile() {
  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
