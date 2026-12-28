import { Skeleton } from '@/components/skeleton'

/**
 * 상세를 받는 동안의 자리. 사진 · 띠 · 첫 줄의 높이를 실제 화면과 같게 잡아, 내용이 들어올 때
 * 아래가 밀리지 않게 한다.
 */
export function PlaceDetailSkeleton() {
  return (
    // 완료 화면처럼 모바일에서 전역 헤더 없이 선다 (`data-back-bar`)
    <div aria-hidden data-back-bar="" className="content-container pb-11 md:pb-16 lg:px-10 lg:pt-5">
      <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-x-16">
        <div className="min-w-0">
          <div className="bg-band h-85 md:h-125 lg:h-110 lg:rounded-t-lg" />
          <div className="bg-border h-1.5 md:h-2" />
          <div className="px-6 pt-3 md:px-10 lg:px-0">
            <Skeleton variant="text" className="h-5 w-40" />
          </div>
        </div>

        <div className="min-w-0 px-6 pt-6 md:px-10 lg:px-0 lg:pt-0">
          <Skeleton variant="text" className="h-8 w-32" />
          <Skeleton variant="text" className="mt-2 h-7 w-56" />
          <Skeleton variant="text" className="mt-3 h-5 w-4/5" />
          <div className="flex flex-col gap-5 pt-5">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="flex gap-4">
                <Skeleton className="size-5 shrink-0 rounded-sm" />
                <div className="flex min-w-0 flex-1 flex-col gap-2 pb-1">
                  <Skeleton variant="text" className="h-5 w-3/5" />
                  <Skeleton variant="text" className="h-4 w-2/5" />
                </div>
              </div>
            ))}
          </div>
          <div className="flex gap-2 pt-6">
            <Skeleton className="h-11 w-20 rounded-md" />
            <Skeleton className="h-11 w-24 rounded-md" />
            <Skeleton className="h-11 w-20 rounded-md" />
          </div>
          <div className="hidden gap-2 pt-4 md:flex">
            <ActionSkeleton />
          </div>
        </div>

        <div className="min-w-0 px-6 pt-11 md:px-10 md:pt-14 lg:px-0">
          <TextBlock />
          <div className="grid grid-cols-2 gap-2 pt-4">
            <Skeleton className="h-45 rounded-sm" />
            <Skeleton className="h-45 rounded-sm" />
          </div>
          <div className="pt-11 md:pt-14">
            <TextBlock />
          </div>
        </div>

        <div className="min-w-0 px-6 pt-11 md:px-10 md:pt-14 lg:px-0">
          <TextBlock />
          <div className="pt-11 md:pt-14">
            <TextBlock />
          </div>
        </div>
      </div>
      <div className="border-border bg-bg pb-safe sticky bottom-0 z-30 mt-8 border-t md:hidden">
        <div className="flex gap-2 px-6 py-3">
          <ActionSkeleton />
        </div>
      </div>
    </div>
  )
}

function TextBlock() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton variant="text" className="h-6 w-28" />
      <Skeleton variant="text" className="h-5 w-full" />
      <Skeleton variant="text" className="h-5 w-3/5" />
    </div>
  )
}

function ActionSkeleton() {
  return (
    <>
      <Skeleton className="size-13 shrink-0 rounded-md" />
      <Skeleton className="h-13 flex-1 rounded-md" />
    </>
  )
}
