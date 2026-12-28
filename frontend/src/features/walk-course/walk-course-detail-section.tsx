'use client'

import type { ReactNode } from 'react'

import { BackLink } from '@/components/back-link'
import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { Skeleton } from '@/components/skeleton'
import { PageShell } from '@/features/plan/page-shell'
import { WalkCourseAddAction } from '@/features/walk-course/walk-course-add-action'
import { WalkCourseGoldenSlot } from '@/features/walk-course/walk-course-golden-slot'
import { WalkCourseNearbyPlaces } from '@/features/walk-course/walk-course-nearby-places'
import { WalkCourseStartMap } from '@/features/walk-course/walk-course-start-map'
import {
  WalkCourseFacts,
  WalkCourseHero,
  WalkCourseSourceLine,
  WalkCourseSummaryHeader,
} from '@/features/walk-course/walk-course-summary-header'
import { classify } from '@/lib/api/error'
import { toMessage } from '@/lib/api/response'
import { imageSrc } from '@/lib/image/remote-host'
import { messages } from '@/lib/messages'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'
import type { WalkTimesResponse } from '@/types/insight'
import type { NearbyPlaceItem } from '@/types/place'
import type { WalkCourseDetail } from '@/types/walk-course'

export type WalkCourseDetailSectionProps = {
  course: WalkCourseDetail | null
  loading: boolean
  /** 실패한 요청의 HTTP 상태. 성공이면 null */
  errorStatus: number | null
  /** 서버가 준 `resultMessage` (문자열이 아닐 수 있다) */
  errorMessage?: unknown
  onRetry: () => void
  walkTimes: WalkTimesResponse | null
  walkTimesLoading: boolean
  onWalkTimesRetry: () => void
  /**
   * 시작점 근처 장소 ([#826](https://github.com/8llow8llowMe/hondigagae/issues/826)).
   *
   * **0건 · 좌표 없음 · 조회 실패가 모두 빈 배열로 온다.** 호출부가 셋을 가르지 않는 이유는
   * 화면이 셋에 같은 답(섹션을 만들지 않는다)을 하기 때문이다 — 가르면 여기서 다시 합쳐야 한다.
   */
  nearbyPlaces: NearbyPlaceItem[]
  nearbyPlacesLoading: boolean
  /** `일정에 담기` 진입이 미로그인이면 로그인으로 보낸다 (#620 · D4-1) */
  authed: boolean
  /**
   * 판정의 기준이 될 반려견이 있는가 — 골든타임 카드의 등록 안내를 가른다
   * ([#777](https://github.com/8llow8llowMe/hondigagae/issues/777) · D8-9).
   *
   * **`authed` 와 별개다.** 로그인했는데 0마리인 사용자도 사람 기준 판정을 본다 —
   * 두 갈래가 같은 안내를 받고 링크만 갈린다.
   */
  petRegistered: boolean
  /**
   * `코스 목록으로` 가 돌아갈 주소 ([#783](https://github.com/8llow8llowMe/hondigagae/issues/783)).
   *
   * **상세 URL 에는 필터가 없다.** 목록 행이 조건을 쿼리로 실어 보내고 라우트가 그것을
   * 읽어 여기로 넘긴다 — 없으면 목록 첫 화면으로 간다.
   *
   * **오류·404 에서는 쓰지 않는다.** 코스를 못 받은 자리라 사용자가 어느 목록에서 왔는지
   * 화면이 주장할 근거가 없다 (`BackToList` 는 이 값을 받지 않는다). 로딩은 성공과 같이
   * 쓴다 — 같은 링크가 누른 시점에 따라 다른 곳으로 가면 안 된다.
   *
   * **로그인 왕복은 아직 이 값을 잃는다.** `WalkCourseAddAction` 의 `toLoginHref` 가 경로만
   * 싣는다 — 미로그인 사용자가 `일정에 담기` 로 로그인하고 돌아오면 쿼리가 사라진다.
   * 이 이슈의 범위 밖이라 고치지 않고 적어 둔다.
   */
  backHref?: string | undefined
}

/**
 * 코스 상세 본문 — **표시 전용이다.** 조회 상태는 `WalkCourseDetailView` 가 props 로
 * 변환해 넘긴다 (`docs/testing-guide.md` §1).
 *
 * **1024 이상에서만, 그것도 히어로가 있을 때만 2열이다**
 * ([#730](https://github.com/8llow8llowMe/hondigagae/issues/730)). D1 은 *"우측에 둘 것이
 * 없다 — 좌표가 25/29 null 이라"* 며 데스크톱에서도 1열로 뒀는데, 그 판단은 **히어로가
 * 있는 4개**에서 틀렸다: 16:9 히어로가 본문 폭을 다 먹어 이 화면의 차별 정보(골든타임)가
 * 접힘선 아래로 밀렸다(1280 실측 1400px = 뷰포트의 155%). 히어로와 좌표는 **같은 4개**에만
 * 있으므로, 2열이 서는 날은 우측에 세울 것이 실제로 있는 날이다. 나머지 25개는 그대로 1열이다.
 *
 * **머리는 카드가 아니다** (`DESIGN.md` §0 카드 판정 3문 — 페이지 머리(h1)는 카드가 아니다).
 * 카드가 되는 것은 골든타임 자리 하나뿐이고, **좌표가 없어도 그 카드는 남는다** (#730).
 */
export function WalkCourseDetailSection({
  course,
  loading,
  errorStatus,
  errorMessage,
  onRetry,
  walkTimes,
  walkTimesLoading,
  onWalkTimesRetry,
  nearbyPlaces,
  nearbyPlacesLoading,
  authed,
  petRegistered,
  backHref = '/olle',
}: WalkCourseDetailSectionProps) {
  if (loading) {
    return (
      <PageShell aria-busy>
        <h1 className="sr-only">{messages.walkCourse.pageTitle}</h1>
        <DetailSkeleton backHref={backHref} />
        <div className="mt-11 md:mt-14">
          <WalkCourseNearbyPlaces places={[]} loading />
        </div>
      </PageShell>
    )
  }

  if (errorStatus !== null) {
    const kind = classify(errorStatus)

    /*
      **404 에 재시도 버튼을 달지 않는다.** 근거가 세 겹이다 (공통명세 S5):
      규칙(`frontend/CLAUDE.md`) · 계약(`WalkCourseErrorCode.NOT_FOUND_WALK_COURSE` 가
      `HttpStatus.NOT_FOUND` 로 못박혀 있고 단건 조회에 부수 조건이 없다) · 실측(같은 id 로
      두 번 물어 같은 404 를 받았다). **재시도는 사용자의 시간을 쓰고 아무것도 바꾸지 못한다.**

      대신 서버 `resultMessage` 를 그대로 노출하고 **다음 행동**(코스 목록으로)을 준다.
      `EmptyState` 는 `onRetry` 를 받지 않아 재시도 경로가 타입에서 막힌다.
    */
    if (kind === 'not-found') {
      return (
        <DetailShell heading={messages.walkCourse.detailNotFoundTitle}>
          <EmptyState
            flush
            title={toMessage(errorMessage, messages.walkCourse.detailNotFoundTitle)}
            character="sitLookup"
            description={messages.walkCourse.pageDescription}
            action={<BackToList />}
          />
        </DetailShell>
      )
    }

    /*
      **400 도 재시도가 아니다** (`WALKCOURSE_113` — 숫자가 아닌 id). 주소가 틀린 것이라
      같은 요청은 같은 400 이다. `PlaceDetailInvalidId`(#496)와 같은 처치를 한다 —
      `ErrorState` 가 아니라 `EmptyState` + 다음 행동이다. 명세 D5 는 `ErrorState`
      (재시도 없음)라고 적었지만, `ErrorState.onRetry` 는 필수 prop 이라 그 조합이
      타입으로 성립하지 않는다. 장소 상세가 같은 이유로 같은 자리를 이렇게 그린다.
    */
    if (kind === 'validation') {
      return <WalkCourseDetailInvalidId errorMessage={errorMessage} />
    }

    // 5xx · 무응답 — 재시도를 제공한다
    return (
      <DetailShell heading={messages.walkCourse.errorTitle}>
        <ErrorState
          flush
          title={messages.walkCourse.errorTitle}
          description={messages.common.temporaryErrorDescription}
          onRetry={onRetry}
        />
        <BackToList />
      </DetailShell>
    )
  }

  if (course === null) return null

  const hero = imageSrc(course.firstImage)

  return (
    <PageShell className="max-md:pb-6">
      <WalkCourseSummaryHeader course={course} backHref={backHref} />

      {/* 1024 부터 본문과 340 옆단. 옆단은 시작점과 담기처럼 떠나기 전에 쓰는 것이다 */}
      <div className="mt-6 flex flex-col gap-11 md:gap-14 lg:mt-8 lg:grid lg:grid-cols-[1fr_340px] lg:items-start lg:gap-16">
        <div className="flex min-w-0 flex-col gap-11 md:gap-14">
          <WalkCourseFacts course={course} />
          <WalkCourseGoldenSlot
            course={course}
            walkTimes={walkTimes}
            loading={walkTimesLoading}
            onRetry={onWalkTimesRetry}
            authed={authed}
            petRegistered={petRegistered}
            returnTo={courseHrefWithFilters(course.walkCourseId, backHref)}
          />
          {hero !== null && <WalkCourseHero image={hero} />}
        </div>

        <div className="flex flex-col gap-6 lg:sticky lg:top-24">
          <WalkCourseStartMap course={course} />
          {/* 모바일은 탭바 위에 붙어 따라온다. 시간대 그래프를 보다가도 바로 담을 수 있다 */}
          <div
            className={cn(
              'max-md:bg-bg bottom-tabbar max-md:sticky max-md:z-20 max-md:py-3',
              INSET_CLASS.card,
            )}
          >
            <WalkCourseAddAction course={course} authed={authed} />
          </div>
        </div>
      </div>

      <div className="mt-11 empty:hidden md:mt-14">
        <WalkCourseNearbyPlaces places={nearbyPlaces} loading={nearbyPlacesLoading} />
      </div>
      <WalkCourseSourceLine course={course} />
    </PageShell>
  )
}

/**
 * 주소의 `walkCourseId` 형식이 틀린 경우 (D0-1).
 *
 * **서버 컴포넌트가 물어보기 전에 여기로 보낸다** — `@PathVariable long` 이라 답이 400 으로
 * 정해져 있다. 화면 안에서 같은 400 을 잡았을 때와 **같은 말을 해야** 하므로 경계 파일이
 * 아니라 같은 컴포넌트를 쓴다 (#480 · #496 의 축).
 */
export function WalkCourseDetailInvalidId({ errorMessage }: { errorMessage?: unknown }) {
  return (
    <DetailShell heading={messages.common.validationErrorTitle}>
      <EmptyState
        flush
        title={messages.common.validationErrorTitle}
        description={toMessage(errorMessage, messages.walkCourse.pageDescription)}
        action={<BackToList />}
      />
    </DetailShell>
  )
}

function BackToList() {
  return <BackLink href="/olle" label={messages.walkCourse.backToList} />
}

/**
 * 상태 화면의 껍데기. **`h1` 을 `sr-only` 로 남긴다** — 성공 화면의 `h1` 은 `courseLabel`
 * 인데 여기서는 그 값을 모른다. 제목이 아예 없으면 문서 개요가 비고, 보이는 제목을
 * 지어내면 없는 코스 이름을 말하게 된다.
 *
 * **돌아가기를 껍데기가 그리지 않는다.** 빈·오류 상태는 그것을 `action` 으로 이미 갖고
 * 있어, 여기서도 그리면 같은 이름의 링크가 한 화면에 둘이 된다 — 보조기기에서 목적지가
 * 둘로 들린다. 스켈레톤만 자기 것을 따로 세운다.
 *
 * **읽는 폭에서 멈춘다** ([#781](https://github.com/8llow8llowMe/hondigagae/issues/781)).
 * 오류·404 에는 히어로가 없고 문구가 짧아 760 이 맞는 쪽이다. **로딩은 `wide` 로 넓힌다** —
 * 완료 화면이 늘 2열(29/29 가 사진을 갖는다)이라 같은 폭으로 그린다 (위 로딩 갈래).
 */
function DetailShell({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <PageShell narrow>
      <h1 className="sr-only">{heading}</h1>
      <div className="flex flex-col gap-4 pt-6">{children}</div>
    </PageShell>
  )
}

/** 완료 화면과 같은 폭·같은 옆단 */
function DetailSkeleton({ backHref }: { backHref: string }) {
  return (
    <>
      <div className={INSET_CLASS.card}>
        <div className="flex h-12 items-center">
          <BackLink href={backHref} label={messages.walkCourse.backToList} variant="titleRow" />
        </div>
        <Skeleton className="h-9 w-64 max-w-full" />
        <Skeleton className="mt-2 h-5 w-52" />
      </div>
      <div
        aria-hidden
        className="mt-6 flex flex-col gap-11 md:gap-14 lg:mt-8 lg:grid lg:grid-cols-[1fr_340px] lg:items-start lg:gap-16"
      >
        <div className="flex min-w-0 flex-col gap-11 md:gap-14">
          <div className={cn('flex flex-col gap-2', INSET_CLASS.card)}>
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-5 w-64 max-w-full" />
          </div>
          <div className={cn('flex flex-col gap-3', INSET_CLASS.card)}>
            <Skeleton className="h-7 w-56" />
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-11 w-32 rounded-full" />
          </div>
        </div>
        <div className={cn('flex flex-col gap-4', INSET_CLASS.card)}>
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-60 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-md md:w-28" />
          <Skeleton className="h-13 w-full rounded-md" />
        </div>
      </div>
    </>
  )
}

/**
 * 반려견을 등록하고 돌아올 이 코스의 주소 (#1153). **목록 필터 쿼리를 함께 싣는다** — 상세의
 * `코스 목록으로`(`backHref`)는 그 쿼리로 필터를 되살리는데(#783), 경로만 실으면 돌아온 뒤
 * 목록으로 갈 때 필터가 사라진다. 쿼리는 페이지가 이미 화이트리스트로 걸러 조립한 것이다.
 */
function courseHrefWithFilters(walkCourseId: string, backHref: string): string {
  const query = backHref.indexOf('?')
  return `/olle/${walkCourseId}${query === -1 ? '' : backHref.slice(query)}`
}
