import { Button, ButtonLink } from '@/components/button'
import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { Surface } from '@/components/surface'
import { PlanListSkeleton } from '@/features/plan/plan-list-skeleton'
import { PlanRow } from '@/features/plan/plan-row'
import { messages } from '@/lib/messages'
import { petCreateHref } from '@/lib/pet/return-to'
import { planCompanionsOf } from '@/lib/plan/companion-pets'
import { duplicatedPlanTitles, groupPlans } from '@/lib/plan/list'
import { fillTemplate } from '@/lib/text/template'
import { INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'
import type { Pet } from '@/types/pet'
import type { PlanSummaryItem } from '@/types/plan'

/** 목록 자리의 로딩, 오류, 빈 상태, 목록. 한 번에 하나만 선다 */
export type PlanListSectionProps = {
  /** 이미 좁혀진 목록 */
  plans: PlanSummaryItem[]
  /** 좁히기 전 전체 개수. `hasNext` 면 셀 수 없어 null 이다 */
  totalCount: number | null
  /**
   * 내 반려견 전체. 행마다 `petIds` 로 동행을 찾는다 — 이름과 사진을 함께 쓴다.
   *
   * **`null` 은 "모른다"** (조회 중 · 실패)이고 빈 배열은 "하나도 없다" 다 (#1042). 둘을
   * 가르지 않으면 반려견 조회가 실패한 순간 모든 행이 "동행 반려견 없음" 을 말한다.
   */
  pets: readonly Pet[] | null
  today: Date
  loading: boolean
  errorStatus: number | null
  hasNext: boolean
  loadingMore: boolean
  filtered: boolean
  /** 반려견이 하나도 없으면 만들기 대신 등록을 권한다 */
  hasPets: boolean
  firstPetName: string | null
  onLoadMore: () => void
  onRetry: () => void
  onResetFilters: () => void
}

export function PlanListSection({
  plans,
  totalCount,
  pets,
  today,
  loading,
  errorStatus,
  hasNext,
  loadingMore,
  filtered,
  hasPets,
  firstPetName,
  onLoadMore,
  onRetry,
  onResetFilters,
}: PlanListSectionProps) {
  if (loading) return <PlanListSkeleton />

  /*
    **네 상태 전부 `headingLevel={2}` 이다** (#456①). 카드는 이 파일이 아니라 호출부
    (`plan-list-view.tsx` 의 `<Surface titleId="plan-list-heading">`)가 그리는데,
    **호출부가 하나뿐이고 그 카드가 제목을 갖는다.** prop 으로 뚫지 않은 이유가 그것이다 —
    값이 갈리는 화면이 아직 없다 (#422 의 "미리 만들지 않는다").
    갈리는 날 `PlaceListSection` · `EmergencySection` 처럼 `담는 곳이 정한다` 로 바꾼다.
    이 짝은 `state-heading-level.test.ts` 가 정상 화면 쪽과 함께 잠근다.
  */
  if (errorStatus !== null) {
    return (
      <ErrorState
        full
        headingLevel={2}
        inset="card"
        title={messages.plan.errorTitle}
        description={messages.plan.errorDescription}
        onRetry={onRetry}
      />
    )
  }

  if (plans.length === 0) {
    return filtered ? (
      <FilteredEmpty totalCount={totalCount} onResetFilters={onResetFilters} />
    ) : (
      <NoPlans hasPets={hasPets} firstPetName={firstPetName} />
    )
  }

  const { ongoing, upcoming, past } = groupPlans(plans, today)
  // 묶음을 건너서 센다 — 같은 제목이 `여행 중` 과 `지난 일정` 에 하나씩 있어도 헷갈린다 (#1433)
  const duplicatedTitles = duplicatedPlanTitles(plans)

  const group = (title: string, items: PlanSummaryItem[], wide: boolean) => (
    <PlanGroup
      title={title}
      plans={items}
      pets={pets}
      today={today}
      duplicatedTitles={duplicatedTitles}
      wide={wide}
    />
  )
  const ahead = ongoing.length > 0 || upcoming.length > 0
  // 한쪽 묶음만 있으면 그 묶음이 두 단을 다 쓴다 — 768 이상에서 반쪽이 비지 않게
  const split = ahead && past.length > 0

  return (
    <div>
      <div
        className={cn(
          'flex flex-col gap-11',
          split && 'md:grid md:grid-cols-2 md:items-start md:gap-10 lg:gap-16',
        )}
      >
        {ahead && (
          <div className="flex min-w-0 flex-col gap-11">
            {ongoing.length > 0 && group(messages.plan.sectionOngoing, ongoing, !split)}
            {upcoming.length > 0 && group(messages.plan.sectionUpcoming, upcoming, !split)}
          </div>
        )}
        {past.length > 0 && group(messages.plan.sectionPast, past, !split)}
      </div>

      {hasNext && (
        <div className={cn('pt-6', INSET_CLASS.card)}>
          <Button variant="secondary" className="w-full" loading={loadingMore} onClick={onLoadMore}>
            {messages.plan.loadMore}
          </Button>
        </div>
      )}
    </div>
  )
}

/** 여행 중 · 다가오는 일정 · 지난 일정 가운데 하나 */
function PlanGroup({
  title,
  plans,
  pets,
  today,
  duplicatedTitles,
  wide,
}: {
  title: string
  plans: PlanSummaryItem[]
  pets: readonly Pet[] | null
  today: Date
  duplicatedTitles: ReadonlySet<string>
  /** 옆 묶음이 없어 목록이 두 단을 다 쓴다 */
  wide: boolean
}) {
  return (
    <Surface title={title} className="min-w-0">
      <ul
        className={cn(
          '*:border-border',
          wide
            ? 'max-md:*:nth-[n+2]:border-t md:grid md:grid-cols-2 md:gap-x-10 md:*:nth-[n+3]:border-t lg:gap-x-16'
            : '*:nth-[n+2]:border-t',
        )}
      >
        {plans.map((plan) => (
          <PlanRow
            key={plan.planId}
            plan={plan}
            companions={planCompanionsOf(plan.petIds, pets, plan.status.code)}
            today={today}
            periodEmphasized={duplicatedTitles.has(plan.title.trim())}
          />
        ))}
      </ul>
    </Surface>
  )
}

/**
 * 필터 결과 없음 — 아트보드 05.
 *
 * **"지우면 몇 개가 있는지" 를 문장에 넣는다.** 그 숫자도 전량을 받았을 때만 말한다
 * (공통명세 S3).
 */
function FilteredEmpty({
  totalCount,
  onResetFilters,
}: {
  totalCount: number | null
  onResetFilters: () => void
}) {
  return (
    <EmptyState
      headingLevel={2}
      inset="card"
      title={messages.plan.filteredEmptyTitle}
      description={
        totalCount === null
          ? messages.plan.filteredEmptyDescriptionUnknown
          : messages.plan.filteredEmptyDescription.replace('{total}', String(totalCount))
      }
      action={
        <Button variant="secondary" onClick={onResetFilters}>
          {messages.plan.filterReset}
        </Button>
      }
    />
  )
}

/**
 * 일정 없음 — 아트보드 06 ①. **AI 진입점을 넣지 않는다** (공통명세 S2).
 *
 * 반려견이 0마리면 만들기가 아니라 등록으로 보낸다 — `POST /plans` 에 `petId` 가
 * 필수라 반려견 없이는 폼을 채울 수 없다.
 */
function NoPlans({ hasPets, firstPetName }: { hasPets: boolean; firstPetName: string | null }) {
  if (!hasPets) {
    return (
      <EmptyState
        headingLevel={2}
        inset="card"
        title={messages.plan.noPetTitle}
        character="sitFront"
        description={messages.plan.noPetDescription}
        // 등록을 마치면 일정 목록으로 돌아온다 (#1153)
        action={<ButtonLink href={petCreateHref('/plans')}>{messages.plan.noPetAction}</ButtonLink>}
      />
    )
  }

  return (
    <EmptyState
      headingLevel={2}
      inset="card"
      title={messages.plan.emptyTitle}
      character="leash"
      description={
        firstPetName === null
          ? messages.plan.emptyDescription
          : fillTemplate(messages.plan.emptyDescriptionWithPet, { pet: firstPetName })
      }
      action={<ButtonLink href="/plans/new">{messages.plan.createAction}</ButtonLink>}
    />
  )
}
