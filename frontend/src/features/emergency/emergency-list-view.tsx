'use client'

import { ButtonLink } from '@/components/button'
import { MapIcon } from '@/components/icons'
import { EmergencyFilterChips } from '@/features/emergency/emergency-filter-chips'
import { EmergencySearchField } from '@/features/emergency/emergency-search-field'
import {
  arrangeFacilities,
  EmergencySection,
  EmergencySource,
} from '@/features/emergency/emergency-section'
import { FeatureSkeleton } from '@/features/emergency/emergency-skeleton'
import {
  emergencyBasisPlace,
  emergencyHeadSubtitle,
  emergencyTitle,
} from '@/features/emergency/emergency-summary-line'
import {
  countsAreComplete,
  facilityCounts,
  narrowByKeyword,
  open24Note,
} from '@/features/emergency/facility-filters'
import { FacilityFeature, FEATURE_BOX_CLASS } from '@/features/emergency/facility-row'
import { PositionFallbackHead } from '@/features/emergency/position-fallback-head'
import { useEmergencyBoard } from '@/features/emergency/use-emergency-board'
import { PageHead, PageShell } from '@/features/plan/page-shell'
import { toErrorStatus } from '@/lib/api/error'
import { messages } from '@/lib/messages'

/** 본문 덩어리. 큰 칸과 목록이 함께 들어 있다 — e2e 가 이 안의 시설을 센다 */
const LIST_ANCHOR_ID = 'emergency-list'

/**
 * 병원·약국 목록 보기.
 *
 * 1024 부터 두 칸이다: 왼쪽 320 에 지금 바로 전화할 한 곳과 위치·검색, 오른쪽에 나머지 목록.
 * 두 칸은 세로선으로 가르고 전화할 한 곳은 테두리 칸에 세운다 (#1547). 1024 미만에서는 같은
 * 순서로 한 줄로 선다.
 */
export function EmergencyListView({ mapHref }: { mapHref: string }) {
  const board = useEmergencyBoard()
  const result = board.query.data ?? null
  const errorStatus = toErrorStatus(board.query.error)
  const loading = board.position === null || board.query.isPending
  const searched = narrowByKeyword(result?.facilities ?? [], board.filters.keyword)
  const counts = facilityCounts(searched, board.filters.type)
  const showCounts = result !== null && countsAreComplete(result)
  const now = new Date()
  const featured =
    result === null || loading || errorStatus !== null
      ? null
      : arrangeFacilities(result.facilities, board.filters, board.basis, now).featured

  return (
    <PageShell>
      <PageHead
        back={{ href: '/', label: messages.emergency.backHome }}
        titleId="emergency-heading"
        title={emergencyTitle(board.filters)}
        trailing={
          <ButtonLink href={mapHref} variant="secondary" leading={<MapIcon size={20} />}>
            {messages.emergency.viewMap}
          </ButtonLink>
        }
      />

      <EmergencyFilterChips
        className="mt-2"
        filters={board.filters}
        onFiltersChange={board.setFilters}
        radius={board.radius}
        onRadiusChange={board.setRadius}
        regionCode={board.regionCode}
        onRegionChange={board.researchAtRegion}
        basisLabel={emergencyBasisPlace(board.basis, board.regionCode)}
        regionNoneLabel={
          board.inJeju ? messages.emergency.regionNoneCurrent : messages.emergency.regionNone
        }
        counts={counts}
        showCounts={showCounts}
      />

      <div
        id={LIST_ANCHOR_ID}
        className="mt-6 flex flex-col gap-6 lg:mt-8 lg:grid lg:grid-cols-[320px_1fr] lg:gap-10"
      >
        <div className="flex flex-col gap-6 px-6 md:px-0">
          {(loading || featured !== null) && (
            <div className={FEATURE_BOX_CLASS}>
              {loading || featured === null ? (
                <FeatureSkeleton />
              ) : (
                <FacilityFeature facility={featured} showDistance={board.showDistance} now={now} />
              )}
            </div>
          )}
          <PositionFallbackHead
            reason={board.fallback}
            regionCode={board.regionCode}
            onLocate={board.locate}
          />
          <EmergencySearchField filters={board.filters} onFiltersChange={board.setFilters} />
        </div>

        <div className="border-border min-w-0 max-lg:border-t max-lg:pt-6 lg:border-l lg:pl-10">
          <EmergencySection
            result={result}
            loading={loading}
            errorStatus={errorStatus}
            onRetry={() => void board.query.refetch()}
            filters={board.filters}
            onFiltersChange={board.setFilters}
            basis={board.basis}
            regionCode={board.regionCode}
            onWidenRadius={board.widenRadius}
            canWiden={board.canWiden}
            subtitle={emergencyHeadSubtitle(
              result,
              board.filters.keyword,
              board.regionCode,
              board.filters.type,
            )}
            now={now}
          />
        </div>
      </div>

      {result !== null && (
        <EmergencySource
          className="border-border mx-6 mt-8 border-t pt-4 md:mx-0"
          providerName={result.providerName}
          open24Note={open24Note(facilityCounts(searched, null).open24, showCounts)}
        />
      )}
    </PageShell>
  )
}
