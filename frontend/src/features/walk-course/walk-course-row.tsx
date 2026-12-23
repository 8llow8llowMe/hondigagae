import Link from 'next/link'

import { formatCourseDistance } from '@/lib/format/distance'
import { type Inset, INSET_CLASS } from '@/lib/ui/inset'
import { walkCourseFilterHref } from '@/lib/url/walk-course-filters'
import { cn } from '@/lib/utils/cn'
import { spokenDuration, spokenRoute } from '@/lib/walk-course/spoken'
import type { WalkCourseFilters, WalkCourseSummary } from '@/types/walk-course'

/** 코스 목록 — 모바일 1단, 768 부터 2단. 카드가 아니라 구분선으로 나눈 행이다 */
export function WalkCourseCardGrid({
  inset = 'card',
  children,
  ...aria
}: {
  'aria-busy'?: boolean | undefined
  inset?: Inset
  children: React.ReactNode
}) {
  return (
    <ul {...aria} className={cn('grid grid-cols-1 md:grid-cols-2 md:gap-x-10', INSET_CLASS[inset])}>
      {children}
    </ul>
  )
}

/**
 * 코스 한 줄 — 이름, 어디서 어디까지, 걷는 시간. 거리는 고르는 기준이라 오른쪽에 따로 세운다.
 * 사진은 상세에서 보여 준다.
 */
export function WalkCourseRow({
  course,
  filters,
}: {
  course: WalkCourseSummary
  /** 넘기면 상세가 이 조건을 알고 `코스 목록으로` 가 같은 목록으로 돌아온다 */
  filters?: WalkCourseFilters | undefined
}) {
  return (
    <li className="border-border border-b last:border-b-0 md:nth-last-2:odd:border-b-0">
      <Link
        href={
          filters === undefined
            ? `/olle/${course.walkCourseId}`
            : walkCourseFilterHref(`/olle/${course.walkCourseId}`, filters)
        }
        aria-label={`${course.courseLabel} ${course.name}`}
        className={cn(
          'flex h-full min-h-11 items-center gap-4 py-4 transition-colors',
          'hover:bg-band focus-visible:ring-brand-500 -mx-3 rounded-md px-3 focus-visible:ring-2 focus-visible:outline-none',
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-title-2 text-fg font-bold break-keep">
            {course.courseLabel} {course.name}
          </span>
          <span className="text-body-2 text-fg-muted break-keep">
            {spokenRoute(course.startEndPoint)}
          </span>
          <span className="text-body-2 text-fg tabular-nums">
            {spokenDuration(course.durationText)}
          </span>
        </span>
        <span className="text-body-1 text-fg shrink-0 font-semibold whitespace-nowrap tabular-nums">
          {formatCourseDistance(course.distanceKm)}
        </span>
      </Link>
    </li>
  )
}
