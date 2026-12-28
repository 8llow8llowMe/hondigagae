import { Skeleton } from '@/components/skeleton'
import {
  PLACE_CARD_SKELETON_COUNT,
  PlaceCardList,
  PlaceCardSkeleton,
} from '@/features/place/place-card'
import { PlacePageBack, PlacePageFrame, PlacePageTitle } from '@/features/place/place-page-frame'
import { messages } from '@/lib/messages'

/** 최초 진입 로딩. 화면 안의 재조회 로딩은 `FavoriteListSection` 이 맡고 골격은 같다 */
export default function FavoritesLoading() {
  return (
    <PlacePageFrame>
      <PlacePageBack href="/mypage" label={messages.favorite.backToMypage} />
      <PlacePageTitle
        title={messages.favorite.listTitle}
        lead={<Skeleton variant="text" className="h-6 w-64 max-w-full" />}
      />
      <div className="pt-4 md:pt-6">
        <PlaceCardList aria-busy>
          {Array.from({ length: PLACE_CARD_SKELETON_COUNT }, (_, index) => (
            <PlaceCardSkeleton key={index} />
          ))}
        </PlaceCardList>
      </div>
    </PlacePageFrame>
  )
}
