import type { ReactNode } from 'react'

import { InfiniteScrollSentinel } from '@/components/infinite-scroll-sentinel'
import { Skeleton } from '@/components/skeleton'
import { messages } from '@/lib/messages'
import { cn } from '@/lib/utils/cn'

const SKELETON_COUNT = 6

/** 행 사이 선. 두 칸일 때 첫 줄의 둘째 행에는 긋지 않는다 */
export const ADD_ROW_CLASS = 'border-border min-w-0 border-t first:border-t-0 md:nth-2:border-t-0'

/** 담을 장소 목록. 태블릿부터 두 칸이라 첫 줄의 두 행에 윗선을 긋지 않는다 */
export function PlanAddPlaceRows({
  children,
  'aria-busy': busy,
}: {
  children: ReactNode
  'aria-busy'?: boolean
}) {
  return (
    <ul aria-busy={busy} className="grid grid-cols-1 px-6 md:grid-cols-2 md:gap-x-10 md:px-0">
      {children}
    </ul>
  )
}

export function PlanAddPlaceSkeleton({ count = SKELETON_COUNT }: { count?: number }) {
  return (
    <PlanAddPlaceRows aria-busy>
      {Array.from({ length: count }, (_, index) => (
        <li key={index} aria-hidden className={cn(ADD_ROW_CLASS, 'flex items-center gap-4 py-4')}>
          <Skeleton variant="thumbnail" className="size-16 shrink-0 rounded-sm" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-5 w-3/5" />
            <Skeleton className="h-4 w-4/5" />
          </div>
          <Skeleton className="h-11 w-16 shrink-0 rounded-md" />
        </li>
      ))}
    </PlanAddPlaceRows>
  )
}

/** 이어 받기와 끝 안내. 장소 목록과 같은 규칙이다 */
export function PlanAddPlaceMore({
  hasNext,
  loadingMore,
  onLoadMore,
}: {
  hasNext: boolean
  loadingMore: boolean
  onLoadMore: () => void
}) {
  if (!hasNext) {
    return <p className="text-body-2 text-fg-muted px-6 pt-8 md:px-0">{messages.common.listEnd}</p>
  }
  return (
    <>
      <InfiniteScrollSentinel onIntersect={onLoadMore} disabled={loadingMore} />
      {loadingMore && (
        <>
          <PlanAddPlaceSkeleton count={2} />
          <p role="status" className="sr-only">
            {messages.common.loading}
          </p>
        </>
      )}
    </>
  )
}
