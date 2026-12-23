'use client'

import { useState } from 'react'
import Link from 'next/link'

import { BottomSheet } from '@/components/bottom-sheet'
import { ChevronDownIcon } from '@/components/icons'
import { CONGESTION_DOT_TONE } from '@/components/metric'
import { Skeleton } from '@/components/skeleton'
import { congestionSayLine, dayText } from '@/features/place/place-detail-summary'
import { PlacePageSection } from '@/features/place/place-page-frame'
import { LevelBadge, RetryLine, TEXT_BUTTON_CLASS } from '@/features/place/place-section-parts'
import {
  CONGESTION_DAYS,
  type CongestionDays,
  type CongestionWithAnswer,
  formatCongestionRange,
  hasCongestionAnswer,
  splitDay,
  weekdayIndex,
} from '@/lib/insight/congestion'
import { congestionTone } from '@/lib/insight/tone'
import { messages } from '@/lib/messages'
import { pickTripCongestions } from '@/lib/place/plan-context'
import { fillTemplate } from '@/lib/text/template'
import { cn } from '@/lib/utils/cn'
import type { DailyCongestionItem } from '@/types/insight'
import type { PlaceCongestionResponse } from '@/types/insight'

export const CONGESTION_HEADING_ID = 'place-congestion-heading'

export type PlaceCongestionPanelProps = {
  /** 조회 전이거나 실패면 null */
  data: PlaceCongestionResponse | null
  loading: boolean
  failed: boolean
  onRetry: () => void
  /** 지금 보고 있는 기간 */
  days: CongestionDays
  onDaysChange: (days: CongestionDays) => void
  /**
   * 일정에서 들어왔을 때의 여행 날짜 (#1429 · 장소상세-세부명세 D1-5). 있으면 **받아 둔
   * 기간에서 여행일만 골라** `가장 덜 붐비는 날` 보다 먼저 보여 준다. 없으면 지금 동작이다.
   */
  tripDates?: string[] | null
}

/**
 * "언제 가면 덜 붐빌까" — 가장 한산한 날을 문장으로 먼저 말하고 달력으로 편다.
 *
 * 예측이 없는 날은 빈 원이다. **모르는 날을 한산한 날처럼 칠하지 않는다.**
 */
export function PlaceCongestionPanel({
  data,
  loading,
  failed,
  onRetry,
  days,
  onDaysChange,
  tripDates = null,
}: PlaceCongestionPanelProps) {
  return (
    <PlacePageSection title={messages.place.detailCongestionTitle} titleId={CONGESTION_HEADING_ID}>
      {loading ? (
        <BodySkeleton />
      ) : failed || data === null ? (
        <RetryLine
          message={messages.place.detailCongestionErrorTitle}
          retryLabel={messages.common.retry}
          onRetry={onRetry}
        />
      ) : hasCongestionAnswer(data) ? (
        <CongestionBody data={data} days={days} onDaysChange={onDaysChange} tripDates={tripDates} />
      ) : (
        <EmptyBody />
      )}
    </PlacePageSection>
  )
}

function CongestionBody({
  data,
  days,
  onDaysChange,
  tripDates,
}: {
  data: CongestionWithAnswer
  days: CongestionDays
  onDaysChange: (days: CongestionDays) => void
  tripDates: string[] | null
}) {
  const say = congestionSayLine(data.leastCrowded, data.dailyCongestions)
  const hasUnknown = data.dailyCongestions.some((item) => item.concentrationRate === null)

  return (
    <div className="flex flex-col gap-2 px-6 md:px-0">
      {tripDates !== null && (
        <TripDays items={pickTripCongestions(data.dailyCongestions, tripDates)} />
      )}
      {say !== null && (
        <p className="text-body-1 text-fg font-normal break-keep tabular-nums">{say}</p>
      )}
      <CongestionCalendar items={data.dailyCongestions} pickedDate={data.leastCrowded.date} />
      <p className="text-body-2 text-fg-muted break-keep">
        {hasUnknown
          ? messages.place.detailCongestionUnknownNote
          : messages.place.detailCongestionLegend}
      </p>
      <div className="flex flex-wrap items-center gap-x-6">
        <DaysToggle days={days} onDaysChange={onDaysChange} />
        <RangeHelp range={formatCongestionRange(data.fromDate, data.toDate)} />
      </div>
    </div>
  )
}

/**
 * 일요일에 시작하는 달력. 첫날 앞의 빈 칸은 **목록 항목으로 세지 않는다** — 화면을 읽는
 * 사람에게 없는 날을 읽어 주지 않는다. 첫날의 열만 정하면 나머지는 저절로 흐른다.
 */
export function CongestionCalendar({
  items,
  pickedDate,
}: {
  items: DailyCongestionItem[]
  pickedDate: string | null
}) {
  const first = items[0]
  if (first === undefined) return null
  const start = weekdayIndex(first.date)

  return (
    <div className="pt-2">
      <div aria-hidden className="text-body-2 text-fg-muted grid grid-cols-7 pb-1 text-center">
        {messages.place.weekdays.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <ul className="grid grid-cols-7 gap-y-1">
        {items.map((item, index) => (
          <DayCell
            key={item.date}
            item={item}
            picked={item.date === pickedDate}
            column={index === 0 && start !== null ? start + 1 : null}
          />
        ))}
      </ul>
    </div>
  )
}

function DayCell({
  item,
  picked,
  column,
}: {
  item: DailyCongestionItem
  picked: boolean
  column: number | null
}) {
  const parts = splitDay(item.date)
  const rate = item.concentrationRate
  const tone = rate === null ? 'unknown' : congestionTone(item.level.code)

  return (
    <li
      className={cn(
        'text-body-2 flex h-11 flex-col items-center justify-center gap-1 rounded-sm tabular-nums',
        picked ? 'bg-fg text-fg-inverse font-semibold' : 'text-fg',
      )}
      style={column === null ? undefined : { gridColumnStart: column }}
    >
      <span aria-hidden className="leading-none">
        {parts?.day ?? item.date}
      </span>
      <span aria-hidden className={cn('size-1.5 rounded-full', CONGESTION_DOT_TONE[tone])} />
      <span className="sr-only">
        {parts === null ? item.date : fillTemplate(messages.place.detailCongestionBar, parts)}{' '}
        {item.level.name}
        {rate !== null && ` ${messages.place.detailCongestionRateLabel} ${Math.round(rate)}`}
      </span>
    </li>
  )
}

/** 일정에서 들어왔을 때 여행일의 혼잡도를 먼저 보여 준다. 받은 기간 밖의 날은 빠진다 */
function TripDays({ items }: { items: DailyCongestionItem[] }) {
  if (items.length === 0) return null
  return (
    <div className="bg-band flex flex-col gap-2 rounded-md p-4">
      <span className="text-body-2 text-fg-muted">{messages.place.detailCongestionTripLabel}</span>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.date} className="flex items-center justify-between gap-3">
            <span className="text-body-1 text-fg font-semibold tabular-nums">
              {dayText(item.date) ?? item.date}
            </span>
            <LevelBadge tone={congestionTone(item.level.code)}>{item.level.name}</LevelBadge>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** 자료가 없는 장소. 한산하다는 뜻으로 읽히지 않게 이유를 적고 다른 장소로 잇는다 */
function EmptyBody() {
  return (
    <div className="flex flex-col items-start px-6 md:px-0">
      <p className="text-body-1 text-fg font-semibold break-keep">
        {messages.place.detailCongestionEmptyTitle}
      </p>
      <p className="text-body-2 text-fg-muted break-keep">
        {messages.place.detailCongestionEmptyDescription}
      </p>
      <Link href="/places" className={TEXT_BUTTON_CLASS}>
        {messages.place.detailCongestionEmptyAction}
      </Link>
    </div>
  )
}

function DaysToggle({
  days,
  onDaysChange,
}: {
  days: CongestionDays
  onDaysChange: (days: CongestionDays) => void
}) {
  const isMonth = days === CONGESTION_DAYS.month
  return (
    <button
      type="button"
      onClick={() => onDaysChange(isMonth ? CONGESTION_DAYS.week : CONGESTION_DAYS.month)}
      className={TEXT_BUTTON_CLASS}
    >
      {isMonth ? messages.place.detailCongestionCollapse : messages.place.detailCongestionExpand}
      <ChevronDownIcon
        size={18}
        aria-hidden
        className={cn('shrink-0 transition-transform', isMonth && 'rotate-180')}
      />
    </button>
  )
}

/** "예측 범위" — 받은 기간과 예측이 어디까지 있는지 */
function RangeHelp({ range }: { range: string | null }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={TEXT_BUTTON_CLASS}
      >
        {messages.place.detailCongestionRangeAction}
      </button>
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title={messages.place.detailCongestionRangeTipLabel}
      >
        <div className="text-body-1 text-fg flex flex-col gap-2 px-6 pb-6 font-normal break-keep">
          {range !== null && (
            <p className="font-semibold tabular-nums">
              {fillTemplate(messages.place.detailCongestionRange, { range })}
            </p>
          )}
          <p>{messages.place.detailCongestionExtendedNote}</p>
        </div>
      </BottomSheet>
    </>
  )
}

function BodySkeleton() {
  return (
    <div className="flex flex-col gap-3 px-6 md:px-0">
      <Skeleton variant="text" className="h-5 w-4/5" />
      <Skeleton variant="text" className="h-60 w-full rounded-md" />
    </div>
  )
}
