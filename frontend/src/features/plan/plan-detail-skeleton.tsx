import { Skeleton } from '@/components/skeleton'

/** 판정 문장 두 줄이 올 자리 */
export function PlanDayVerdictSkeleton() {
  return (
    <div aria-hidden className="mt-2 flex flex-col gap-2">
      <Skeleton className="h-4 w-full max-w-md" />
      <Skeleton className="h-4 w-2/3 max-w-sm" />
    </div>
  )
}

/** 일정 상세의 로딩 골격. 머리 → 일자 칩 → 지도와 시간 줄, lg 에서는 오른쪽 열까지 같은 자리다 */
export function PlanDetailSkeleton() {
  return (
    <div aria-hidden className="px-6 md:px-0">
      <div className="flex h-12 items-center">
        <Skeleton className="h-4 w-24" />
      </div>
      <Skeleton className="h-4 w-20" />
      <Skeleton className="mt-2 h-9 w-64 max-w-full" />
      <Skeleton className="mt-3 h-4 w-80 max-w-full" />
      <div className="mt-6 flex gap-2">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-11 w-24 rounded-full" />
        ))}
      </div>
      <div className="mt-6 grid grid-cols-1 gap-11 lg:grid-cols-[1fr_340px] lg:gap-16">
        <div>
          <Skeleton className="h-55 w-full" />
          <Skeleton className="mt-11 h-7 w-40" />
          <PlanDayVerdictSkeleton />
          <div className="mt-8 flex flex-col gap-8">
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex gap-4">
                <Skeleton className="h-4 w-9 shrink-0" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-6 w-48 max-w-full" />
                  <Skeleton className="h-4 w-32" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="hidden flex-col gap-4 lg:flex">
          <Skeleton className="h-13 w-full" />
          <Skeleton className="mt-8 h-7 w-32" />
          <Skeleton className="h-4 w-full" />
        </div>
      </div>
    </div>
  )
}
