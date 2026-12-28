import { ListIcon } from '@/components/icons'
import { Skeleton } from '@/components/skeleton'
import { PlacePageTitle } from '@/features/place/place-page-frame'
import { messages } from '@/lib/messages'
import { cn } from '@/lib/utils/cn'

const ROW_COUNT = 6

/** 지도 옆 목록의 자리. 사진 칸과 글 줄 수가 실제 행과 같다 */
export function PlaceMapRowsSkeleton({ layout = 'panel' }: { layout?: 'panel' | 'page' }) {
  const page = layout === 'page'
  return (
    <ul aria-hidden className="divide-border divide-y">
      {Array.from({ length: ROW_COUNT }, (_, index) => (
        <li
          key={index}
          className={cn('flex items-center', page ? 'gap-4 px-6 py-4 md:px-0' : 'gap-3 px-4 py-3')}
        >
          <Skeleton variant="thumbnail" className={cn('shrink-0', page ? 'size-21' : 'size-20')} />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-5 w-3/5" />
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-4 w-16" />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** 지도 화면을 여는 동안의 자리. 칸 나눔은 `PlaceMapBoard` 와 같다 */
export function PlaceMapSkeleton() {
  return (
    <div
      aria-busy
      className="map-page-height flex flex-col lg:grid lg:grid-cols-[480px_1fr] lg:items-start"
    >
      <div className="contents lg:block lg:pb-10">
        <div className="order-1 pt-4 pb-3 md:px-10 md:pt-5 md:pb-0 lg:pe-6">
          <PlacePageTitle
            title={messages.place.pageTitle}
            trailing={
              <span
                aria-hidden
                className="bg-band text-body-1 text-fg-subtle inline-flex h-11 items-center gap-2 rounded-md px-4 font-semibold"
              >
                <ListIcon size={18} />
                {messages.place.showList}
              </span>
            }
          />
          <div aria-hidden className="px-6 pt-3 md:px-0">
            <Skeleton className="h-12.5 rounded-md" />
            <div className="flex gap-2 overflow-hidden pt-3">
              {['w-36', 'w-20', 'w-20', 'w-16'].map((width, index) => (
                <Skeleton key={index} className={cn('h-11 shrink-0 rounded-full', width)} />
              ))}
            </div>
          </div>
        </div>
        <div className="order-3 hidden md:block md:px-10 md:pt-5 md:pb-12 lg:pe-6 lg:pt-3">
          <PlaceMapRowsSkeleton layout="page" />
        </div>
      </div>
      <div className="bg-band map-side-height lg:border-border relative order-2 min-h-0 min-w-0 flex-1 md:mt-5 md:h-115 md:flex-none lg:mt-0 lg:border-l">
        <span hidden className="map-canvas-height" />
      </div>
    </div>
  )
}
