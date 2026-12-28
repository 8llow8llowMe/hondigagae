import { Skeleton } from '@/components/skeleton'
import { PageHead, PageShell } from '@/features/plan/page-shell'
import { WalkCourseCardGrid } from '@/features/walk-course/walk-course-row'
import {
  WALK_COURSE_SKELETON_COUNT,
  WalkCourseRowSkeleton,
} from '@/features/walk-course/walk-course-row-skeleton'
import { messages } from '@/lib/messages'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'

/** 코스 목록의 자리 — 제목은 조건과 무관하게 같아 뼈대로 가리지 않는다 */
export default function WalkCoursesLoading() {
  return (
    <PageShell aria-busy>
      <PageHead
        back={{ href: '/', label: messages.walkCourse.backHome }}
        title={messages.walkCourse.pageTitle}
        lead={messages.walkCourse.listDescription}
      />
      <div aria-hidden className={cn('mt-4 flex gap-2', INSET_CLASS.card)}>
        {['w-26', 'w-15', 'w-15'].map((width, index) => (
          <Skeleton key={index} className={cn('h-11 rounded-full', width)} />
        ))}
      </div>
      <div
        aria-hidden
        className={cn('mt-3 flex min-h-11 items-center justify-between', INSET_CLASS.card)}
      >
        <Skeleton className="h-5 w-56" />
        <Skeleton className="h-5 w-24" />
      </div>
      <WalkCourseCardGrid aria-busy>
        {Array.from({ length: WALK_COURSE_SKELETON_COUNT }, (_, index) => (
          <WalkCourseRowSkeleton key={index} />
        ))}
      </WalkCourseCardGrid>
    </PageShell>
  )
}
