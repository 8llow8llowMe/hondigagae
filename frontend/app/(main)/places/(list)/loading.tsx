import { Skeleton } from '@/components/skeleton'
import {
  PLACE_CARD_SKELETON_COUNT,
  PlaceCardList,
  PlaceCardSkeleton,
} from '@/features/place/place-card'
import { PlaceMapSkeleton } from '@/features/place/place-map-skeleton'
import { PlacePageFrame, PlacePageTitle } from '@/features/place/place-page-frame'
import { PlaceViewLoading } from '@/features/place/place-view-loading'
import { messages } from '@/lib/messages'
import { cn } from '@/lib/utils/cn'

/**
 * 장소 찾기 로딩. 서버 프리페치라 화면이 대기하는 동안 이것이 보인다.
 *
 * `loading.tsx` 는 `searchParams` 를 받지 못한다(Next 규약). 목록 · 지도 중 무엇을 그릴지는
 * `PlaceViewLoading` 이 브라우저 주소를 보고 고른다. 제목 · 검색 · 칩 · 카드의 자리와 높이를
 * 실제 화면과 맞춰 응답이 왔을 때 내용이 밀리지 않게 한다.
 */
export default function PlacesLoading() {
  return <PlaceViewLoading list={<PlaceListLoading />} map={<PlaceMapLoading />} />
}

function PlaceMapLoading() {
  return (
    <main id="main-content">
      <PlaceMapSkeleton />
    </main>
  )
}

function PlaceListLoading() {
  return (
    <PlacePageFrame>
      <PlacePageTitle
        title={messages.place.pageTitle}
        trailing={<Skeleton variant="text" className="h-11 w-22 rounded-md" />}
      />
      <div className="px-6 pt-3 pb-5 md:px-0">
        <Skeleton variant="text" className="h-12.5 rounded-md" />
        <div className="flex gap-2 overflow-hidden pt-3">
          {['w-36', 'w-20', 'w-20', 'w-16', 'w-24'].map((width, index) => (
            <Skeleton
              key={index}
              variant="text"
              className={cn('h-11 shrink-0 rounded-full', width)}
            />
          ))}
        </div>
        <Skeleton variant="text" className="mt-4 h-5 w-52" />
      </div>
      <PlaceCardList aria-busy>
        {Array.from({ length: PLACE_CARD_SKELETON_COUNT }, (_, index) => (
          <PlaceCardSkeleton key={index} />
        ))}
      </PlaceCardList>
    </PlacePageFrame>
  )
}
