import { MyPageRow } from '@/features/member/my-page-row'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'

/**
 * 저장한 장소로 가는 행. `totalCount` 가 `null` 이면 **조회 실패**다 — 진입점은 남기고
 * 개수 줄만 뺀다 (#127).
 */
export function MyFavoritesRow({ totalCount }: { totalCount: number | null }) {
  return (
    <MyPageRow
      href="/favorites"
      label={messages.favorite.entryLabel}
      detail={
        totalCount === null
          ? undefined
          : totalCount === 0
            ? messages.favorite.entryEmpty
            : fillTemplate(messages.member.favoritesCount, { count: totalCount })
      }
      heading
    />
  )
}
