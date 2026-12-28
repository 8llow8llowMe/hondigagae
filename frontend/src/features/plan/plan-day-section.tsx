'use client'

import { Badge } from '@/components/badge'
import { Button, ButtonLink } from '@/components/button'
import { ErrorState } from '@/components/error-state'
import { PlusIcon } from '@/components/icons'
import { METRIC_BADGE_TONE } from '@/components/metric'
import { SparkIcon } from '@/features/favorite/spark-icon'
import { PlanDayOverflowMenu } from '@/features/plan/plan-day-overflow-menu'
import { PlanDayVerdict } from '@/features/plan/plan-day-verdict'
import { PlanIndoorAlternatives } from '@/features/plan/plan-indoor-alts'
import { PlanItemRow, type PlanItemVisit, timeChipFocusKey } from '@/features/plan/plan-item-row'
import { formatDistance } from '@/lib/format/distance'
import { suitabilityTone } from '@/lib/insight/tone'
import { messages } from '@/lib/messages'
import type { PlanItemRowModel } from '@/lib/plan/detail'
import type { DayForecastPending } from '@/lib/plan/forecast-notice'
import type { PlanDaySaveError } from '@/lib/plan/save-error'
import { spokenDay } from '@/lib/plan/spoken-date'
import { timeOrderIssues } from '@/lib/plan/time-order'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'
import type { PlaceDetail } from '@/types/place'
import type {
  PlanAlternativePlaceItem,
  PlanDayWeatherItem,
  PlanItemWalkSafetyItem,
} from '@/types/plan'

/**
 * 이 일자에 장소를 담는 데 필요한 것 한 묶음.
 *
 * **두 진입점(`장소 추가` 라우트 · 실내 대안 `담기`)이 같은 저장을 쓴다** (F0) —
 * 한 덩어리로 내려야 두 곳이 같은 진행/실패 상태를 본다.
 */
export type PlanDayAdd = {
  /** `장소 추가` 가 가는 곳. 모달이 아니라 라우트다 (F5-1) */
  href: string
  /** **이 일자에** 이미 담긴 장소 */
  addedPlaceIds: Set<string>
  /**
   * **이 일자에서** 담는 중인 장소. 호출부가 일자로 좁혀 넘긴다 — 같은 장소가 두 일자의
   * 실내 대안일 수 있어(연속 우천일) 좁히지 않으면 두 행이 함께 진행 표시를 낸다.
   */
  pendingPlaceId: string | null
  /** 다른 일자를 포함해 담기가 진행 중이다. 그동안 모든 담기 버튼을 잠근다 */
  busy: boolean
  /** **이 일자에서** 난 실패만. 좁히지 않으면 안 누른 일자에도 오류가 남는다 */
  error: PlanDaySaveError | null
  onAdd: (alternative: PlanAlternativePlaceItem) => void
  /**
   * `이동·휴식 추가` 모달을 연다 (#1014 · `일자편집-세부명세.md` H2). **이 묶음에 둔다** —
   * 같은 일괄 교체 저장이라 `busy` 잠금을 함께 받아야 하고, 모달은 화면에 하나뿐이라
   * 호출부가 어느 일자인지만 기억하면 된다.
   */
  onAddMove: () => void
}

/**
 * 이 일자의 방문 체크 한 묶음 — 이슈 #124.
 *
 * 훅은 화면 전체에 하나뿐이므로 **항목 단위로 좁혀서 행에 내려 준다** — 좁히지 않으면
 * 한 항목에서 난 실패가 모든 행에 뜬다 (담기와 같은 판단).
 */
export type PlanDayVisit = {
  visitOf: (planItemId: string) => PlanItemVisit
}

/**
 * 이 일자의 항목 산책 위험도 (#625). **판정·상세와 별도 조회**라 호출부가 좁혀서 내려
 * 준다 — 방문 체크·담기와 같은 판단이다.
 */
export type PlanDayWalkSafety = {
  /** 그 항목의 판정. 없으면 아직 안 왔거나 응답에 없는 것이지 오류가 아니다 (D15-6) */
  of: (planItemId: string) => PlanItemWalkSafetyItem | undefined
  /*
    `beyondForecastReason`(예보 밖 문장)은 여기서 걷었다 (#1426 · D27-1). 그 문장은 일정 상단
    안내(`PlanForecastNotice`)가 한 번만 말하고, 일자에는 `forecastPending` 칩만 붙는다.
  */
  /**
   * 전체 조회가 5xx·무응답으로 실패했다. **일정 전체에 하나뿐인 사실**이라 호출부가
   * 한 일자에만 `true` 를 준다 — 여러 일자 카드에 같은 오류·재시도를 중복해 세우지
   * 않는다(D15-7 "재시도 버튼은 일자마다가 아니라 한 번").
   */
  failed: boolean
  /**
   * 이 일자에 `LOOKUP_FAILED` 항목이 있다. **문장은 각 행이 이미 보여 준다** — 이 값은
   * 일자 카드에 재시도 버튼을 하나 세울지만 가른다.
   */
  hasLookupFailed: boolean
  /** `planKeys.walkSafety(planId)` 재조회. 전체 실패·`LOOKUP_FAILED` 재시도가 같은 함수다 */
  onRetry: () => void
}

/**
 * 이 일자의 시간 칩 한 묶음 — 이슈 #1028 · `일자편집-세부명세.md` G2.
 *
 * **모달은 화면에 하나다** — 호출부가 어느 항목인지만 기억한다. 저장은 단건 API 지만(#1053)
 * 일괄 교체(담기 · 이동 추가)와 겹치지 않게 하는 잠금을 호출부가 든다.
 */
export type PlanDayItemTime = {
  onOpen: (planItemId: string) => void
}

/**
 * 이 일자의 `메모 수정` 한 묶음 — 이슈 #1460 · `일정상세-세부명세.md` D30. 모달은 화면에 하나고,
 * 일괄 교체 잠금은 호출부가 든다 (`PlanDayItemTime` 과 같은 분담).
 */
export type PlanDayItemMemo = {
  onOpen: (planItemId: string) => void
}

/**
 * `메모 수정` 버튼의 **일자 · 순서** 표식 (#1460). 메모 저장은 일괄 교체라 `planItemId` 가 새로
 * 발급돼 버튼이 다시 마운트된다 — 같은 자리를 찾아 초점을 돌려준다 (`timeChipFocusKey` 와 같은 꼴).
 */
export function memoEditFocusKey(day: number, index: number): string {
  return `${day}:${index}`
}

/**
 * 이 일자의 동선 다시 정렬 제안 — 이슈 #1462 · 일정상세-세부명세 D31.
 *
 * **판정은 호출부가 한다** (`routeReorderSuggestion` · `routeReorderAllowed`) — 이 카드는 앞날
 * 숙소와 일정 상태를 모른다. 제안이 없으면 `null` 이고 줄 자체가 서지 않는다.
 */
export type PlanDayRouteReorder = {
  /** 줄어드는 직선거리(m) */
  savedMeters: number
  /** 순서 편집을 추천 순서로 연다. 저장은 편집기가 한다 */
  onApply: () => void
}

/** 좌측 목차의 앵커 대상. 목차와 제목이 같은 규칙으로 id 를 만들어야 링크가 맞는다 */
export function planDayAnchorId(day: number): string {
  return `day${day}`
}

/**
 * 한 일자 — 판정 + 항목들 + 실내 대안.
 *
 * **일자 안은 1px 선으로 잇는다.** 8px 밴드는 일자 경계에만 쓴다 — 밴드가 일자를
 * 나누는 유일한 신호이므로 안쪽에서 쓰면 신호가 죽는다 (아트보드 01 주석).
 *
 * `<section aria-labelledby>` 가 `<h2 id>` 를 가리킨다 (D6).
 */
export function PlanDaySection({
  day,
  date,
  rows,
  places,
  verdict,
  petConditionApplied,
  basisPetName,
  verdictFailed,
  verdictPending = false,
  onRetryVerdict,
  onStartEdit,
  editBlocked = false,
  add,
  visit,
  walkSafety,
  itemTime,
  itemMemo,
  regenerateHref,
  planId,
  forecastPending = null,
  routeReorder = null,
}: {
  day: number
  /** 항목 장소 링크에 일정 맥락(`?plan=&day=`)을 싣는다 (#1429). 없으면 맨 주소다 */
  planId?: string
  /** `YYYY-MM-DD`. 서버 판정의 날짜가 아니라 일정 기간에서 계산한 값이다 */
  date: string | null
  rows: PlanItemRowModel[]
  /** placeId → 보강 결과. **실내 대안 전용이다** — 항목은 자기 `place` 를 들고 온다 */
  places: Map<string, PlaceDetail>
  verdict: PlanDayWeatherItem | undefined
  petConditionApplied: boolean
  /** 이 일자 판정의 기준 반려견 이름 (#176). 한 마리 일정이면 null */
  basisPetName: string | null
  verdictFailed: boolean
  /** 판정을 처음 받는 중인가 — `PlanDayVerdict` 의 `pending` */
  verdictPending?: boolean
  onRetryVerdict: () => void
  onStartEdit: () => void
  /**
   * 이 일자 항목을 되싣는 저장이 도는 중이다 (#1488 · `dayItemsLock.blocksEntry`). `순서 편집` 이
   * `disabled` 로 선다 — 예전에는 눌러도 반응 없이 무시됐다. 그 저장의 진행 표시(담기 스피너 ·
   * 모달)가 이유를 말한다.
   */
  editBlocked?: boolean
  add: PlanDayAdd
  visit: PlanDayVisit
  /** 이 일자의 항목 산책 위험도 (#625) */
  walkSafety: PlanDayWalkSafety
  /**
   * 항목 시간 칩 (#1028). **편집 중에는 행 자체가 편집기로 바뀌어 칩이 없다** — 순서 편집은
   * 더 이상 시각을 고치지 않는다 (명세 G0).
   */
  itemTime: PlanDayItemTime
  /** 항목 `메모 수정` (#1460). 없으면 버튼이 서지 않는다 — 편집 중에는 행이 편집기라 어차피 없다 */
  itemMemo?: PlanDayItemMemo
  /**
   * `다시 만들기` 가 가는 곳 (#128). `장소 추가` 와 같이 모달이 아니라 라우트다.
   *
   * **`null` 이면 진입점을 내지 않는다.** 제출(`POST /ai-plans`)이 재생성 검증 앞에서
   * 시작일과 일수를 보므로(`dayRegenerateBlock`) 이미 시작한 여행과 11일 이상 일정은
   * 눌러도 늘 400 이다 — 누를 수 없는 버튼을 보여 주는 대신 뺀다 (`AiPlanFailed.manualHref`
   * 와 같은 판단). **어느 일정이 그런지는 호출부가 안다** — 여기는 `startDate` 를 모른다.
   */
  regenerateHref: string | null
  /**
   * 이 일자가 예보 범위 밖인가 (#1426 · D27-1). `planForecastNotice` 가 일정 단위로 계산한다.
   *
   * 값이 있으면 **제목 옆 칩 하나**가 그 사실을 말하고, 예전 두 문장(판정 자리의 `예보는 …` ·
   * 산책 위험도의 `… 나흘 뒤까지입니다…`)은 일정 상단 안내가 한 번만 말한다.
   * `all` 이면 판정 밴드도 서지 않는다 — 밴드가 할 말이 그 문장뿐이다.
   */
  forecastPending?: DayForecastPending | null
  /** 동선 다시 정렬 제안 (#1462 · D31). 편집 중에는 서지 않는다 */
  routeReorder?: PlanDayRouteReorder | null
}) {
  const label = messages.plan.dayLabel.replace('{day}', String(day))
  const dateText = date === null ? null : (spokenDay(date) ?? date)
  // 다녀온 표시는 담기 · 순서 저장이 그 날 전체를 갈아 끼우면서 초기화된다
  const hasVisited = rows.some((row) => row.item.visited)
  const timeIssues = timeOrderIssues(rows.map((row) => row.item.startTime))
  const level = verdict?.suitabilityLevel ?? null

  return (
    <section aria-label={label} className={INSET_CLASS.card}>
      <div className="flex items-start justify-between gap-4">
        <h2
          id={planDayAnchorId(day)}
          className="text-title-2 text-fg md:text-title-1 min-w-0 scroll-mt-28 font-bold break-keep focus-visible:outline-none"
        >
          {label}
          {dateText !== null && (
            <span className="text-body-1 text-fg-muted ml-1.5 font-medium tabular-nums">
              {dateText}
            </span>
          )}
        </h2>
        {forecastPending !== null ? (
          <Badge tone="neutral" strong className="mt-1 shrink-0">
            {forecastPending === 'all'
              ? messages.plan.forecastPendingChip
              : messages.plan.walkForecastPendingChip}
          </Badge>
        ) : (
          level !== null && (
            <Badge
              tone={METRIC_BADGE_TONE[suitabilityTone(level.code)]}
              strong
              className="mt-1 shrink-0"
            >
              <span>
                <span className="sr-only">{`${messages.common.metricAxisSuitability} `}</span>
                {level.name}
              </span>
            </Badge>
          )
        )}
      </div>

      {(forecastPending !== 'all' || verdictFailed) && (
        <PlanDayVerdict
          verdict={verdict}
          petConditionApplied={petConditionApplied}
          basisPetName={basisPetName}
          failed={verdictFailed}
          pending={verdictPending}
          onRetry={onRetryVerdict}
          dayHasItems={rows.length > 0}
        />
      )}

      {walkSafety.failed ? (
        <ErrorState
          title={messages.plan.walkSafetyErrorTitle}
          retryLabel={messages.plan.walkSafetyRetryAction}
          onRetry={walkSafety.onRetry}
          inset="card"
          headingLevel={3}
          className="px-0 py-4 md:px-0"
        />
      ) : (
        walkSafety.hasLookupFailed && (
          <Button variant="secondary" size="md" onClick={walkSafety.onRetry} className="mt-3">
            {messages.plan.walkSafetyRetryAction}
          </Button>
        )
      )}

      {rows.length === 0 ? (
        <p className="text-body-1 text-fg-muted mt-1">{messages.plan.dayEmpty}</p>
      ) : (
        <ol className="mt-5">
          {rows.map((row, index) => (
            <PlanItemRow
              key={row.item.planItemId}
              model={row}
              visit={visit.visitOf(row.item.planItemId)}
              walkSafety={walkSafety.of(row.item.planItemId)}
              dayPetConditionApplied={petConditionApplied}
              time={{
                onOpen: () => itemTime.onOpen(row.item.planItemId),
                focusKey: timeChipFocusKey(day, index),
              }}
              timeIssue={timeIssues[index] ?? null}
              planId={planId}
              memoEdit={
                itemMemo === undefined
                  ? undefined
                  : {
                      onOpen: () => itemMemo.onOpen(row.item.planItemId),
                      focusKey: memoEditFocusKey(day, index),
                    }
              }
            />
          ))}
        </ol>
      )}

      {routeReorder !== null && rows.length > 0 && (
        <div className="bg-band mb-3 flex flex-col items-start gap-3 rounded-md px-4 py-4 md:flex-row md:items-center md:justify-between">
          <p className="text-body-2 text-fg min-w-0 break-keep">
            {messages.plan.routeReorderNotice.replace(
              '{distance}',
              formatDistance(routeReorder.savedMeters),
            )}
          </p>
          <Button
            variant="outline"
            size="md"
            className="shrink-0"
            aria-label={messages.plan.routeReorderActionLabel.replace('{day}', String(day))}
            onClick={routeReorder.onApply}
          >
            {messages.plan.routeReorderAction}
          </Button>
        </div>
      )}

      <div className={cn('flex flex-wrap items-center gap-2', rows.length === 0 && 'mt-6')}>
        <ButtonLink
          href={add.href}
          variant="secondary"
          size="md"
          leading={<PlusIcon size={20} aria-hidden />}
        >
          {messages.plan.addPlaceAction}
        </ButtonLink>
        {rows.length > 0 && (
          <Button variant="secondary" size="md" onClick={onStartEdit} disabled={editBlocked}>
            {messages.plan.editDayAction}
          </Button>
        )}
        <Button variant="secondary" size="md" aria-haspopup="dialog" onClick={add.onAddMove}>
          {messages.plan.addMoveAction}
        </Button>
        {regenerateHref !== null &&
          (rows.length === 0 ? (
            <ButtonLink
              href={regenerateHref}
              variant="secondary"
              size="md"
              leading={<SparkIcon size={20} />}
            >
              {messages.plan.regenerateEmptyDayAction}
            </ButtonLink>
          ) : (
            <PlanDayOverflowMenu day={day} regenerateHref={regenerateHref} />
          ))}
      </div>

      <PlanIndoorAlternatives
        alternatives={verdict?.indoorAlternatives ?? []}
        places={places}
        addedPlaceIds={add.addedPlaceIds}
        pendingPlaceId={add.pendingPlaceId}
        disabled={add.busy}
        error={add.error}
        onAdd={add.onAdd}
        resetsVisits={hasVisited}
      />
    </section>
  )
}
