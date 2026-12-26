import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// globals.css'teki nömorfik gölge sınıfları (neu-raised, neu-inset…) Tailwind'in
// gölge grubuna eklenir: bileşenin kendi shadow-xs'i, className ile verilen
// neu-* sınıfıyla çakışınca otomatik düşer. bg-neu renk, shadow-overlay gölge
// olarak tanınır.
const twMerge = extendTailwindMerge({
  extend: {
    theme: { color: ["neu"], shadow: ["overlay"] },
    classGroups: {
      shadow: [{ neu: ["raised", "raised-sm", "inset", "inset-sm"] }],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
