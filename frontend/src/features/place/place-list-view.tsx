'use client'

import { PlaceBookmarkButton } from '@/features/place/place-bookmark-button'
import { PLACE_PRIORITY_ROW_COUNT, PlaceListSection } from '@/features/place/place-list-section'
import { PlaceSummaryCard } from '@/features/place/place-row'
import { usePlaceFilterNav } from '@/features/place/use-place-filter-nav'
import { usePlaceList } from '@/features/place/use-place-list'
import { ApiError, toErrorStatus } from '@/lib/api/error'
import { mergeSlices } from '@/lib/api/slice'
import type { PlaceFilters } from '@/types/place'

/** 조회 상태를 presentational 컴포넌트가 쓰는 props 로 변환한다 */
export function PlaceListView({ filters, authed }: { filters: PlaceFilters; authed: boolean }) {
  /*
    **초기화도 `usePlaceFilterNav` 를 거친다.** 여기서 `router.replace(pathname)` 를 직접
    조립하면 `?view=list` 가 떨어져 목록에서 초기화를 누른 사용자가 지도로 튄다 —
    필터 컨트롤이 같은 이유로 훅을 공유하는 것과 같은 규칙이다.
  */
  const { reset } = usePlaceFilterNav()
  const query = usePlaceList(filters)

  const places = query.data === undefined ? [] : mergeSlices(query.data.pages)
  const lastPage = query.data?.pages.at(-1)

  return (
    <PlaceListSection
      // 화면 제목이 `h1` 이고 구획 제목이 따로 없다. 상태 제목은 그 바로 아래 `h2` 다
      headingLevel={2}
      columns="cards"
      renderRow={(place, index) => (
        <PlaceSummaryCard
          headingLevel={2}
          key={place.placeId}
          place={place}
          priority={index < PLACE_PRIORITY_ROW_COUNT}
          action={<PlaceBookmarkButton place={place} authed={authed} />}
        />
      )}
      // 0건 문구가 무엇으로 찾았는지 되돌려 준다 (#431)
      keyword={filters.keyword}
      places={places}
      loading={query.isPending}
      errorStatus={toErrorStatus(query.error)}
      errorMessage={query.error instanceof ApiError ? query.error.rawMessage : undefined}
      hasNext={lastPage?.hasNext ?? false}
      loadingMore={query.isFetchingNextPage}
      onLoadMore={() => void query.fetchNextPage()}
      onRetry={() => void query.refetch()}
      onResetFilters={reset}
    />
  )
}
