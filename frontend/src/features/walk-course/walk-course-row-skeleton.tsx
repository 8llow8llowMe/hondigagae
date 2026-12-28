import { Skeleton } from '@/components/skeleton'

export const WALK_COURSE_SKELETON_COUNT = 6

/** `WalkCourseRow` 와 같은 높이 */
export function WalkCourseRowSkeleton() {
  return (
    <li className="border-border border-b last:border-b-0 md:nth-last-2:odd:border-b-0">
      <div className="flex items-center gap-4 py-4">
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-16" />
        </div>
        <Skeleton className="h-5 w-14 shrink-0" />
      </div>
    </li>
  )
}
