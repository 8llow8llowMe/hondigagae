import { Skeleton } from '@/components/skeleton'
import { type Inset, INSET_CLASS } from '@/lib/ui/inset'

/** `PlaceRow` 의 골격. 사진 칸과 행 간격이 같아야 불러온 뒤 목록이 밀리지 않는다 */
export function PlaceRowSkeleton({ inset = 'card' }: { inset?: Inset }) {
  return (
    <li className={INSET_CLASS[inset]}>
      <div className="flex items-center gap-4 py-4">
        <Skeleton variant="thumbnail" className="size-23 shrink-0 rounded-sm md:size-28" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Skeleton className="h-5 w-3/5" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-2/5" />
        </div>
      </div>
    </li>
  )
}
