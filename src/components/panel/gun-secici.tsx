'use client'

import { WEEKDAYS } from '@/lib/schedule'
import { cn } from '@/lib/utils'

/** Haftanın 7 günü için açma/kapama düğmeleri (1 = Pazartesi). */
export function GunSecici({
  value,
  onChange,
  ton = 'acik',
  disabled,
  'aria-label': ariaLabel,
}: {
  value: number[]
  onChange: (gunler: number[]) => void
  /** acik: seçili gün vurgulu (açık günler); izin: seçili gün gri (izin günleri). */
  ton?: 'acik' | 'izin'
  disabled?: boolean
  'aria-label'?: string
}) {
  const secili = new Set(value)
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label={ariaLabel}>
      {WEEKDAYS.map((g) => {
        const on = secili.has(g.value)
        return (
          <button
            key={g.value}
            type="button"
            disabled={disabled}
            aria-pressed={on}
            title={g.label}
            onClick={() => {
              const next = new Set(secili)
              if (on) next.delete(g.value)
              else next.add(g.value)
              onChange([...next].sort((a, b) => a - b))
            }}
            className={cn(
              'h-8 min-w-11 rounded-md px-2 text-xs font-medium transition-colors disabled:opacity-50 shadow-xs',
              on
                ? ton === 'acik'
                  ? 'border-primary/50 bg-primary/15 text-foreground'
                  : 'border-foreground/20 bg-muted-foreground/25 text-foreground line-through decoration-foreground/40'
                : 'text-muted-foreground hover:bg-muted',
            )}
          >
            {g.short}
          </button>
        )
      })}
    </div>
  )
}
