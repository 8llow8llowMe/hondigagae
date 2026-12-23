'use client'

import { ButtonLink } from '@/components/button'
import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { FavoritePlaceRow } from '@/features/favorite/favorite-place-row'
import { SparkIcon } from '@/features/favorite/spark-icon'
import {
  PLACE_CARD_SKELETON_COUNT,
  PlaceCardList,
  PlaceCardSkeleton,
} from '@/features/place/place-card'
import { PlacePageNote, PlacePageTitle } from '@/features/place/place-page-frame'
import { MAX_FAVORITE_COUNT } from '@/lib/api/favorite'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import type { FavoritePlaceItem } from '@/types/favorite'

export type FavoriteListSectionProps = {
  places: FavoritePlaceItem[]
  totalCount: number
  loading: boolean
  errorStatus: number | null
  unsaved: ReadonlySet<string>
  pendingId: string | null
  errors: ReadonlyMap<string, string>
  onRetry: () => void
  onToggle: (item: FavoritePlaceItem, index: number) => void
}

/**
 * 저장한 장소 — 제목과 네 상태(로딩 · 오류 · 없음 · 목록).
 *
 * 개수는 목록을 실제로 받았을 때만 적는다. 조회에 실패했거나 비었을 때 "0곳" 이라고 적으면
 * 저장이 사라진 것으로 읽힌다.
 */
export function FavoriteListSection(props: FavoriteListSectionProps) {
  const { places, totalCount, loading, errorStatus } = props
  const empty = !loading && errorStatus === null && places.length === 0
  const countable = !loading && errorStatus === null && places.length > 0

  // 빈 화면은 안내가 화면의 제목 역할까지 한다. 위에 제목을 또 두면 같은 말이 두 번 선다
  if (empty) {
    return (
      <>
        <h1 className="sr-only">{messages.favorite.listTitle}</h1>
        <EmptyState
          inset="card"
          title={messages.favorite.emptyTitle}
          character="stand"
          description={messages.favorite.emptyDescription}
          action={
            <ButtonLink href="/places" size="lg">
              {messages.favorite.emptyAction}
            </ButtonLink>
          }
        />
      </>
    )
  }

  return (
    <>
      <PlacePageTitle
        title={messages.favorite.listTitle}
        {...(countable && { lead: <FavoriteCount totalCount={totalCount} /> })}
      />
      <div className="pt-4 md:pt-6">
        <FavoriteListBody {...props} />
      </div>
    </>
  )
}

function FavoriteCount({ totalCount }: { totalCount: number }) {
  const limitReached = totalCount >= MAX_FAVORITE_COUNT
  return (
    <p className="tabular-nums">
      {limitReached
        ? `${fillTemplate(messages.favorite.countLimitReached, { count: String(totalCount) })} ${messages.favorite.limitReachedDescription}`
        : fillTemplate(messages.favorite.countLine, {
            count: String(totalCount),
            max: String(MAX_FAVORITE_COUNT),
          })}
    </p>
  )
}

function FavoriteListBody({
  places,
  loading,
  errorStatus,
  unsaved,
  pendingId,
  errors,
  onRetry,
  onToggle,
}: FavoriteListSectionProps) {
  if (loading) {
    return (
      <PlaceCardList aria-busy>
        {Array.from({ length: PLACE_CARD_SKELETON_COUNT }, (_, index) => (
          <PlaceCardSkeleton key={index} />
        ))}
      </PlaceCardList>
    )
  }

  if (errorStatus !== null) {
    return (
      <ErrorState
        full
        inset="card"
        title={messages.favorite.loadFailedTitle}
        description={messages.favorite.loadFailedDescription}
        onRetry={onRetry}
      />
    )
  }

  return (
    <>
      <PlaceCardList aria-label={messages.favorite.sortFixed}>
        {places.map((item, index) => (
          <FavoritePlaceRow
            key={item.placeId}
            item={item}
            unsaved={unsaved.has(item.placeId)}
            pending={pendingId === item.placeId}
            disabled={pendingId !== null}
            error={errors.get(item.placeId) ?? null}
            index={index}
            onToggle={onToggle}
          />
        ))}
      </PlaceCardList>

      <div className="flex flex-col gap-4 px-6 pt-8 md:flex-row md:items-stretch md:gap-3 md:px-0">
        <div className="md:flex-1">
          <PlacePageNote>{messages.favorite.aiHint}</PlacePageNote>
        </div>
        <ButtonLink href="/ai-plans/new" variant="outline" size="lg" leading={<SparkIcon />}>
          {messages.favorite.aiHintAction}
        </ButtonLink>
      </div>
    </>
  )
}
