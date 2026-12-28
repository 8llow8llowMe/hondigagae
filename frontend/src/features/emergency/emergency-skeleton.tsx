import { Skeleton } from '@/components/skeleton'
import { FACILITY_LIST_CLASS } from '@/features/emergency/later-facilities'
import { type Inset, INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'

const ROW_COUNT = 6

/** 나머지 목록의 자리 — 제목 한 줄과 행 여섯. 완료 화면과 같은 칸 나눔을 쓴다 */
export function EmergencySkeleton({ inset = 'card' }: { inset?: Inset }) {
  return (
    <div aria-hidden>
      <div className={cn('flex flex-col gap-2', INSET_CLASS[inset])}>
        <Skeleton variant="text" className="h-6 w-44" />
        <Skeleton variant="text" className="h-4 w-60" />
      </div>
      <ul className={FACILITY_LIST_CLASS}>
        {Array.from({ length: ROW_COUNT }, (_, index) => (
          <li key={index} className={INSET_CLASS[inset]}>
            <div className="flex items-center gap-4 py-4">
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton variant="text" className="h-5 w-3/5" />
                <Skeleton variant="text" className="h-4 w-4/5" />
                <Skeleton variant="text" className="h-4 w-2/5" />
              </div>
              <Skeleton className="size-11.5 shrink-0 rounded-full" />
              <Skeleton className="size-11.5 shrink-0 rounded-full" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** 맨 앞 한 곳의 자리 */
export function FeatureSkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-2">
      <Skeleton variant="text" className="h-5 w-20" />
      <Skeleton variant="text" className="h-7 w-4/5" />
      <Skeleton variant="text" className="h-4 w-3/5" />
      <div className="mt-2 flex max-w-115 gap-2">
        <Skeleton className="h-13 flex-1 rounded-md" />
        <Skeleton className="size-13 rounded-md" />
      </div>
    </div>
  )
}
