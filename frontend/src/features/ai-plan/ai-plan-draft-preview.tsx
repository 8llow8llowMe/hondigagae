'use client'

import { useState } from 'react'

import { EmptyState } from '@/components/empty-state'
import { ReasonList } from '@/components/reason-list'
import { AiPlanDraftItemRow } from '@/features/ai-plan/ai-plan-draft-item-row'
import {
  AiPlanDraftPlaceSheet,
  type DraftPlaceSummary,
} from '@/features/ai-plan/ai-plan-draft-place-sheet'
import { draftDayCoverage, isVisitDay } from '@/lib/ai-plan/draft-days'
import { draftItemDistances } from '@/lib/ai-plan/draft-distance'
import { draftItemThumbnail, type DraftPhoto } from '@/lib/ai-plan/draft-thumbnail'
import { draftDayPreviewTimes } from '@/lib/ai-plan/draft-to-plan'
import type { LatLng } from '@/lib/geo/coord'
import { messages } from '@/lib/messages'
import { formatStartTime } from '@/lib/plan/start-time'
import type { AiPlanDraft, AiPlanScheduleItem } from '@/types/ai-plan'

export type AiPlanDraftPreviewProps = {
  draft: AiPlanDraft
  /** 기간에서 센 총 일수. 못 셌으면 null */
  totalDays: number | null
  /**
   * `placeId` → 메타 줄 (`제주시 한림읍, 야외`). 보강 결과 (명세 S6 · #112).
   * 조립은 `use-draft-places.ts` 가 한다 — 이 컴포넌트는 표시 전용이다.
   */
  metaLines: ReadonlyMap<string, string>
  /**
   * `placeId` → 좌표. 같은 보강 결과에서 나온다 (#100). **없는 항목은 거리 줄이 없다** —
   * 보강이 아직이거나 실패했거나 원천에 좌표가 없는 경우다.
   */
  coords: ReadonlyMap<string, LatLng>
  /**
   * `placeId` → 썸네일 src. 같은 보강 결과에서 나온다 (#1127). **`null` 은 사진 없음(확정),
   * 키가 없으면 보강 중이다** — 행이 둘을 다르게 그린다 (`lib/ai-plan/draft-thumbnail.ts`).
   */
  thumbnails: ReadonlyMap<string, DraftPhoto | null>
  /**
   * 담을 수 없는 `placeId` — `PLAN_004` 원인 후보. 상세 응답의 `delisted: true`(200)와
   * 병합(404)이 함께 들어 있다 (#146)
   */
  delistedPlaceIds: ReadonlySet<string>
  /** 담기에서 빼기로 표시한 `placeId` */
  excludedPlaceIds: ReadonlySet<string>
  /**
   * 이 초안을 이미 담았는가 (#1041). 서버가 작업에 `committedPlanId` 를 실어 올 때만 참이다 —
   * 그때 "아직 저장되지 않았어요" 는 거짓이라 문구를 바꾼다.
   */
  committed: boolean
  /** 항목 빼기와 다시 넣기. 이미 담았거나 담을 수 없는 초안에는 넘기지 않는다 */
  onToggleExcluded?: (placeId: string) => void
}

/**
 * 초안 미리보기 — 일자마다 절 하나, 항목마다 시간 줄 하나다 (명세 S6).
 *
 * 화면 제목과 기간은 `AiPlanJobView` 의 머리가 말한다. 담기 양식도 그쪽 옆 열에 있다.
 *
 * 담으면 들어갈 시각을 줄마다 보인다 (#1432). 담기와 같은 `draftDayPreviewTimes` 에 담기와 같은
 * 제외 · 기간 · 좌표를 넘긴다. 셋 중 하나라도 다르면 화면 값과 저장 값이 갈린다. 이미 담은
 * 초안에는 내지 않는다. 저장된 일정의 시각은 그 뒤 고쳐졌을 수 있다.
 */
export function AiPlanDraftPreview({
  draft,
  totalDays,
  metaLines,
  coords,
  thumbnails,
  delistedPlaceIds,
  excludedPlaceIds,
  committed,
  onToggleExcluded,
}: AiPlanDraftPreviewProps) {
  /** 시트로 연 행 — 일차와 그 일차 안 자리. 초안이 바뀌어 사라지면 시트도 닫힌 것으로 읽는다 */
  const [selected, setSelected] = useState<{ day: number; index: number } | null>(null)
  // 만든 날은 방문 항목이 있는 날이다 (#1270). `days.length` 로 세면 모두 빈 초안이 가득 찬 것이 된다
  const coverage = draftDayCoverage(draft, totalDays)

  // `placeId` 가 없는 항목(이동)은 좌표도 없다
  const coordOf = (item: AiPlanScheduleItem): LatLng | null =>
    item.placeId === null ? null : (coords.get(item.placeId) ?? null)

  // 숙소뿐이거나 전부 빈 초안은 담을 일정이 아니다. 서버도 같은 초안을 `AIPLAN_022` 로 실패시킨다
  if (coverage.made === 0) {
    return (
      <EmptyState
        inset="main"
        title={messages.aiPlan.emptyDraftTitle}
        description={messages.aiPlan.emptyDraftDescription}
      />
    )
  }

  return (
    <>
      <div className="flex flex-col gap-11 px-6 md:gap-14 md:px-0">
        {(coverage.partial || draft.reasons.length > 0) && (
          <div className="flex flex-col gap-4">
            {/* 채우지 못한 날을 감추지 않는다 (명세 S6). `COMPLETED` 여도 일부 일자가 비어 온다 */}
            {coverage.partial && (
              <div className="bg-band text-body-2 rounded-md px-4 py-4 break-keep">
                <p className="text-fg font-semibold">
                  {messages.aiPlan.partialDays
                    .replace('{total}', String(coverage.total))
                    .replace('{made}', String(coverage.made))}
                </p>
                <p className="text-fg-muted">{messages.aiPlan.partialDaysDescription}</p>
              </div>
            )}
            {draft.reasons.length > 0 && (
              <ReasonList
                reasons={draft.reasons.map((reason) => ({ description: reason.description }))}
              />
            )}
          </div>
        )}

        {draft.days.map((dayItem) => {
          const distances = draftItemDistances(dayItem.items, coordOf)
          const startTimes = committed
            ? []
            : draftDayPreviewTimes(dayItem, { totalDays, excludedPlaceIds, coords })

          return (
            <section key={dayItem.day} aria-labelledby={`ai-draft-day-${dayItem.day}`}>
              <h2
                id={`ai-draft-day-${dayItem.day}`}
                className="text-title-2 md:text-title-1 text-fg font-bold tracking-tight"
              >
                {messages.aiPlan.dayLabel.replace('{day}', String(dayItem.day))}
              </h2>
              {!isVisitDay(dayItem) && (
                <p className="text-body-1 text-fg-muted mt-1.5 break-keep">
                  {messages.aiPlan.emptyDayTitle} {messages.aiPlan.emptyDayDescription}
                </p>
              )}
              {dayItem.items.length > 0 && (
                <ol className="mt-5">
                  {dayItem.items.map((item, index) => {
                    const { placeId } = item
                    return (
                      <AiPlanDraftItemRow
                        key={`${dayItem.day}-${index}-${item.title}`}
                        item={item}
                        meta={placeId === null ? undefined : metaLines.get(placeId)}
                        distanceMeters={distances[index] ?? null}
                        delisted={placeId !== null && delistedPlaceIds.has(placeId)}
                        excluded={placeId !== null && excludedPlaceIds.has(placeId)}
                        startTime={formatStartTime(startTimes[index] ?? null)}
                        // 장소가 없는 항목은 보여 줄 것도, 뺄 기준도 없다
                        {...(placeId === null
                          ? {}
                          : { onSelect: () => setSelected({ day: dayItem.day, index }) })}
                        {...(placeId === null || onToggleExcluded === undefined
                          ? {}
                          : { onToggleExcluded: () => onToggleExcluded(placeId) })}
                      />
                    )
                  })}
                </ol>
              )}
            </section>
          )
        })}
      </div>

      <AiPlanDraftPlaceSheet
        summary={
          selected === null
            ? null
            : selectedSummary(selected, {
                draft,
                totalDays,
                committed,
                metaLines,
                coords,
                thumbnails,
                delistedPlaceIds,
                excludedPlaceIds,
              })
        }
        onClose={() => setSelected(null)}
        onToggleExcluded={onToggleExcluded}
      />
    </>
  )
}

function selectedSummary(
  selected: { day: number; index: number },
  props: Pick<
    AiPlanDraftPreviewProps,
    | 'draft'
    | 'totalDays'
    | 'committed'
    | 'metaLines'
    | 'coords'
    | 'thumbnails'
    | 'delistedPlaceIds'
    | 'excludedPlaceIds'
  >,
): DraftPlaceSummary | null {
  const dayItem = props.draft.days.find((candidate) => candidate.day === selected.day)
  const item = dayItem?.items[selected.index]
  if (dayItem === undefined || item === undefined || item.placeId === null) return null

  const startTime = props.committed
    ? null
    : formatStartTime(
        draftDayPreviewTimes(dayItem, {
          totalDays: props.totalDays,
          excludedPlaceIds: props.excludedPlaceIds,
          coords: props.coords,
        })[selected.index] ?? null,
      )

  return {
    item,
    placeId: item.placeId,
    meta: props.metaLines.get(item.placeId),
    thumbnail: draftItemThumbnail(item, props.thumbnails),
    startTime,
    delisted: props.delistedPlaceIds.has(item.placeId),
    excluded: props.excludedPlaceIds.has(item.placeId),
  }
}
