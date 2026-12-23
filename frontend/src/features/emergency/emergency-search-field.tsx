'use client'

import { useEffect, useState } from 'react'

import { SearchIcon } from '@/components/icons'
import { messages } from '@/lib/messages'
import { KEYWORD_MAX_LENGTH, normalizeKeyword } from '@/lib/url/keyword'
import { cn } from '@/lib/utils/cn'
import type { FacilityFilters } from '@/types/emergency'

const INPUT_ID = 'emergency-keyword'

/**
 * 시설 이름·주소 검색 (#584). **제출할 때만 조건이 바뀐다** — 한 글자마다 목록이 갈리면
 * 급한 사람이 읽던 줄을 놓친다. 비우고 제출하면 검색이 풀린다.
 *
 * `검색` 버튼은 아직 반영하지 않은 글자가 있을 때만 나온다. 엔터로도 같은 일이 된다.
 */
export function EmergencySearchField({
  filters,
  onFiltersChange,
  id = INPUT_ID,
  floating = false,
  className,
}: {
  filters: FacilityFilters
  onFiltersChange: (next: FacilityFilters) => void
  /** 한 화면에 둘이 서면 `label` 이 엉뚱한 입력을 가리킨다 */
  id?: string
  /** 지도 위에 뜬다 — 흰 면과 그림자로 지도에서 떼어 놓는다 */
  floating?: boolean
  className?: string
}) {
  const [text, setText] = useState(filters.keyword ?? '')

  // 뒤로 가기·초기화로 주소가 바뀌면 입력도 따라간다
  useEffect(() => {
    setText(filters.keyword ?? '')
  }, [filters.keyword])

  const pending = normalizeKeyword(text) !== filters.keyword

  return (
    <form
      role="search"
      aria-label={messages.emergency.searchLabel}
      className={cn(
        'focus-within:ring-brand-500 flex items-center gap-2 rounded-md ps-4 pe-1 focus-within:ring-2',
        floating ? 'bg-bg h-11 shadow-md' : 'bg-band h-13',
        className,
      )}
      onSubmit={(event) => {
        event.preventDefault()
        onFiltersChange({ ...filters, keyword: normalizeKeyword(text) })
      }}
    >
      <SearchIcon size={20} aria-hidden className="text-fg-muted shrink-0" />
      <label htmlFor={id} className="sr-only">
        {messages.emergency.searchLabel}
      </label>
      <input
        id={id}
        value={text}
        onChange={(event) => setText(event.target.value)}
        type="search"
        enterKeyHint="search"
        maxLength={KEYWORD_MAX_LENGTH}
        placeholder={messages.emergency.searchPlaceholder}
        className="text-body-1 text-fg placeholder:text-fg-muted h-full min-w-0 flex-1 bg-transparent font-normal outline-none"
      />
      {pending && (
        <button
          type="submit"
          className="text-body-2 text-fg focus-visible:ring-brand-500 h-11 shrink-0 rounded-md px-3 font-semibold focus-visible:ring-2 focus-visible:outline-none"
        >
          {messages.emergency.searchAction}
        </button>
      )}
    </form>
  )
}
