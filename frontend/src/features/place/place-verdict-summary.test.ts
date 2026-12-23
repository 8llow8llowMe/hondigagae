import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import type { PlaceCongestionPanelProps } from '@/features/place/place-congestion-panel'
import type { PlaceDetailActions } from '@/features/place/place-detail-action-bar'
import {
  PlaceDetailSection,
  type PlaceDetailSectionProps,
} from '@/features/place/place-detail-section'
import type { PlaceSuitabilityPanelProps } from '@/features/place/place-suitability-panel'
import { VERDICT_ANCHOR } from '@/features/place/place-verdict-summary-lines'
import type { PlaceWalkSafetyPanelProps } from '@/features/place/place-walk-safety-panel'
import { CONGESTION_DEFAULT_DAYS } from '@/lib/insight/congestion'
import { messages } from '@/lib/messages'
import {
  congestion as congestionFixture,
  suitability as suitabilityFixture,
  walkSafety as walkSafetyFixture,
} from '@/test/fixtures/insight'
import { placeDetail } from '@/test/fixtures/place'
import { readSourceWithoutComments } from '@/test/source'

/**
 * 판정 요약 3줄 — 자리와 앵커 (#650 · 진단 D-1).
 *
 * **`PlaceDetailSection` 을 통째로 렌더한다.** 요약만 따로 렌더하면 앵커가 가리키는
 * **대상이 실재하는지**를 잴 수 없다 — 이 테스트의 핵심이 그것이다.
 *
 * 정본: `docs/features/place/장소상세-판정요약-세부명세.md` D7.
 */

const suitability: PlaceSuitabilityPanelProps = {
  data: suitabilityFixture,
  loading: false,
  failed: false,
  onRetry: () => undefined,
  petName: '몽실이',
  authed: true,
}

const walkSafety: PlaceWalkSafetyPanelProps = {
  data: walkSafetyFixture,
  loading: false,
  failed: false,
  onRetry: () => undefined,
  petName: '몽실이',
}

const congestion: PlaceCongestionPanelProps = {
  data: congestionFixture,
  loading: false,
  failed: false,
  onRetry: () => undefined,
  days: CONGESTION_DEFAULT_DAYS,
  onDaysChange: () => undefined,
}

const actions: PlaceDetailActions = {
  authed: true,
  saved: false,
  savePending: false,
  saveError: null,
  onToggleSave: () => undefined,
  added: false,
  onAddToPlan: () => undefined,
  onLogin: () => undefined,
  delisted: false,
}

function render(overrides: Partial<PlaceDetailSectionProps> = {}) {
  const props: PlaceDetailSectionProps = {
    place: placeDetail,
    loading: false,
    errorStatus: null,
    onRetry: () => undefined,
    suitability,
    walkSafety,
    congestion,
    petName: '몽실이',
    petSizeCode: 'SMALL',
    petSizeName: '소형견',
    actions,
    ...overrides,
  }

  return renderToStaticMarkup(createElement(PlaceDetailSection, props))
}

const markup = render()

describe('동반 · 산책 · 혼잡도 절의 앵커', () => {
  it('세 절의 id 가 문서에 하나씩 있다', () => {
    for (const id of Object.values(VERDICT_ANCHOR)) {
      expect(markup.split(`id="${id}"`)).toHaveLength(2)
    }
  })

  it('앵커 대상에 scroll-mt 가 있다', () => {
    const anchored = [...markup.matchAll(/<[^>]*id="([^"]+)"[^>]*>/g)].filter(([tag]) =>
      tag.includes('scroll-mt-20'),
    )
    const ids = anchored.map(([, id]) => id)

    for (const id of Object.values(VERDICT_ANCHOR)) {
      expect(ids).toContain(id)
    }
  })
})

/** 세 답을 요약 줄 대신 이름 바로 아래 문장으로 말한다 */
describe('한눈에 보는 답', () => {
  function head(source: string) {
    return source.slice(source.indexOf('<header'), source.indexOf('</header>'))
  }

  it('갈 수 있는지 · 적합 점수 · 지금 산책이 이름 아래 모인다', () => {
    const text = head(markup)

    expect(text.indexOf('갈 수 있어요')).toBeGreaterThan(text.indexOf(placeDetail.title))
    expect(text).toContain('여행 적합')
    expect(text).toContain(messages.place.leadNow)
  })

  it('사실 목록에 이름을 준다', () => {
    expect(head(markup)).toContain(`aria-label="${messages.place.factsLabel}"`)
  })

  it('판정이 모두 실패해도 갈 수 있는지와 사실은 남는다', () => {
    const broken = head(
      render({
        suitability: { ...suitability, data: null, failed: true },
        walkSafety: { ...walkSafety, data: null, failed: true },
        congestion: { ...congestion, data: null, failed: true },
      }),
    )

    expect(broken).toContain('갈 수 있어요')
    expect(broken).toContain(messages.place.factsLabel)
    expect(broken).not.toContain('여행 적합')
  })
})

describe('판정 요약 3줄 — 갤러리 높이', () => {
  /* 요약이 첫 화면 예산을 먹으므로 갤러리를 200 으로 줄였다 (진단 D-1) */
  it('모바일 갤러리 토큰이 200 이다', () => {
    const tokens = readSourceWithoutComments('src/styles/tokens.css')

    expect(tokens).toContain('--gallery-h-mobile: 200px')
  })
})
