import { Skeleton } from '@/components/ui/skeleton'

export default function Loading() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-[480px] w-full" />
    </div>
  )
}
