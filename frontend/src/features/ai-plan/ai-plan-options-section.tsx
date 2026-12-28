'use client'

import Link from 'next/link'

import { Checkbox } from '@/components/checkbox'
import { ChevronRightIcon, CloseIcon, PlusIcon } from '@/components/icons'
import { MAX_PINNED_PLACES } from '@/lib/ai-plan/pinned'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import type { PinnedPlace } from '@/types/ai-plan'

/**
 * 생성 옵션 확장 — 아트보드 `혼디가개 AI 일정 생성` 05 "입력 화면에 붙는 세 항목".
 *
 * 셋 중 **둘만** 있다. 다중 반려견은 조건 입력 화면이 체크박스 그룹으로 따로 갖고 있고,
 * 이 섹션은 그 축을 다루지 않는다 (명세 S8 · `다견선택-세부명세.md`).
 *
 * **"먼저" 와 "꼭" 을 갈라 쓴다.** `preferFavorites` 는 우선순위(조건이 맞을 때만),
 * `pinnedPlaceIds` 는 배치 보장이다. 아트보드가 두 문구를 섞지 말라고 못박았다 —
 * 지키지 못할 약속을 하면 결과를 못 믿게 된다.
 *
 * 표시 전용이라 node 환경에서 렌더 테스트가 된다 (`testing-guide.md` §1).
 */
export function AiPlanOptionsSection({
  preferFavorites,
  favoriteCount,
  pinnedPlaces,
  onPreferFavoritesChange,
  onRemovePinned,
  onOpenPicker,
}: {
  preferFavorites: boolean
  /**
   * 저장한 장소 개수. **`null` 은 "아직 모른다"**(조회 중·실패)이고 `0` 과 다르다 —
   * 0 이면 토글을 비활성하지만, 모를 때 비활성하면 조회가 느린 사용자에게는 저장한 곳이
   * 있어도 못 켜는 화면이 된다.
   */
  favoriteCount: number | null
  pinnedPlaces: PinnedPlace[]
  onPreferFavoritesChange: (next: boolean) => void
  onRemovePinned: (placeId: string) => void
  onOpenPicker: () => void
}) {
  const noFavorites = favoriteCount === 0

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2" role="group" aria-labelledby="pinned-places-label">
        <div className="flex items-center justify-between gap-2">
          <p id="pinned-places-label" className="text-body-2 text-fg font-semibold">
            {messages.aiPlan.pinnedLabel}
          </p>
          <p className="text-caption text-fg-muted tabular-nums">
            {messages.aiPlan.pinnedCount
              .replace('{count}', String(pinnedPlaces.length))
              .replace('{max}', String(MAX_PINNED_PLACES))}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {pinnedPlaces.length > 0 && (
            <ul className="contents">
              {pinnedPlaces.map((place) => (
                <li
                  key={place.placeId}
                  className="border-border text-body-2 text-fg flex h-11 min-w-0 items-center rounded-full border pl-4 font-semibold"
                >
                  <span className="max-w-40 truncate">{place.title}</span>
                  <button
                    type="button"
                    onClick={() => onRemovePinned(place.placeId)}
                    aria-label={fillTemplate(messages.aiPlan.pinnedRemoveLabel, {
                      title: place.title,
                    })}
                    className="focus-visible:ring-brand-500 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
                  >
                    <CloseIcon size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={onOpenPicker}
            className="border-border text-body-2 text-fg hover:bg-band focus-visible:ring-brand-500 inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full border px-4 font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            <PlusIcon size={16} aria-hidden />
            {messages.aiPlan.pinnedAdd}
          </button>
        </div>
        <p className="text-caption text-fg-muted">{messages.aiPlan.pinnedHint}</p>
      </div>

      <div className="flex flex-col">
        <Checkbox
          id="preferFavorites"
          label={messages.aiPlan.preferFavoritesLabel}
          description={
            favoriteCount === null || noFavorites
              ? undefined
              : messages.aiPlan.preferFavoritesHint.replace('{count}', String(favoriteCount))
          }
          checked={preferFavorites && !noFavorites}
          disabled={noFavorites}
          onCheckedChange={onPreferFavoritesChange}
        />
        {noFavorites && (
          <p className="text-caption text-fg-muted pl-8">{messages.aiPlan.preferFavoritesEmpty}</p>
        )}
        <Link
          href={noFavorites ? '/places' : '/favorites'}
          className="text-body-2 text-fg focus-visible:ring-brand-500 ml-8 inline-flex min-h-11 items-center gap-1 self-start rounded-md font-semibold focus-visible:ring-2 focus-visible:outline-none"
        >
          {noFavorites
            ? messages.aiPlan.preferFavoritesEmptyAction
            : messages.aiPlan.preferFavoritesLink}
          <ChevronRightIcon size={16} aria-hidden />
        </Link>
      </div>
    </div>
  )
}
