import Image from 'next/image'

import { PageHead } from '@/features/plan/page-shell'
import { formatCourseDistance } from '@/lib/format/distance'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'
import { walkCourseActivityFit } from '@/lib/walk-course/activity-fit'
import { spokenDuration, spokenLevels, spokenList, spokenRoute } from '@/lib/walk-course/spoken'
import type { WalkCourseDetail } from '@/types/walk-course'

/** 코스 사진. 있을 때만 본문 끝에 선다 */
export function WalkCourseHero({ image }: { image: string }) {
  return (
    <div className={INSET_CLASS.card}>
      <div className="bg-band relative aspect-video w-full overflow-hidden rounded-lg">
        <Image
          src={image}
          alt=""
          fill
          sizes="(min-width: 1024px) 720px, 100vw"
          className="object-cover"
        />
      </div>
    </div>
  )
}

export const WALK_COURSE_HEADING_ID = 'walk-course-detail-heading'

/** 코스 이름과 어디서 어디까지 걷는지 */
export function WalkCourseSummaryHeader({
  course,
  backHref,
}: {
  course: WalkCourseDetail
  backHref: string
}) {
  return (
    <PageHead
      back={{ href: backHref, label: messages.walkCourse.backToList }}
      titleId={WALK_COURSE_HEADING_ID}
      title={`${course.courseLabel} ${course.name}`}
      lead={spokenRoute(course.startEndPoint)}
    />
  )
}

/** 거리·걷는 시간 한 문장과 걸을 만한 활동량 */
export function WalkCourseFacts({ course }: { course: WalkCourseDetail }) {
  const activityFit = walkCourseActivityFit(course)

  return (
    <div className={INSET_CLASS.card}>
      <dl className="text-title-1 text-fg flex flex-wrap gap-x-1.5 font-bold tabular-nums">
        <div>
          <dt className="sr-only">{messages.walkCourse.distanceLabel}</dt>
          <dd>{formatCourseDistance(course.distanceKm)},</dd>
        </div>
        <div>
          <dt className="sr-only">{messages.walkCourse.durationLabel}</dt>
          <dd>{spokenDuration(course.durationText)}</dd>
        </div>
      </dl>
      {activityFit !== null && (
        <p className="text-body-1 text-fg-muted mt-1.5 break-keep">
          {activityFit.kind === 'known'
            ? messages.walkCourse.activityFit.replace('{levels}', spokenLevels(activityFit.levels))
            : messages.walkCourse.activityFitUnknown}
        </p>
      )}
    </div>
  )
}

/** 출처와 기준일 */
export function WalkCourseSourceLine({ course }: { course: WalkCourseDetail }) {
  const [before = '', after = ''] = fillTemplate(messages.walkCourse.source, {
    provider: spokenList(course.providerName),
  }).split('{date}')

  return (
    <p className={cn('text-caption text-fg-muted mt-8 break-keep', INSET_CLASS.card)}>
      {before}
      <time dateTime={course.baseDate}>{spokenDate(course.baseDate)}</time>
      {after}
    </p>
  )
}

/** `2025-04-28` → `2025년 4월 28일`. 모양이 다르면 받은 대로 둔다 */
function spokenDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  return match === null ? date : `${match[1]}년 ${Number(match[2])}월 ${Number(match[3])}일`
}
