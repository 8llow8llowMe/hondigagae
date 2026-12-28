'use client'

import { useState } from 'react'

import { BottomSheet } from '@/components/bottom-sheet'
import { Button } from '@/components/button'
import { Chip, ChipGroup } from '@/components/chip'
import { FilterListHeading } from '@/components/filter-list'
import { ChevronDownIcon } from '@/components/icons'
import { ScrollRailArrows, useScrollRail } from '@/components/scroll-rail'
import { useSelectedPet } from '@/features/nav/use-selected-pet'
import { PLACE_KIND_LABEL, placeKindOf, SIGUNGU_LABEL } from '@/features/place/filter-labels'
import {
  ContentTypeTiles,
  IndoorField,
  PetSizeField,
  RegionTiles,
} from '@/features/place/place-filter-fields'
import { usePlaceFilterNav } from '@/features/place/use-place-filter-nav'
import { messages } from '@/lib/messages'
import { INSET_BLEED_CLASS, INSET_CLASS } from '@/lib/ui/inset'
import { toPlaceFilterQuery } from '@/lib/url/place-filters'
import { cn } from '@/lib/utils/cn'
import type { PlaceFilters } from '@/types/place'

/** 열려 있는 시트. `null` 이면 닫힘 */
type OpenSheet = 'contentType' | 'region' | 'more'

/**
 * 장소 필터 칩 줄. 장소 찾기에서는 모든 폭의 필터가 이것 하나고, 일정 담기는 웹에서 옆칸
 * 레일을 쓰므로 `lg:hidden` 을 넘긴다.
 *
 * **켜고 끄는 칩(동반 가능 · 실내)은 바로 반영하고, 여러 개 중 고르는 칩(유형 · 지역 ·
 * 더보기)은 시트의 적용 버튼으로 확정한다.** 시트 안에서 한 칸 누를 때마다 결과가 뒤에서
 * 바뀌면 무엇을 고르는 중인지 알 수 없다. 취소하면 원래 값으로 돌아간다.
 */
export function PlaceFilterChips({
  filters,
  /** 미로그인이면 반려견 목록을 조회하지 않는다 — 크기 축 컨트롤이 빠진다 (#200) */
  authed,
  divider = false,
  className,
}: {
  filters: PlaceFilters
  authed: boolean
  /** 아래 구분선. 담는 곳의 머리가 이미 선을 그으면 끈 채로 둔다 */
  divider?: boolean
  /** 레이아웃 유틸리티만 — 폭에 따라 숨기는 `lg:hidden` 이 이것으로 온다 */
  className?: string
}) {
  const { apply, reset, defaults } = usePlaceFilterNav()
  const { pet } = useSelectedPet(authed)

  const rail = useScrollRail<HTMLDivElement>()

  const [open, setOpen] = useState<OpenSheet | null>(null)
  // 시트 초안. 열 때 현재 값을 복사하고 적용 전까지 URL 을 건드리지 않는다
  const [draft, setDraft] = useState<PlaceFilters>(filters)

  function openSheet(sheet: OpenSheet) {
    setDraft(filters)
    setOpen(sheet)
  }

  function applyDraft() {
    apply(draft)
    setOpen(null)
  }

  const allowedOnly = filters.petAllowanceType === 'ALLOWED'
  const regionLabel =
    filters.sigunguCode === null
      ? messages.place.filterRegionLabel
      : (SIGUNGU_LABEL[filters.sigunguCode] ?? messages.place.filterRegionLabel)
  const kind = placeKindOf(filters)
  const contentTypeLabel =
    kind === null ? messages.place.filterContentTypeLabel : PLACE_KIND_LABEL[kind]
  // "더보기" 안의 두 축 중 하나라도 걸려 있으면 칩이 켜져 있어야 한다 — 접힌 곳에 걸린
  // 필터는 결과만 줄이고 이유는 보이지 않는다
  // 실내는 밖에 칩이 따로 있다. 야외만은 더보기 안에서만 고를 수 있어 여기서 켜진 것을 알린다
  const moreActive = filters.indoor === false || filters.petSizeType !== null

  const dirty = toPlaceFilterQuery(filters, defaults) !== ''

  return (
    <>
      {/*
        좁은 화면은 가로로 스크롤하고 태블릿부터는 줄을 바꾼다. `ChipGroup` 자신이
        스크롤러다 — 바깥 div 를 스크롤러로 삼으면 오른쪽 여백이 무시돼 마지막 칩이
        화면 끝에 붙는다 (`scroll-rail.tsx` 머리주석).
      */}
      <div
        className={cn(
          'scroll-rail py-3',
          divider && 'border-border border-b',
          INSET_CLASS.card,
          className,
        )}
      >
        <ChipGroup
          ref={rail.ref}
          onScroll={rail.onScroll}
          label={messages.place.filterTitle}
          className={cn(
            // `py-1.5 -my-1.5`: 칩의 히트 띠가 `overflow-x-auto` 에 잘리지 않게 (#905 R3)
            '-my-1.5 flex scrollbar-none gap-2 overflow-x-auto py-1.5 md:flex-wrap md:overflow-visible',
            INSET_BLEED_CLASS.card,
            rail.fadeClassName,
          )}
        >
          {/* 스크롤러 안에서는 칩이 줄어들면 안 된다 — `shrink-0` 이 없으면 flex 가
              칩을 쥐어짜 글자가 잘리고, 넘치지 않으니 스크롤도 생기지 않는다 */}
          <Chip
            className="shrink-0"
            selected={allowedOnly}
            onSelect={() => apply({ ...filters, petAllowanceType: allowedOnly ? null : 'ALLOWED' })}
          >
            {messages.place.filterAllowedOnly}
          </Chip>

          <Chip
            className="shrink-0"
            selected={kind !== null}
            expanded={open === 'contentType'}
            onSelect={() => openSheet('contentType')}
          >
            {contentTypeLabel}
            <ChevronDownIcon size={16} />
          </Chip>

          <Chip
            className="shrink-0"
            selected={filters.sigunguCode !== null}
            expanded={open === 'region'}
            onSelect={() => openSheet('region')}
          >
            {regionLabel}
            <ChevronDownIcon size={16} />
          </Chip>

          <Chip
            className="shrink-0"
            selected={filters.indoor === true}
            onSelect={() => apply({ ...filters, indoor: filters.indoor === true ? null : true })}
          >
            {messages.place.rowIndoor}
          </Chip>

          <Chip
            className="shrink-0"
            selected={moreActive}
            expanded={open === 'more'}
            onSelect={() => openSheet('more')}
          >
            {messages.place.filterMore}
            <ChevronDownIcon size={16} />
          </Chip>

          {dirty && (
            <Chip className="shrink-0" selected={false} onSelect={reset}>
              {messages.place.resetFilters}
            </Chip>
          )}
        </ChipGroup>

        <ScrollRailArrows
          rail={rail}
          prevLabel={messages.place.filterTypePrev}
          nextLabel={messages.place.filterTypeNext}
        />
      </div>

      {/*
        **시트는 `.scroll-rail` 밖이다.** 그 클래스는 `position: relative` 만이 아니라
        `contain: layout` 을 함께 걸고(`app/globals.css`), **`contain: layout` 은
        `position: fixed` 자손의 containing block 이 된다** — 안에 두면 전면을 덮어야 할
        시트가 칩 한 줄 크기로 갇힌다.
      */}
      <BottomSheet
        open={open === 'contentType'}
        onClose={() => setOpen(null)}
        title={messages.place.filterContentTypeLabel}
        footer={<SheetFooter onCancel={() => setOpen(null)} onApply={applyDraft} />}
      >
        <ContentTypeTiles filters={draft} onChange={setDraft} />
      </BottomSheet>

      <BottomSheet
        open={open === 'region'}
        onClose={() => setOpen(null)}
        title={messages.place.filterRegionLabel}
        footer={<SheetFooter onCancel={() => setOpen(null)} onApply={applyDraft} />}
      >
        <RegionTiles filters={draft} onChange={setDraft} />
      </BottomSheet>

      <BottomSheet
        open={open === 'more'}
        onClose={() => setOpen(null)}
        title={messages.place.filterMore}
        footer={<SheetFooter onCancel={() => setOpen(null)} onApply={applyDraft} />}
      >
        {/* 목록 줄이 제 안에서 16 을 띄운다 — 8 을 더해 시트 제목(24)과 왼쪽을 맞춘다 */}
        <div className="px-2">
          <FilterListHeading>{messages.place.filterIndoorLabel}</FilterListHeading>
          <IndoorField filters={draft} onChange={setDraft} />

          {/* 제목은 `PetSizeField` 가 그린다 — 반려견이 없으면 절 전체가 사라져야 한다 */}
          <PetSizeField
            filters={draft}
            onChange={setDraft}
            pet={pet}
            heading={messages.place.filterPetSizeLabel}
          />
        </div>
      </BottomSheet>
    </>
  )
}

/**
 * 시트 하단 확정 줄.
 *
 * 가이드 §5-2 는 주요 버튼에 결과 수를 쓰라고 한다("27곳 보기"). **건수를 쓸 수 없다** —
 * `SliceResponse` 가 총 건수를 주지 않는다. 숫자 없이도 결과를 가리키는 문구로 대신한다
 * ("이 조건으로 보기"). "적용" 은 쓰지 않는다 — 무엇이 적용되는지 말하지 않는다.
 */
function SheetFooter({ onCancel, onApply }: { onCancel: () => void; onApply: () => void }) {
  return (
    <div className="flex gap-2">
      <Button variant="secondary" size="lg" className="flex-1" onClick={onCancel}>
        {messages.place.filterCancel}
      </Button>
      <Button variant="primary" size="lg" className="flex-1" onClick={onApply}>
        {messages.place.filterApply}
      </Button>
    </div>
  )
}
