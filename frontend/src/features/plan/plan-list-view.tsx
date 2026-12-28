'use client'

import { useMemo, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'

import { Button } from '@/components/button'
import { PlusIcon } from '@/components/icons'
import { usePetList } from '@/features/pet/use-pet-list'
import { PageHead } from '@/features/plan/page-shell'
import { PlanCreateSheet } from '@/features/plan/plan-create-sheet'
import { PlanFilterChips } from '@/features/plan/plan-filter-controls'
import { PlanListSection } from '@/features/plan/plan-list-section'
import { usePlanList } from '@/features/plan/use-plan-list'
import { toErrorStatus } from '@/lib/api/error'
import { hasMore, mergeSlices } from '@/lib/api/slice'
import { todayFromDay } from '@/lib/date/day'
import { messages } from '@/lib/messages'
import { countByPet, countByStatus, filterPlans, hasActiveFilters } from '@/lib/plan/list'
import { toPlanFilterQuery } from '@/lib/url/plan-filters'
import { DEFAULT_PLAN_FILTERS, type PlanFilters } from '@/types/plan'

/**
 * 일정 목록 — 조회·좁히기를 끝내고 presentational 컴포넌트에 결과만 넘긴다.
 *
 * **필터는 URL 이 소유한다** (architecture-guide.md §10). 서버가 `searchParams` 를
 * 파싱해 내려주고 여기서는 `router.replace` 로 쓴다 — `push` 를 쓰면 필터를 만질 때마다
 * 히스토리가 쌓여 뒤로가기가 필터 되감기가 된다.
 *
 * **필터가 바뀌어도 재조회하지 않는다.** `GET /plans` 에 좁히기 파라미터가 없어
 * query key 에 필터가 들어가지 않는다 (`queries.ts`).
 *
 * **`today` 는 서버가 정한 달력의 칸(`YYYY-MM-DD`)이다** (#1490). 시각으로 받으면 브라우저
 * 시간대가 날짜를 다시 정해 홈과 출발 당일 표기가 갈린다 — 여기서 로컬 정오로 세운다.
 */
export function PlanListView({ filters, today }: { filters: PlanFilters; today: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const todayDate = useMemo(() => todayFromDay(today), [today])

  const [creating, setCreating] = useState(false)

  const plansQuery = usePlanList()
  const petsQuery = usePetList(true)
  // `/plans` 는 proxy.ts `PROTECTED_PATHS` 라 미로그인이 여기 닿지 않는다 (#200)

  const pages = plansQuery.data?.pages
  const allPlans = useMemo(() => (pages === undefined ? [] : mergeSlices(pages)), [pages])
  const hasNext = pages === undefined ? false : hasMore(pages)

  const pets = petsQuery.data?.pets ?? []

  /**
   * **아직 다 받지 않았으면 개수를 말하지 않는다** (공통명세 S3).
   *
   * 조건이 둘이다. `hasNext` 는 "더 있는데 안 받았다" 이고, `pages === undefined` 는
   * "아직 한 장도 못 받았다" 다. **후자를 빼먹으면 조회 중과 실패에 `일정 0개` ·
   * `전체 0 · 초안 0` 이 뜬다** — 스켈레톤이 도는 옆에서 0 을 단정하는 화면이 된다
   * (375 실렌더에서 확인).
   *
   * 상태 개수는 반려견 필터를 적용한 뒤 값이고, 반려견 개수는 상태 필터를 적용한 뒤
   * 값이다 — 두 축이 서로를 기준으로 센다 (아트보드 04 주석).
   */
  const countable = pages !== undefined && !hasNext
  const statusCounts = countable
    ? countByStatus(filterPlans(allPlans, { ...DEFAULT_PLAN_FILTERS, petIds: filters.petIds }))
    : null
  const petCounts = countable
    ? countByPet(filterPlans(allPlans, { ...DEFAULT_PLAN_FILTERS, status: filters.status }))
    : null

  const visible = filterPlans(allPlans, filters)

  function apply(next: PlanFilters) {
    const query = toPlanFilterQuery(next)
    router.replace(query === '' ? pathname : `${pathname}?${query}`, { scroll: false })
  }

  const section = (
    <PlanListSection
      plans={visible}
      totalCount={countable ? allPlans.length : null}
      // 받기 전 · 실패는 `null` 이다 — 빈 배열로 넘기면 모든 행이 "동행 반려견 없음" 이 된다 (#1042)
      pets={petsQuery.data?.pets ?? null}
      today={todayDate}
      loading={plansQuery.isPending}
      errorStatus={toErrorStatus(plansQuery.error)}
      hasNext={hasNext}
      loadingMore={plansQuery.isFetchingNextPage}
      filtered={hasActiveFilters(filters)}
      hasPets={pets.length > 0}
      firstPetName={pets[0]?.name ?? null}
      onLoadMore={() => void plansQuery.fetchNextPage()}
      onRetry={() => void plansQuery.refetch()}
      onResetFilters={() => apply(DEFAULT_PLAN_FILTERS)}
    />
  )

  return (
    <>
      <PageHead
        className="pt-3"
        title={messages.plan.pageTitle}
        trailing={
          // 반려견이 없으면 만들 수 없다. 빈 화면이 등록으로 보낸다
          pets.length > 0 ? (
            <Button leading={<PlusIcon size={20} />} onClick={() => setCreating(true)}>
              {messages.plan.createActionShort}
            </Button>
          ) : undefined
        }
      />

      {!(countable && allPlans.length === 0) && (
        <PlanFilterChips
          filters={filters}
          onChange={apply}
          pets={pets}
          statusCounts={statusCounts}
          petCounts={petCounts}
        />
      )}

      <div className="mt-10">{section}</div>

      <PlanCreateSheet open={creating} onClose={() => setCreating(false)} />
    </>
  )
}
