import { Button } from '@/components/button'
import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { EmergencySkeleton } from '@/features/emergency/emergency-skeleton'
import { emergencyBasisLabel } from '@/features/emergency/emergency-summary-line'
import {
  applyFilters,
  countsAreComplete,
  reliefLabel,
  reliefs,
} from '@/features/emergency/facility-filters'
import {
  facilityOrder,
  laterFacilities,
  orderFacilities,
  pickFeatured,
} from '@/features/emergency/facility-order'
import { FacilityRow } from '@/features/emergency/facility-row'
import { FACILITY_LIST_CLASS, LaterFacilityGroups } from '@/features/emergency/later-facilities'
import { type EmergencyBasis, showsDistance } from '@/features/emergency/resolve-anchor'
import { formatDistance } from '@/lib/format/distance'
import type { JejuRegionCode } from '@/lib/geo/jeju-regions'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import { type Inset, INSET_CLASS } from '@/lib/ui/inset'
import { widen } from '@/lib/url/emergency-filters'
import { cn } from '@/lib/utils/cn'
import type { FacilityFilters, NearbyFacilityItem, NearbyFacilityResult } from '@/types/emergency'

export type EmergencySectionProps = {
  /** null 이면 아직 응답이 없다 (오류이거나 로딩) */
  result: NearbyFacilityResult | null
  loading: boolean
  errorStatus: number | null
  onRetry: () => void
  filters: FacilityFilters
  onFiltersChange: (next: FacilityFilters) => void
  basis: EmergencyBasis
  regionCode: JejuRegionCode | null
  onWidenRadius: () => void
  canWiden: boolean
  /** 좌우 여백은 담는 곳이 정한다. 다섯 상태가 모두 이 값을 쓴다 */
  inset?: Inset
  headingLevel?: 2 | 3
  /** `제주 4곳, 지금 진료 중 2곳` — 못 세우면 `null` */
  subtitle?: string | null
  now?: Date
}

/** 화면에 설 순서와 맨 앞 한 곳. 목록과 큰 칸이 같은 계산을 써야 한 곳이 두 번 서지 않는다 */
export function arrangeFacilities(
  facilities: readonly NearbyFacilityItem[],
  filters: FacilityFilters,
  basis: EmergencyBasis,
  now: Date,
): { featured: NearbyFacilityItem | null; rest: NearbyFacilityItem[] } {
  const ordered = orderFacilities(
    applyFilters(facilities, filters),
    facilityOrder(showsDistance(basis), filters.openNowOnly),
    now,
  )
  const featured = pickFeatured(ordered)
  return {
    featured,
    rest: ordered.filter((facility) => facility.facilityId !== featured?.facilityId),
  }
}

/** 목록 제목 — 무슨 순으로 섰는지를 말한다. 목록 보기와 지도 옆 목록이 같은 말을 쓴다 */
export function facilityListTitle(basis: EmergencyBasis, filters: FacilityFilters): string {
  const showDistance = showsDistance(basis)
  return (
    facilityOrder(showDistance, filters.openNowOnly) === 'late'
      ? messages.emergency.listTitleLate
      : showDistance
        ? messages.emergency.listTitleNear
        : messages.emergency.listTitleOther
  ).replace('{noun}', messages.emergency.listNoun[filters.type ?? 'ALL'])
}

/**
 * 맨 앞 한 곳을 뺀 나머지 목록과 그 상태들(로딩 · 오류 · 0건).
 *
 * 0건이면 무엇을 풀면 몇 곳이 나오는지 버튼으로 준다. 풀어도 나올 곳이 없을 때만
 * 반경 문제로 안내한다.
 */
export function EmergencySection({
  result,
  loading,
  errorStatus,
  onRetry,
  filters,
  onFiltersChange,
  basis,
  regionCode,
  onWidenRadius,
  canWiden,
  inset = 'card',
  headingLevel = 2,
  subtitle = null,
  now = new Date(),
}: EmergencySectionProps) {
  if (loading) return <EmergencySkeleton inset={inset} />

  if (errorStatus !== null || result === null) {
    return (
      <ErrorState
        title={messages.emergency.errorTitle}
        description={messages.common.temporaryErrorDescription}
        onRetry={onRetry}
        inset={inset}
        headingLevel={headingLevel}
      />
    )
  }

  const { featured, rest } = arrangeFacilities(result.facilities, filters, basis, now)
  const showDistance = showsDistance(basis)
  const order = facilityOrder(showDistance, filters.openNowOnly)
  const later = laterFacilities(result.facilities, filters, now)
  const Heading = `h${headingLevel}` as const

  return (
    <>
      {featured === null && rest.length === 0 ? (
        <EmptyResult
          all={result.facilities}
          filters={filters}
          radius={result.radius}
          truncated={!countsAreComplete(result)}
          onFiltersChange={onFiltersChange}
          onWidenRadius={onWidenRadius}
          canWiden={canWiden}
          inset={inset}
          headingLevel={headingLevel}
        />
      ) : (
        <>
          <div className={INSET_CLASS[inset]}>
            <Heading className="text-title-2 text-fg md:text-title-1 font-bold break-keep">
              {facilityListTitle(basis, filters)}
            </Heading>
            <p className="text-body-2 text-fg-muted flex flex-wrap gap-x-3 tabular-nums">
              {subtitle !== null && <span>{subtitle}</span>}
              <span>{emergencyBasisLabel(basis, regionCode)}</span>
              <span>
                {(order === 'late'
                  ? messages.emergency.sortNoteLate
                  : messages.emergency.sortNote
                ).replace('{radius}', formatDistance(result.radius))}
              </span>
            </p>
          </div>
          {rest.length === 0 ? (
            <div className={cn('flex flex-col items-start gap-3 py-5', INSET_CLASS[inset])}>
              <p className="text-body-1 text-fg-muted break-keep">
                {messages.emergency.listOnlyOne}
                {canWiden && ` ${messages.emergency.narrowedDescription}`}
              </p>
              {canWiden && <WidenButton radius={result.radius} onClick={onWidenRadius} />}
            </div>
          ) : (
            <ul className={FACILITY_LIST_CLASS}>
              {rest.map((facility) => (
                <FacilityRow
                  key={facility.facilityId}
                  facility={facility}
                  showDistance={showDistance}
                  inset={inset}
                  openImplied={filters.openNowOnly}
                  typeImplied={filters.type !== null}
                  now={now}
                />
              ))}
            </ul>
          )}
        </>
      )}
      {later !== null && (
        <LaterFacilityGroups
          later={later}
          type={filters.type}
          showDistance={showDistance}
          inset={inset}
          headingLevel={headingLevel}
          now={now}
        />
      )}
    </>
  )
}

/** 목록 화면의 맨 아랫줄 — 데이터가 말하지 못하는 것과 출처 */
export function EmergencySource({
  providerName,
  open24Note,
  className,
}: {
  providerName: string
  /** 24시간 개수의 한계. 개수를 보여 주는 화면은 이 말을 늘 같이 적는다 */
  open24Note: string
  className?: string
}) {
  return (
    <p className={cn('text-caption text-fg-muted break-keep', className)}>
      {`${open24Note}. ${fillTemplate(messages.emergency.source, { provider: providerName })}`}
    </p>
  )
}

export function WidenButton({ radius, onClick }: { radius: number; onClick: () => void }) {
  return (
    <Button variant="secondary" onClick={onClick}>
      {messages.emergency.widenRadius.replace('{radius}', formatDistance(widen(radius)))}
    </Button>
  )
}

/** 0건의 제목 — 무엇을 찾다 비었는지 되돌려 준다 */
export function narrowedTitle(filters: FacilityFilters, radius: number): string {
  if (filters.keyword !== null) {
    return fillTemplate(messages.emergency.searchNarrowedTitle, { keyword: filters.keyword })
  }
  if (filters.openNowOnly && !filters.open24Only) {
    return messages.emergency.narrowedTitleOpenNow
      .replace('{radius}', formatDistance(radius))
      .replace('{noun}', messages.emergency.listNoun[filters.type ?? 'ALL'])
  }
  return messages.emergency.narrowedTitle
}

export function EmptyResult({
  all,
  filters,
  radius,
  truncated,
  onFiltersChange,
  onWidenRadius,
  canWiden,
  inset,
  headingLevel,
}: {
  all: readonly NearbyFacilityItem[]
  filters: FacilityFilters
  radius: number
  /** 서버에 더 있는데 여기까지만 받았다 — 검색 0건이 "없다" 를 뜻하지 못한다 */
  truncated: boolean
  onFiltersChange: (next: FacilityFilters) => void
  onWidenRadius: () => void
  canWiden: boolean
  inset: Inset
  headingLevel: 2 | 3
}) {
  const options = reliefs(all, filters)

  if (options.length === 0) {
    return (
      <EmptyState
        title={messages.emergency.emptyTitle}
        description={messages.emergency.emptyDescription.replace(
          '{radius}',
          formatDistance(radius),
        )}
        action={canWiden ? <WidenButton radius={radius} onClick={onWidenRadius} /> : undefined}
        inset={inset}
        headingLevel={headingLevel}
      />
    )
  }

  const Heading = `h${headingLevel}` as const
  return (
    <div className={cn('flex flex-col items-start py-2', INSET_CLASS[inset])}>
      <Heading className="text-title-2 text-fg md:text-title-1 font-bold break-keep">
        {narrowedTitle(filters, radius)}
      </Heading>
      {canWiden && (
        <p className="text-body-1 text-fg-muted mt-1 break-keep">
          {messages.emergency.narrowedDescription}
        </p>
      )}
      {truncated && filters.keyword !== null && (
        <p className="text-body-2 text-fg-muted mt-1 break-keep">
          {messages.emergency.searchTruncatedNote}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {options.map((option) => (
          <Button
            key={option.kind}
            variant="secondary"
            onClick={() => onFiltersChange(option.next)}
          >
            {reliefLabel(option)}
          </Button>
        ))}
        {canWiden && <WidenButton radius={radius} onClick={onWidenRadius} />}
      </div>
    </div>
  )
}
