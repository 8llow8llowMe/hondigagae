import { Skeleton } from '@/components/skeleton'

const ROW_COUNT = 5

/** 지도 옆 목록의 자리 — 행 모양은 `EmergencyMapPanel` 과 같다 */
export function EmergencyMapSkeleton() {
  return (
    <ul className="divide-border mt-6 divide-y" aria-hidden>
      {Array.from({ length: ROW_COUNT }, (_, index) => (
        <li key={index} className="flex items-center gap-4 py-4">
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton variant="text" className="h-5 w-3/5" />
            <Skeleton variant="text" className="h-4 w-4/5" />
            <Skeleton variant="text" className="h-4 w-2/5" />
          </div>
          <Skeleton className="size-11.5 shrink-0 rounded-full" />
          <Skeleton className="size-11.5 shrink-0 rounded-full" />
        </li>
      ))}
    </ul>
  )
}
