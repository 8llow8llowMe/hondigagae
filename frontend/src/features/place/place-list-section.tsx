import type { ReactNode } from 'react'

import { Button } from '@/components/button'
import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { InfiniteScrollSentinel } from '@/components/infinite-scroll-sentinel'
import { SurfaceList } from '@/components/surface'
import {
  PLACE_CARD_SKELETON_COUNT,
  PlaceCardList,
  PlaceCardSkeleton,
} from '@/features/place/place-card'
import { PlaceRow, PlaceSummaryCard } from '@/features/place/place-row'
import { PlaceRowSkeleton } from '@/features/place/place-row-skeleton'
import { classify } from '@/lib/api/error'
import { toMessage } from '@/lib/api/response'
import { messages } from '@/lib/messages'
import { searchEmptyCopy } from '@/lib/place/search-empty'
import { type Inset, INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'
import type { PlaceSummary } from '@/types/place'

const SKELETON_COUNT = PLACE_CARD_SKELETON_COUNT

/**
 * 다음 페이지를 받는 동안 목록 끝에 세우는 행 수.
 *
 * 첫 로딩(6개)보다 적게 둔다 — 이미 읽을 것이 위에 있는 상태라, 스켈레톤이 화면을
 * 채우면 방금 보던 목록이 밀려 올라가 어디를 읽고 있었는지 잃는다.
 */
const LOAD_MORE_SKELETON_COUNT = 2

/**
 * 썸네일을 **바로 받는** 앞쪽 행 수 (#1132). 나머지는 지연 로드다.
 *
 * 4 는 첫 화면에 서는 행 수다 — 375×812 에서 머리·검색·칩 아래로 행(104~124px)이 네 개
 * 남짓 들어오고, 1280+ 2열에서는 첫 두 줄이 된다. 더 늘리면 접힌 아래 행까지 첫 화면
 * 요청과 대역폭을 다투고, 줄이면 보이는 행이 늦게 채워진다. 썸네일이 `firstImage2`
 * (~20KB)라 네 장이 첫 화면 전송량에 보태는 몫은 작다.
 */
export const PLACE_PRIORITY_ROW_COUNT = 4

export type PlaceListSectionProps = {
  places: readonly PlaceSummary[]
  loading: boolean
  /** 실패한 요청의 HTTP 상태. 성공이면 null */
  errorStatus: number | null
  /** 서버가 준 resultMessage (문자열이 아닐 수 있다) */
  errorMessage?: unknown
  hasNext: boolean
  loadingMore: boolean
  onLoadMore: () => void
  onRetry: () => void
  onResetFilters: () => void
  /**
   * 걸려 있는 검색어 (#431). **0건 문구가 무엇으로 찾았는지 되돌려 주는 데만 쓴다.**
   *
   * `null` 이면 필터만 걸린 0건이라 기존 문구 그대로다. **검색 입력이 있는 사용처는 다 넘긴다** —
   * `/places` 목록 · 지도 SDK 폴백 · 담기 목록 보기(#1220 — #1012 로 검색이 붙을 때 빠져 있었다).
   */
  keyword?: string | null
  /**
   * 0건 설명 **뒤에 덧붙이는** 한 문장 (#1217 → #1220). 없으면 설명 그대로다.
   *
   * 담기 화면의 거리순 목록이 쓴다 — 좌표 없는 장소는 거리순에서 빠져, 같은 필터로 `/places` 에는
   * 있던 곳이 여기서는 0건일 수 있다. 그 사실을 말하지 않으면 필터 · 검색어만 탓하게 된다.
   *
   * **설명을 바꾸지 않고 덧붙인다.** #1217 은 설명을 통째로 바꾸는 prop 이었는데, 검색어 0건에서는
   * 검색어 문구(`searchEmptyCopy`)가 그것을 덮어 좌표 안내가 사라졌다(#1220). 두 사실은 함께 참이다.
   */
  emptyNote?: string | undefined
  /**
   * 행을 다르게 그린다. 기본은 장소 상세로 가는 `PlaceRow` 다.
   *
   * 일정에 담는 화면(#82)이 같은 4상태(로딩·오류·빈 결과·목록)와 무한 스크롤을
   * 쓰면서 행만 다르다. **상태 로직을 복제하지 않으려고 행만 갈아끼운다** —
   * 반대로 이 컴포넌트가 일정 도메인을 알면 place → plan 역참조가 된다.
   *
   * `index` 는 0부터다. 기본 행은 그것으로 첫 화면 행을 가린다(`PLACE_PRIORITY_ROW_COUNT`).
   */
  renderRow?: (place: PlaceSummary, index: number) => ReactNode
  /**
   * 기본 행·스켈레톤과 **빈·오류 상태**의 좌우 인셋. **이 목록을 담는 곳이 정한다**
   * (`inset.ts`). 네 상태가 서로 다른 축에 서면 목록이 바뀌는 순간 왼쪽 선이 뛴다 (#451).
   *
   * 기본은 카드 안(16/20)이다 — 3a 가 정본이라 카드가 기본 자리다. 지도 SDK 실패
   * 폴백 목록은 카드가 아니라 페이지 위에 놓이므로 `main`(16/40)을 넘긴다.
   * `renderRow` 를 직접 준 사용처는 자기 행의 인셋도 자기가 정한다.
   */
  inset?: Inset
  /**
   * 빈·오류 상태 제목의 heading 레벨. **이 목록을 담는 곳이 정한다** — `inset` 과 같은 축이다.
   *
   * **여기는 세 사용처가 실제로 갈린다** (#456①): `/places` 는 제목 있는 카드 안이라 `3`,
   * 담기 화면(#82)은 `aria-label` 만 있는 카드 안이라 `2`, 지도 SDK 실패 폴백은 카드가
   * 아니라 `2` 다. 기본값 `2` 는 그중 둘이라 `inset` 의 기본값(`card`)과 짝이 맞지 않는데,
   * **두 축이 원래 다른 것을 묻기 때문이다** — `inset` 은 "카드 안인가", 이쪽은 "그 카드가
   * 제목을 갖는가". 한쪽에서 다른 쪽을 읽으면 담기 화면이 조용히 `h3` 가 된다.
   */
  headingLevel?: 2 | 3
  /**
   * 목록의 모양. **담는 곳이 정한다** — 폭을 아는 쪽이 바깥 레이아웃이기 때문이다.
   *
   * - `1`(기본) — 어느 폭에서도 한 줄에 하나. 일정 담기처럼 좁은 자리
   * - `2` — `xl` 부터 두 줄
   * - `'cards'` — 태블릿 두 줄, 웹 사진 카드 셋 (`PlaceCardList`). 장소 찾기가 쓴다
   *
   * 골격도 같은 모양을 받는다. 로딩과 목록의 열 수가 다르면 응답이 오는 순간 행이 튄다.
   */
  columns?: 1 | 2 | 'cards'
}

/**
 * 목록의 4개 상태를 **배타적으로** 렌더한다.
 * props 로만 데이터를 받는 presentational 컴포넌트다 — node 환경에서 테스트하기 위해서다
 * (docs/testing-guide.md §1).
 */
export function PlaceListSection({
  places,
  loading,
  errorStatus,
  errorMessage,
  hasNext,
  loadingMore,
  onLoadMore,
  onRetry,
  onResetFilters,
  keyword = null,
  emptyNote,
  inset = 'card',
  headingLevel = 2,
  columns = 1,
  renderRow = (place, index) =>
    columns === 'cards' ? (
      <PlaceSummaryCard
        key={place.placeId}
        place={place}
        headingLevel={2}
        priority={index < PLACE_PRIORITY_ROW_COUNT}
      />
    ) : (
      <PlaceRow
        key={place.placeId}
        place={place}
        inset={inset}
        priority={index < PLACE_PRIORITY_ROW_COUNT}
      />
    ),
}: PlaceListSectionProps) {
  const cards = columns === 'cards'

  if (loading) {
    return (
      <PlaceRows columns={columns}>
        {Array.from({ length: SKELETON_COUNT }, (_, index) =>
          cards ? (
            <PlaceCardSkeleton key={index} />
          ) : (
            <PlaceRowSkeleton key={index} inset={inset} />
          ),
        )}
      </PlaceRows>
    )
  }

  if (errorStatus !== null) {
    const kind = classify(errorStatus)

    // 404 는 데이터 부재다. 재시도 버튼을 붙이지 않고 서버 문구를 그대로 노출한다
    if (kind === 'not-found') {
      return (
        <EmptyState
          /* 네 상태가 목록과 같은 축에 선다 — 기본 `main`(40)은 카드 안에서 두 번 밀린다 (§0) */
          inset={inset}
          headingLevel={headingLevel}
          title={toMessage(errorMessage, messages.place.emptyTitle)}
          description={messages.place.emptyDescription}
          action={
            <Button variant="primary" size="lg" onClick={onResetFilters}>
              {messages.place.clearConditions}
            </Button>
          }
        />
      )
    }

    if (kind === 'validation') {
      return (
        <ErrorState
          inset={inset}
          headingLevel={headingLevel}
          title={messages.common.validationErrorTitle}
          description={toMessage(errorMessage, messages.place.emptyDescription)}
          retryLabel={messages.place.clearConditions}
          onRetry={onResetFilters}
        />
      )
    }

    // 5xx · 무응답 — 재시도를 제공한다
    return (
      <ErrorState
        full
        inset={inset}
        headingLevel={headingLevel}
        title={messages.place.errorTitle}
        description={messages.common.temporaryErrorDescription}
        onRetry={onRetry}
      />
    )
  }

  if (places.length === 0) {
    return (
      <EmptyState
        inset={inset}
        headingLevel={headingLevel}
        {...(cards && { character: 'sitLookup' as const })}
        /*
          **검색어가 걸렸으면 그 말을 되돌려 준다** (#431). 입력은 화면 위에 남아 있지만,
          결과가 비었을 때 사용자가 확인하는 것은 "내가 뭘로 찾았지" 다.

          **설명은 검색어만 탓하지 않는다** — 필터가 함께 걸려 있을 수 있어 둘 다 짚고,
          `조건 지우기` 버튼은 그대로다 (그 버튼이 검색어까지 지우고 이 화면의 기본 조건으로 돌아간다 — `usePlaceFilterNav`).
        */
        title={keyword === null ? messages.place.emptyTitle : searchEmptyCopy(keyword).title}
        description={withNote(
          keyword === null ? messages.place.emptyDescription : searchEmptyCopy(keyword).description,
          emptyNote,
        )}
        action={
          <Button variant="primary" size="lg" onClick={onResetFilters}>
            {messages.place.clearConditions}
          </Button>
        }
      />
    )
  }

  return (
    <div className="flex flex-col">
      {/*
        **더 받는 중 스켈레톤을 같은 목록 안에 넣는다.** 목록을 하나 더 열어 아래에
        붙이면 새 목록의 첫 항목에는 `[&>li+li]` 가 걸리지 않아 **이어붙는 자리에만
        구분선이 빠진다.** 스켈레톤도 같은 목록의 항목이라 `li` 로 두는 것이 맞다.
      */}
      <PlaceRows columns={columns}>
        {places.map((place, index) => renderRow(place, index))}
        {loadingMore &&
          Array.from({ length: LOAD_MORE_SKELETON_COUNT }, (_, index) =>
            cards ? (
              <PlaceCardSkeleton key={`load-more-${index}`} />
            ) : (
              <PlaceRowSkeleton key={`load-more-${index}`} inset={inset} />
            ),
          )}
      </PlaceRows>

      {hasNext ? (
        /*
          **커서 페이지네이션을 버튼으로 드러내지 않는다.** "더 보기" 는 사용자가 목록을
          계속 보고 싶다는 뜻을 이미 스크롤로 말한 뒤에 한 번 더 누르게 하는 단계였다.
          표식이 화면에 들어오면 다음 페이지를 받는다.

          받아오는 동안 **스켈레톤 행을 세운다.** 아무것도 두지 않으면 목록이 끝난 것처럼
          보이고, 스피너 하나만 두면 이어서 무엇이 올지 예고하지 못한다.
        */
        <>
          <InfiniteScrollSentinel onIntersect={onLoadMore} disabled={loadingMore} />

          {/* 스켈레톤은 보조기기에 아무 말도 하지 않는다. 진행 상황은 이 줄이 알린다 */}
          {loadingMore && (
            <p role="status" className="sr-only">
              {messages.common.loading}
            </p>
          )}
        </>
      ) : (
        <p className={cn('text-body-2 text-fg-muted pt-8 pb-4', INSET_CLASS[inset])}>
          {messages.common.listEnd}
        </p>
      )}
    </div>
  )
}

/** 문장 뒤에 한 문장을 잇는다 — 둘 다 마침표로 끝나는 문장이라 공백 하나로 붙인다 */
function withNote(description: string, note: string | undefined): string {
  return note === undefined ? description : `${description} ${note}`
}

function PlaceRows({ columns, children }: { columns: 1 | 2 | 'cards'; children: ReactNode }) {
  if (columns === 'cards') return <PlaceCardList>{children}</PlaceCardList>
  return <SurfaceList columns={columns}>{children}</SurfaceList>
}
