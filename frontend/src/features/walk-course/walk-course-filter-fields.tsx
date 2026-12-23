'use client'

import { useRef, useState } from 'react'

import { Chip, ChipGroup } from '@/components/chip'
import { ChevronDownIcon } from '@/components/icons'
import { Menu, MenuAnchor } from '@/components/menu'
import { messages } from '@/lib/messages'
import {
  WALK_COURSE_ACTIVITY_PARAMS,
  type WalkCourseActivityChoice,
  type WalkCourseActivityParam,
  type WalkCourseSort,
} from '@/types/walk-course'

/**
 * 고를 수 있는 활동량. 이름은 반려견 프로필 옵션에서 그대로 가져온다 — 같은 값의 이름을
 * 두 곳에 두면 한쪽만 바뀐다.
 */
const ACTIVITY_OPTIONS = WALK_COURSE_ACTIVITY_PARAMS.flatMap((code) => {
  const label = messages.pet.options.activityLevel.find((option) => option.code === code)?.name
  return label === undefined ? [] : [{ code, label }]
})

/**
 * 활동량 칩. `높음` 이 없는 것은 서버가 걷는 시간 상한을 두지 않아 전체와 결과가 같아서다.
 *
 * **`applied` 는 실제로 서버에 보낸 값이다.** 주소에 없어도 반려견 프로필에서 온 값이
 * 걸려 있을 수 있고, 그때 `전체` 를 선택으로 그리면 화면이 거짓말을 한다.
 */
export function WalkCourseActivityField({
  applied,
  onChange,
}: {
  applied: WalkCourseActivityParam | null
  onChange: (next: WalkCourseActivityChoice) => void
}) {
  return (
    <ChipGroup
      label={messages.walkCourse.activityGroupLabel}
      exclusive
      className="flex flex-wrap gap-2"
    >
      <Chip exclusive selected={applied === null} onSelect={() => onChange('ALL')}>
        {messages.walkCourse.activityAll}
      </Chip>
      {ACTIVITY_OPTIONS.map(({ code, label }) => (
        <Chip key={code} exclusive selected={applied === code} onSelect={() => onChange(code)}>
          {label}
        </Chip>
      ))}
    </ChipGroup>
  )
}

/** 정렬 — 지금 순서를 글자로 보여 주고 누르면 메뉴가 열린다 */
export function WalkCourseSortField({
  sort,
  onChange,
}: {
  sort: WalkCourseSort | null
  onChange: (next: WalkCourseSort | null) => void
}) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const label = (value: WalkCourseSort | null) =>
    value === null ? messages.walkCourse.sortCourseNo : messages.walkCourse.sortDistanceAsc

  return (
    <MenuAnchor className="shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${messages.walkCourse.sortGroupLabel} ${label(sort)}`}
        onClick={() => setOpen((value) => !value)}
        className="text-body-1 text-fg focus-visible:ring-brand-500 flex h-11 cursor-pointer items-center gap-1.5 rounded-md font-semibold whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
      >
        {label(sort)}
        <ChevronDownIcon size={16} aria-hidden />
      </button>
      <Menu
        open={open}
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
        label={messages.walkCourse.sortGroupLabel}
        className="top-full right-0"
        items={[null, 'DISTANCE_ASC' as const].map((value) => ({
          label: label(value),
          onSelect: () => onChange(value),
        }))}
      />
    </MenuAnchor>
  )
}
