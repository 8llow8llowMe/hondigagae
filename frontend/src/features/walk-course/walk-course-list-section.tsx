'use client'

import type { ReactNode } from 'react'

import { Button } from '@/components/button'
import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { Skeleton } from '@/components/skeleton'
import { PageHead } from '@/features/plan/page-shell'
import { WalkCourseCardGrid, WalkCourseRow } from '@/features/walk-course/walk-course-row'
import {
  WALK_COURSE_SKELETON_COUNT,
  WalkCourseRowSkeleton,
} from '@/features/walk-course/walk-course-row-skeleton'
import { classify } from '@/lib/api/error'
import { toMessage } from '@/lib/api/response'
import { formatDuration } from '@/lib/format/duration'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'
import { hasCoordinates } from '@/lib/walk-course/coordinates'
import { spokenList } from '@/lib/walk-course/spoken'
import type { WalkCourseFilters, WalkCourseSummary } from '@/types/walk-course'

/**
 * 기준 줄에 들어갈 값. **응답의 `appliedPetActivityLevel` 이 있을 때만 만든다** — 로컬
 * 상태가 아니라 **응답**을 믿는다 (공통명세 S4-1 규칙 5).
 *
 * **셋 다 서버 값이다** (#735). `levelName` 은 `appliedPetActivityLevel.level.name`,
 * `maxDurationMinutes` 는 같은 객체의 상한이다 — 전에는 이름을 반려견 프로필에서 가져오고
 * 상한은 FE 상수(4·6시간)로 적었다.
 *
 * `petName` 만 반려견 프로필에서 온다. **URL 이 비어 대표견으로 채운 경우에만** 채워지므로
 * `null` 일 수 있다 (`walk-course-list-view.tsx`).
 */
export type WalkCourseBasis = {
  petName: string | null
  levelName: string
  /** 서버가 적용한 상한(분). **`HIGH`(상한 없음)는 기준 줄 자체를 만들지 않는다** */
  maxDurationMinutes: number
}

export type WalkCourseListSectionProps = {
  courses: readonly WalkCourseSummary[]
  totalCount: number
  /** 서버가 활동량을 실제로 적용했을 때만 준다. `null` 이면 **기준 줄을 만들지 않는다** */
  basis: WalkCourseBasis | null
  /** 출처. **서버 `providerName` 을 그대로 쓴다** — FE 가 출처 문자열을 만들지 않는다 */
  providerName: string | null
  loading: boolean
  /** 실패한 요청의 HTTP 상태. 성공이면 null */
  errorStatus: number | null
  /** 서버가 준 `resultMessage` (문자열이 아닐 수 있다) */
  errorMessage?: unknown
  onRetry: () => void
  /** `?activity=ALL` 로 보낸다 — 0건·400 에서 주는 **다음 행동**이다 */
  onShowAll: () => void
  /** 조건 컨트롤. **라우터를 아는 쪽이 만들어 넘긴다** — 이 컴포넌트는 순수하게 남는다 */
  tools?: ReactNode
  /**
   * 개수 줄 오른쪽 — **모바일에서만 선다** (#1374). 목록 화면이 정렬 토글을 넣는다. `md` 이상은 도구
   * 줄의 세그먼트가 같은 일을 하므로 이 칸은 `md:hidden` 이다.
   */
  countTrailing?: ReactNode
  /**
   * 지금 보고 있는 조건 ([#783](https://github.com/8llow8llowMe/hondigagae/issues/783)).
   * 행이 상세 링크에 실어 보내면 상세의 `코스 목록으로` 가 같은 목록으로 돌아온다.
   */
  filters?: WalkCourseFilters | undefined
}

/** 코스 목록. 도구는 위, 결과는 아래다. 축이 둘뿐이라 모든 폭에서 칩으로 고른다 */
export function WalkCourseListSection({
  courses,
  totalCount,
  basis,
  providerName,
  loading,
  errorStatus,
  errorMessage,
  onRetry,
  onShowAll,
  tools,
  countTrailing,
  filters,
}: WalkCourseListSectionProps) {
  // 개수는 목록이 실제로 있을 때만 말한다 — 로딩 중에는 아직 모르고 오류에는 셀 수 없다
  const countable = !loading && errorStatus === null

  return (
    <>
      <PageHead
        back={{ href: '/', label: messages.walkCourse.backHome }}
        titleId="walk-course-list-heading"
        title={messages.walkCourse.pageTitle}
        lead={messages.walkCourse.listDescription}
      />
      {tools !== undefined && <div className={cn('mt-4', INSET_CLASS.card)}>{tools}</div>}

      <section aria-labelledby="walk-course-list-heading" className="mt-3">
        <div
          className={cn(
            'flex min-h-11 items-center justify-between gap-x-4 gap-y-1',
            INSET_CLASS.card,
          )}
        >
          {loading && <Skeleton className="h-5 w-56" />}
          {/* 개수는 늘 말한다 — 거른 결과인지 아닌지에 따라 문장만 바뀐다 */}
          <p
            aria-live="polite"
            className={cn(
              'text-body-2 text-fg-muted min-w-0 break-keep tabular-nums',
              loading && 'sr-only',
            )}
          >
            {countable && resultLine(basis, totalCount)}
          </p>
          {countTrailing}
        </div>

        <WalkCourseListBody
          courses={courses}
          loading={loading}
          errorStatus={errorStatus}
          errorMessage={errorMessage}
          basisApplied={basis !== null}
          filters={filters}
          onRetry={onRetry}
          onShowAll={onShowAll}
        />

        {/* 출처는 목록이 있을 때만 — 결과가 없으면 밝힐 데이터가 없다 */}
        {countable && providerName !== null && courses.length > 0 && (
          <p className={cn('text-caption text-fg-muted mt-6 break-keep', INSET_CLASS.card)}>
            {spokenList(providerName)}
          </p>
        )}
      </section>
    </>
  )
}

/**
 * 결과 줄. 상한과 활동량 이름은 **서버가 실제로 적용한 값**이다 — 화면이 다시 계산하면
 * 서버 규칙이 바뀔 때 조용히 틀린다.
 */
function resultLine(basis: WalkCourseBasis | null, totalCount: number): string {
  const count = String(totalCount)
  if (basis === null) return messages.walkCourse.listCount.replace('{count}', count)

  const { petName, levelName, maxDurationMinutes } = basis
  return fillTemplate(
    petName === null
      ? messages.walkCourse.activityBasisWithoutPet
      : messages.walkCourse.activityBasis,
    { count, level: levelName, limit: formatDuration(maxDurationMinutes), pet: petName ?? '' },
  )
}

/**
 * 목록 자리의 네 상태. **배타적으로** 렌더한다 (D5).
 *
 * **0건과 404 를 한 컴포넌트로 합치지 않는다** (공통명세 S5). 목록의 "0개" 는 200 + 빈
 * 배열이라 `resultMessage` 자체가 없다 — 404 문구를 재활용하면 **빈 문구가 나간다.**
 */
function WalkCourseListBody({
  courses,
  loading,
  errorStatus,
  errorMessage,
  basisApplied,
  filters,
  onRetry,
  onShowAll,
}: Pick<
  WalkCourseListSectionProps,
  'courses' | 'loading' | 'errorStatus' | 'errorMessage' | 'onRetry' | 'onShowAll' | 'filters'
> & {
  basisApplied: boolean
}) {
  const inset = 'card'

  if (loading) {
    return (
      /*
        **열 머리가 사라진 자리다** (#837). 표였을 때는 로딩 중에도 열 머리를 세워야
        결과가 오는 순간 한 줄이 끼어들지 않았는데(#800), 카드 그리드에는 머리가 없다 —
        스켈레톤과 카드가 같은 골격이면 그것으로 점프가 끝난다.
      */
      <WalkCourseCardGrid aria-busy inset={inset}>
        {Array.from({ length: WALK_COURSE_SKELETON_COUNT }, (_, index) => (
          <WalkCourseRowSkeleton key={index} />
        ))}
      </WalkCourseCardGrid>
    )
  }

  if (errorStatus !== null) {
    /*
      **400 에 재시도를 주지 않는다** — 손으로 고친 URL 이라 같은 요청은 같은 400 이다.
      대신 서버 `resultMessage` 를 그대로 노출하고 **다음 행동**(전체 코스 보기)을 준다.
      `WALKCOURSE_101`(maxDistanceKm 범위) · `WALKCOURSE_113`(enum 형식)이 여기로 온다.
    */
    if (classify(errorStatus) === 'validation') {
      return (
        <ErrorState
          inset={inset}
          headingLevel={2}
          title={messages.common.validationErrorTitle}
          description={toMessage(errorMessage, messages.walkCourse.emptyDescription)}
          retryLabel={messages.walkCourse.emptyAction}
          onRetry={onShowAll}
        />
      )
    }

    // 5xx · 무응답 — 재시도를 제공한다
    return (
      <ErrorState
        full
        inset={inset}
        headingLevel={2}
        title={messages.walkCourse.errorTitle}
        description={messages.common.temporaryErrorDescription}
        onRetry={onRetry}
      />
    )
  }

  if (courses.length === 0) {
    return (
      <EmptyState
        inset={inset}
        headingLevel={2}
        title={messages.walkCourse.emptyTitle}
        description={messages.walkCourse.emptyDescription}
        action={
          <Button variant="secondary" size="md" onClick={onShowAll}>
            {messages.walkCourse.emptyAction}
          </Button>
        }
      />
    )
  }

  /*
    **좁힌 결과에 좌표 있는 코스가 하나도 없으면 그 사실을 말한다** (D8-2 ②).

    실측에서 `LOW`(4시간 이내)가 정확히 그 경우다 — 좌표가 있는 넷이 모두 `4~5시간`·
    `5~6시간` 이라 전부 걸러진다. 활동량 낮은 아이의 보호자는 골든타임을 한 번도 못 본다.

    **`activity === 'LOW'` 로 판정하지 않는다.** 데이터에서 읽으면 적재(#383)가 좌표를
    채우는 순간 이 줄이 저절로 사라진다 — 상수로 박으면 그때 거짓말이 된다.
    좁히지 않은 목록(29개)에는 좌표 있는 코스가 있으므로 이 줄이 서지 않는다.
  */
  const noGoldenInScope = basisApplied && courses.every((course) => !hasCoordinates(course))

  return (
    <>
      {noGoldenInScope && (
        <p className={cn('text-caption text-fg-muted pb-3 break-keep', INSET_CLASS[inset])}>
          {messages.walkCourse.noGoldenInScope}
        </p>
      )}

      {/*
        **`InfiniteScrollSentinel` 이 없다.** 커서가 없고 29개 전량이 한 번에 온다
        (공통명세 S3) — 목록 끝의 `마지막 장소예요` 줄도 이 화면의 말이 아니다.
      */}
      <WalkCourseCardGrid inset={inset}>
        {courses.map((course) => (
          <WalkCourseRow key={course.walkCourseId} course={course} filters={filters} />
        ))}
      </WalkCourseCardGrid>
    </>
  )
}
