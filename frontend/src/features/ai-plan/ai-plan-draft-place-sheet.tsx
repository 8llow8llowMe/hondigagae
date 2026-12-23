'use client'

import Image from 'next/image'

import type { ReactNode } from 'react'

import { Badge } from '@/components/badge'
import { BottomSheet } from '@/components/bottom-sheet'
import { Button } from '@/components/button'
import { ChevronRightIcon } from '@/components/icons'
import type { DraftThumbnail } from '@/lib/ai-plan/draft-thumbnail'
import { itemTypeLabel } from '@/lib/ai-plan/item-type'
import { messages } from '@/lib/messages'
import { photoFitClass } from '@/lib/place/copyright'
import type { AiPlanScheduleItem } from '@/types/ai-plan'

/** 시트가 그리는 한 항목 — 미리보기가 이미 가진 값만 모은다. 새 조회를 만들지 않는다 */
export type DraftPlaceSummary = {
  item: AiPlanScheduleItem
  /** 장소 id — 시트는 장소가 있는 항목에서만 열린다 */
  placeId: string
  meta: string | undefined
  thumbnail: DraftThumbnail
  /** 담으면 들어갈 시각 `HH:mm`. 담기가 싣지 않거나 20:00 을 넘으면 null */
  startTime: string | null
  delisted: boolean
  excluded: boolean
}

/**
 * 미리보기 항목의 장소 요약 시트 — #1432 · 명세 S11-2.
 *
 * **시트다, 페이지 이동이 아니다.** 담기 전 상태(고친 제목 · 뺀 항목)는 화면 state 라 `/places/{id}`
 * 로 같은 탭 이동하면 사라진다 — `BottomSheet` 가 "흐름을 잇는 선택" 으로 있는 이유와 같다
 * (DESIGN.md §5-2). 더 보려면 **새 탭**으로 장소 상세를 연다(그 낱말을 버튼에 쓴다).
 *
 * **보강 응답에서 이미 받은 값만 쓴다** — 사진 · 주소 · 실내는 `useDraftPlaces` 가 받은 그대로다.
 * 시트를 위해 상세를 다시 부르지 않는다.
 */
export function AiPlanDraftPlaceSheet({
  summary,
  onClose,
  onToggleExcluded,
}: {
  /** null 이면 닫혀 있다 */
  summary: DraftPlaceSummary | null
  onClose: () => void
  /** 빼기 · 다시 넣기. 없으면 닫기만 있다 */
  onToggleExcluded?: ((placeId: string) => void) | undefined
}) {
  return (
    <BottomSheet
      open={summary !== null}
      onClose={onClose}
      title={summary === null ? '' : summaryTitle(summary.item)}
      footer={
        summary === null ? undefined : (
          <div className="flex gap-2">
            {onToggleExcluded !== undefined && (
              <Button
                variant="secondary"
                size="lg"
                className="flex-1"
                onClick={() => {
                  onToggleExcluded(summary.placeId)
                  onClose()
                }}
              >
                {summary.excluded
                  ? messages.aiPlan.placeSheetInclude
                  : messages.aiPlan.placeSheetExclude}
              </Button>
            )}
            <Button size="lg" className="flex-1" onClick={onClose}>
              {messages.common.close}
            </Button>
          </div>
        )
      }
    >
      {summary !== null && <AiPlanDraftPlaceSummary summary={summary} />}
    </BottomSheet>
  )
}

/**
 * 시트 본문 — 표시 전용이라 node 환경에서 렌더 테스트가 된다 (`BottomSheet` 는 열리면 body 로
 * 포털하므로 그것까지는 렌더하지 않는다).
 *
 * 순서는 **주소 · 사진 → AI 설명 → 시각** 다. 사진이 없으면 그림으로 메우지 않는다.
 */
export function AiPlanDraftPlaceSummary({ summary }: { summary: DraftPlaceSummary }) {
  const { item, placeId, meta, thumbnail, startTime, delisted, excluded } = summary
  const typeLabel = itemTypeLabel(item.itemType)
  const note = (item.note ?? '').trim()

  return (
    <div className="flex flex-col px-6 pb-2">
      <p className="text-body-1 text-fg-muted break-words break-keep">
        {[typeLabel, meta].filter((part) => part !== null && part !== undefined).join(', ')}
      </p>
      {delisted && <Badge tone="danger">{messages.aiPlan.itemPlaceDelisted}</Badge>}

      {thumbnail != null && (
        <div className="bg-band relative mt-4 h-38 w-full overflow-hidden rounded-sm">
          <Image
            src={thumbnail.src}
            alt=""
            fill
            sizes="(min-width: 768px) 448px, 100vw"
            className={photoFitClass(thumbnail.cpyrhtDivCd)}
          />
        </div>
      )}

      <dl className="divide-border mt-2 divide-y">
        {note !== '' && <SheetFact label={messages.aiPlan.placeSheetNoteLabel}>{note}</SheetFact>}
        {!excluded && startTime !== null && (
          <SheetFact label={messages.aiPlan.placeSheetTimeLabel}>
            <time dateTime={startTime} className="tabular-nums">
              {startTime}
            </time>
          </SheetFact>
        )}
      </dl>
      {excluded && (
        <p className="text-body-2 text-fg-muted pb-3">{messages.aiPlan.placeSheetExcluded}</p>
      )}

      {/* 같은 탭으로 옮기면 고친 제목과 뺀 항목이 사라진다 */}
      <a
        href={`/places/${encodeURIComponent(placeId)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-body-2 text-fg focus-visible:ring-brand-500 inline-flex h-11 items-center gap-1 self-start rounded-md font-semibold focus-visible:ring-2 focus-visible:outline-none"
      >
        {messages.aiPlan.placeSheetOpenDetail}
        <ChevronRightIcon size={16} aria-hidden />
      </a>
    </div>
  )
}

function SheetFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="py-4">
      <dt className="text-title-2 text-fg font-bold">{label}</dt>
      <dd className="text-body-2 text-fg-muted break-words break-keep">{children}</dd>
    </div>
  )
}

function summaryTitle(item: AiPlanScheduleItem): string {
  const title = (item.title ?? '').trim()
  return title === '' ? messages.aiPlan.itemTitleUnknown : title
}
