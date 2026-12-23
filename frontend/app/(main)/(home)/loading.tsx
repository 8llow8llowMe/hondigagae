import { Skeleton } from '@/components/skeleton'
import { Canvas, Surface } from '@/components/surface'
import { RegionalWeatherSkeleton } from '@/features/home/regional-weather-section'
import { SuitabilityListSkeleton } from '@/features/home/suitability-list-skeleton'
import { WalkVerdictSkeleton } from '@/features/home/walk-verdict-skeleton'
import { WalkTimesSkeleton } from '@/features/insight/walk-times-section'

/**
 * 홈 최초 진입 로딩 (#907).
 *
 * **홈은 `(home)` 그룹 안이다.** `loading.tsx` 는 자기 세그먼트와 모든 하위 세그먼트를 Suspense 로
 * 감싸므로 `(main)/loading.tsx` 로 두면 `plans/[planId]` 처럼 `notFound()` 를 던지는 화면까지 덮어
 * soft 404 가 된다 (`architecture-guide.md` §7).
 *
 * **흉내 내는 것은 폴백이 풀린 직후의 홈이다.** 그 순간 첫 문장 · 판정 · 권역 · 추천은 전부
 * 클라이언트에서 아직 기다리는 중이라 완성된 홈의 모양을 그리지 않는다. 구획 넷은 실화면의 골격을
 * 그대로 가져와 풀리는 순간 높이가 갈리지 않는다.
 *
 * 특보 · 다가오는 일정 · 실내 · 반려견 등록은 조건부라 그리지 않는다. 층과 여백은 `HomeView` 와
 * 같은 클래스다 (`route-state-surface.test.ts` 가 쌍으로 잠근다).
 */
export default function HomeLoading() {
  return (
    <Canvas as="main" id="main-content">
      <h1 className="sr-only">혼디가개 홈</h1>

      {/* 첫 문장과 사진 — `HomeHero` 의 두 칸 */}
      <div
        aria-hidden
        className="content-container home-hero-grid md:gap-x-8 md:px-10 md:pt-6 lg:gap-x-12 lg:pt-8"
      >
        <div className="flex min-h-32 flex-col gap-2 px-6 pt-5 pb-6 md:px-0 md:pt-0">
          <Skeleton className="h-9 w-36 md:h-12 md:w-48" />
          <Skeleton className="h-9 w-44 md:h-12 md:w-60" />
          <Skeleton className="mt-6 hidden h-13 md:block" />
        </div>
        <Skeleton className="h-54 rounded-none md:h-auto md:min-h-90 md:rounded-t-xl lg:min-h-100" />
      </div>

      <div className="content-container flex flex-col gap-11 pt-6 pb-8 md:gap-14 md:px-10 md:pt-8 md:pb-14">
        <div aria-hidden className="-mb-3 px-6 md:hidden">
          <Skeleton className="h-13" />
        </div>

        <Surface title={<Skeleton className="h-7 w-48" />} aria-busy>
          <SuitabilityListSkeleton />
        </Surface>
      </div>

      <div className="bg-band">
        <div className="content-container flex flex-col gap-2 pt-2 md:gap-5 md:px-10 md:py-14">
          <WalkTimesSkeleton inset="panel" />
          <div className="home-panel-pair grid gap-2 md:gap-5 lg:grid-cols-2">
            <Surface
              title={<Skeleton className="h-7 w-40" />}
              className="py-8 md:rounded-lg md:p-6"
              aria-busy
            >
              <WalkVerdictSkeleton todayLabel={null} />
            </Surface>
            <RegionalWeatherSkeleton className="py-8 md:rounded-lg md:p-6" />
          </div>
        </div>
      </div>
    </Canvas>
  )
}
