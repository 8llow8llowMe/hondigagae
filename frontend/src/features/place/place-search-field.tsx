'use client'

import { useEffect, useState } from 'react'

import { SearchIcon } from '@/components/icons'
import { usePlaceFilterNav } from '@/features/place/use-place-filter-nav'
import { messages } from '@/lib/messages'
import { INSET_CLASS } from '@/lib/ui/inset'
import { KEYWORD_MAX_LENGTH, normalizeKeyword } from '@/lib/url/keyword'
import { cn } from '@/lib/utils/cn'
import type { PlaceFilters } from '@/types/place'

const INPUT_ID = 'place-keyword'

/**
 * 장소 이름·주소 검색 — 이슈 #431 (계약은 #421).
 *
 * 검색어는 `PlaceFilters.keyword` 의 한 축이고 URL `?keyword=` 에 산다
 * (`architecture-guide.md` §10). 필터 칩과 **같은 `usePlaceFilterNav`** 를 써서 초기화가
 * 검색어도 함께 지우고, 목록과 지도를 오가도 조건이 남는다.
 *
 * **한 칸으로 보이지만 앞의 돋보기가 제출 버튼이다.** 화면 키보드의 검색 키와 엔터만으로
 * 제출하게 두면 마우스 · 스위치 사용자가 제출할 방법이 없다.
 *
 * ### 즉시 반영하지 않는다
 *
 * 한 글자마다 `router.replace` 가 나가면 조회가 타이핑 수만큼 생기고 주소가 그만큼
 * 덮어써진다. 제출(엔터 · 돋보기)이 확정 지점이다. 디바운스를 두지 않은 것은 언제 찾기
 * 시작했는지를 사용자가 알 수 있어야 해서다.
 */
export function PlaceSearchField({
  filters,
  compact = false,
  id = INPUT_ID,
  className,
}: {
  filters: PlaceFilters
  /** 지도 위에 뜨는 자리용. 흰 바탕과 테두리를 갖고 짧은 placeholder 를 쓴다 */
  compact?: boolean
  /**
   * **한 화면에 두 벌이 설 수 있어 `id` 를 받는다** (#596). 지도 갈래는 오버레이
   * (`lg:hidden`)와 좌측 패널(`hidden lg:block`)을 **둘 다 렌더**하고 CSS 로만 감춘다 —
   * 같은 `id` 가 둘이면 `htmlFor` 가 어느 입력을 가리키는지 문서가 정하지 못한다.
   */
  id?: string
  /** 레이아웃 유틸리티만. 카드/지도 어느 면에 서는지는 담는 곳이 정한다 */
  className?: string
}) {
  const { apply } = usePlaceFilterNav()
  const [text, setText] = useState(filters.keyword ?? '')

  /*
    **URL 이 바뀌면 입력도 따라간다.** 초기화·뒤로가기·보기 전환이 `keyword` 를 바꾸는데
    입력이 제 값을 들고 있으면 화면에 보이는 검색어와 실제 조건이 갈린다.
  */
  useEffect(() => {
    setText(filters.keyword ?? '')
  }, [filters.keyword])

  function submit(keyword: string | null): void {
    apply({ ...filters, keyword })
  }

  return (
    <form
      role="search"
      aria-label={messages.place.searchLabel}
      className={className ?? cn('pt-3', INSET_CLASS.card)}
      onSubmit={(event) => {
        event.preventDefault()
        submit(normalizeKeyword(text))
      }}
    >
      <label htmlFor={id} className="sr-only">
        {messages.place.searchLabel}
      </label>
      <div
        className={cn(
          'focus-within:ring-brand-500 flex h-12.5 items-center rounded-md focus-within:ring-2',
          compact ? 'border-border-strong bg-bg border' : 'bg-band',
        )}
      >
        <button
          type="submit"
          aria-label={messages.place.searchAction}
          className="text-fg-muted hover:text-fg focus-visible:ring-brand-500 flex size-12 shrink-0 items-center justify-center rounded-md focus-visible:ring-2 focus-visible:outline-none"
        >
          <SearchIcon size={20} />
        </button>
        <input
          id={id}
          value={text}
          onChange={(event) => setText(event.target.value)}
          type="search"
          enterKeyHint="search"
          maxLength={KEYWORD_MAX_LENGTH}
          placeholder={
            compact ? messages.place.searchPlaceholderShort : messages.place.searchPlaceholder
          }
          className="text-body-1 text-fg placeholder:text-fg-muted h-full min-w-0 flex-1 rounded-md bg-transparent pr-4 outline-none"
        />
      </div>
    </form>
  )
}
