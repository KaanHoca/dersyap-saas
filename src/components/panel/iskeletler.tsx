import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

/** Sayfa başlığı iskeleti (başlık + alt açıklama + sağ eylem). */
export function SayfaBasligiIskeleti({ action = true }: { action?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>
      {action && <Skeleton className="h-9 w-32 rounded-lg" />}
    </div>
  )
}

/** Genel sayfa iskeleti — pano/karışık içerik için nötr fallback. */
export function SayfaIskeleti() {
  return (
    <div className="flex flex-col gap-6">
      <SayfaBasligiIskeleti />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="flex items-start gap-3">
              <Skeleton className="size-10 shrink-0 rounded-lg" />
              <div className="w-full space-y-2">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-6 w-16" />
                <Skeleton className="h-3 w-24" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="space-y-3 py-2">
              <Skeleton className="h-4 w-32" />
              {Array.from({ length: 4 }).map((_, j) => (
                <Skeleton key={j} className="h-9 w-full" />
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

/** Liste/tablo iskeleti — başlık + filtre + satırlar. */
export function ListeIskeleti({ rows = 6, filter = true }: { rows?: number; filter?: boolean }) {
  return (
    <div className="flex flex-col gap-5">
      <SayfaBasligiIskeleti />
      {filter && (
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-7 w-24 rounded-full" />
          ))}
        </div>
      )}
      <div className="overflow-hidden rounded-lg border shadow-xs">
        <div className="flex items-center gap-4 border-b bg-muted/40 px-4 py-2.5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="ml-auto h-3 w-16" />
          <Skeleton className="h-3 w-16" />
        </div>
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className={cn('flex items-center gap-3 px-4 py-3', i < rows - 1 && 'border-b border-border/60')}>
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="ml-auto h-6 w-20 rounded-md" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** Kart-ızgara iskeleti. */
export function IzgaraIskeleti({ count = 6 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-5">
      <SayfaBasligiIskeleti />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: count }).map((_, i) => (
          <Card key={i}>
            <CardContent className="flex items-start gap-3 p-4">
              <Skeleton className="size-10 shrink-0 rounded-lg" />
              <div className="w-full space-y-2">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3 w-36" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
