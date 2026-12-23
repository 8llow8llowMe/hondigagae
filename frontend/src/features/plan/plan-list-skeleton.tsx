import { Skeleton } from '@/components/skeleton'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'

/** 일정 목록의 자리 — 768 부터 다가오는 일정과 지난 일정이 나란히 선다 */
export function PlanListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-11 md:grid md:grid-cols-2 md:gap-10 lg:gap-16">
      {[1, rows].map((count, column) => (
        <div key={column} className={INSET_CLASS.card}>
          <Skeleton className="h-7 w-28" />
          <ul className="mt-2">
            {Array.from({ length: count }, (_, index) => (
              <li
                key={index}
                className={cn('flex flex-col gap-2 py-4', index > 0 && 'border-border border-t')}
              >
                <Skeleton className="h-6 w-48 max-w-full" />
                <Skeleton className="h-4 w-56 max-w-full" />
                <Skeleton className="h-4 w-16" />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
