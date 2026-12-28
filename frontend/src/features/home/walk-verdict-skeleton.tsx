import { Skeleton } from '@/components/skeleton'

/**
 * 오늘 산책 판정(`WalkVerdict`)의 대기 모양 — `HomeView` 의 `walkSafety.isPending` 과
 * 홈 `loading.tsx` 가 **같은 것을 쓴다.** 등급 줄 · 날짜 줄 · 설명 · 근거 두 줄이다.
 *
 * @param todayLabel 서버가 정한 날짜 문자열. `loading.tsx` 는 그 값을 모르므로 `null` 을
 *   넘겨 **자리만** 잡는다 — 지어낸 날짜를 세우지 않는다.
 */
export function WalkVerdictSkeleton({ todayLabel }: { todayLabel: string | null }) {
  return (
    <div aria-busy className="flex flex-col gap-3 px-6 md:px-0">
      <div>
        <Skeleton className="mb-1 h-5 w-52" />
        {todayLabel === null ? (
          <Skeleton className="h-4 w-44" />
        ) : (
          <p className="text-caption text-fg-muted font-medium tabular-nums">{todayLabel}</p>
        )}
      </div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-11 w-full" />
    </div>
  )
}
