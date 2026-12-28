'use client'

import { useState } from 'react'

import { Button } from '@/components/button'
import type { LaterFacilities } from '@/features/emergency/facility-order'
import { FacilityRow } from '@/features/emergency/facility-row'
import { messages } from '@/lib/messages'
import { type Inset, INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'
import type { FacilityTypeCode, NearbyFacilityItem } from '@/types/emergency'

/** 행을 가르는 선. 선은 글과 같은 폭이라 `li` 가 아니라 안쪽 상자에 긋는다 */
export const FACILITY_LIST_CLASS = '[&>li+li>div]:border-border mt-1 [&>li+li>div]:border-t'

/**
 * 문 연 곳이 적을 때 그 아래에 잇는 두 묶음 — 다음에 여는 곳과 진료시간을 모르는 곳 (#1547).
 *
 * 지금 문 연 곳과 섞이지 않게 묶음마다 선과 제목을 세운다. `data-later` 는 e2e 가 "지금 문 연 곳" 만 셀 때 쓴다.
 */
export function LaterFacilityGroups({
  later,
  type,
  showDistance,
  inset = 'card',
  headingLevel = 2,
  now,
}: {
  later: LaterFacilities
  type: FacilityTypeCode | null
  showDistance: boolean
  inset?: Inset
  headingLevel?: 2 | 3
  now: Date
}) {
  const noun = messages.emergency.listNoun[type ?? 'ALL']
  const shared = { showDistance, inset, headingLevel, now, typeImplied: type !== null }

  return (
    <div data-later>
      {later.opening.length > 0 && (
        <Group
          {...shared}
          title={messages.emergency.laterTitle[later.day].replace('{noun}', noun)}
          note={messages.emergency.laterNote}
          facilities={later.opening}
          initial={5}
        />
      )}
      {later.unknown.length > 0 && (
        <Group
          {...shared}
          title={messages.emergency.unknownHoursTitle.replace('{noun}', noun)}
          note={messages.emergency.unknownHoursNote}
          facilities={later.unknown}
          initial={3}
        />
      )}
    </div>
  )
}

function Group({
  title,
  note,
  facilities,
  initial,
  showDistance,
  typeImplied,
  inset,
  headingLevel,
  now,
}: {
  title: string
  note: string
  facilities: NearbyFacilityItem[]
  /** 처음에 보이는 수. 나머지는 버튼으로 편다 */
  initial: number
  showDistance: boolean
  typeImplied: boolean
  inset: Inset
  headingLevel: 2 | 3
  now: Date
}) {
  const [expanded, setExpanded] = useState(false)
  const Heading = `h${headingLevel}` as const
  const hidden = expanded ? 0 : Math.max(0, facilities.length - initial)

  return (
    <section className="border-border mt-6 border-t pt-6">
      <div className={INSET_CLASS[inset]}>
        <Heading className="text-title-2 text-fg font-bold break-keep">{title}</Heading>
        <p className="text-body-2 text-fg-muted break-keep tabular-nums">
          {note.replace('{n}', String(facilities.length))}
        </p>
      </div>
      <ul className={FACILITY_LIST_CLASS}>
        {(expanded ? facilities : facilities.slice(0, initial)).map((facility) => (
          <FacilityRow
            key={facility.facilityId}
            facility={facility}
            showDistance={showDistance}
            inset={inset}
            typeImplied={typeImplied}
            statusImplied
            now={now}
          />
        ))}
      </ul>
      {hidden > 0 && (
        <div className={cn('mt-2', INSET_CLASS[inset])}>
          <Button variant="secondary" onClick={() => setExpanded(true)} className="w-full">
            {messages.emergency.laterMore.replace('{n}', String(hidden))}
          </Button>
        </div>
      )}
    </section>
  )
}
