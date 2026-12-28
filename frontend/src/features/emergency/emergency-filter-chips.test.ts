import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { EmergencyFilterChips } from '@/features/emergency/emergency-filter-chips'
import { EmergencySource } from '@/features/emergency/emergency-section'
import {
  countsAreComplete,
  facilityCounts,
  open24Note,
} from '@/features/emergency/facility-filters'
import { MAX_SIZE } from '@/lib/api/emergency'
import { formatDistance } from '@/lib/format/distance'
import { messages } from '@/lib/messages'
import { RADIUS_OPTIONS } from '@/lib/url/emergency-filters'
import { facility, facilityResult } from '@/test/fixtures/emergency'
import { DEFAULT_FACILITY_FILTERS, type NearbyFacilityResult } from '@/types/emergency'

type Props = Parameters<typeof EmergencyFilterChips>[0]

/** 목록 갈래가 하는 것과 같은 산식 — 개수는 반경 전량, 다 받았을 때만 숫자를 붙인다 */
function render(result: NearbyFacilityResult | null, overrides: Partial<Props> = {}) {
  const props: Props = {
    filters: DEFAULT_FACILITY_FILTERS,
    onFiltersChange: () => undefined,
    radius: RADIUS_OPTIONS[0],
    onRadiusChange: () => undefined,
    regionCode: null,
    onRegionChange: () => undefined,
    basisLabel: '현재 위치',
    regionNoneLabel: messages.emergency.regionNoneCurrent,
    counts: facilityCounts(result?.facilities ?? [], null),
    showCounts: result !== null && countsAreComplete(result),
    ...overrides,
  }

  return renderToStaticMarkup(createElement(EmergencyFilterChips, props))
}

const ONE = facilityResult({ facilities: [facility()], totalCount: 1 })

describe('EmergencyFilterChips — 개수', () => {
  it('다 받았으면 개수를 붙인다', () => {
    expect(render(ONE)).toContain(`${messages.emergency.typeAll} 1`)
  })

  /*
    **#297.** 반경 안 총계보다 적게 받았으면 잘렸다 — `totalCount` 가 자르기 전 총계가
    되면서(BE #285 / PR #296) 이 판정이 상한 도달 우회를 대신한다.
  */
  it('총계보다 적게 받았으면 숫자를 빼고 라벨만 쓴다', () => {
    const markup = render(facilityResult({ facilities: [facility()], totalCount: 136 }))

    expect(markup).toContain(messages.emergency.typeAll)
    expect(markup).not.toContain(`${messages.emergency.typeAll} 1`)
  })

  /*
    상한 도달 우회(#281)를 걷은 결과 — 상한만큼 왔는데 총계도 그만큼이면 다 받은 것이라
    개수를 붙인다. 우회는 이 응답에서 숫자를 뺐다.
  */
  it('상한만큼 왔는데 총계도 그만큼이면 개수를 붙인다', () => {
    const markup = render(
      facilityResult({
        facilities: Array.from({ length: MAX_SIZE }, (_, index) =>
          facility({ facilityId: String(index) }),
        ),
        totalCount: MAX_SIZE,
      }),
    )

    expect(markup).toContain(`${messages.emergency.typeAll} ${MAX_SIZE}`)
  })

  /*
    **응답 전에도 칩은 실제로 선다** (#460) — 그래서 스켈레톤이 칩 자리를 흉내 내지 않는다.
    그때 개수는 0 인데 `showCounts` 가 false 라 숫자가 빠진다 — 0 을 사실처럼 적지 않는다.
  */
  it('응답 전에는 라벨만 그린다 — 0 을 사실처럼 적지 않는다', () => {
    const markup = render(null)

    expect(markup).toContain(messages.emergency.typeAll)
    expect(markup).not.toContain(`${messages.emergency.typeAll} 0`)
  })

  /*
    `24시간 1` 은 "제주에 한 곳뿐" 으로 읽힌다. 한계 문장은 칩 줄이 아니라 화면 아랫줄
    (`EmergencySource`)이 갖는다 — 칩을 켜지 않아도 늘 선다 (#654 E-3).
  */
  it('24시간 데이터 한계는 화면 아랫줄이 개수와 함께 적는다', () => {
    const note = renderToStaticMarkup(
      createElement(EmergencySource, { providerName: '출처', open24Note: open24Note(1, true) }),
    )

    expect(note).toContain(open24Note(1, true))
  })

  /** 잘린 목록에서는 칩이 숫자를 빼므로 이 줄도 숫자를 뺀다 — 한쪽만 말하면 서로를 부정한다 */
  it('개수를 쓸 수 없으면 한계도 숫자 없이 말한다', () => {
    expect(open24Note(1, false)).toBe(messages.emergency.open24NoteUnknown)
    expect(render(null)).not.toContain(`${messages.emergency.open24} 0`)
  })
})

/*
  **#205.** 유형 칩 라벨을 응답 목록에서 역추적하고 있었다 —
  `facilities.find((f) => f.facilityType.code === code)?.facilityType.name ?? code`.

  이 화면은 유형을 **서버로 보내지 않고 클라이언트에서 좁힌다** (칩마다 개수를 보여주려고,
  `lib/api/emergency.ts`). 그래서 **개수 0 인 칩도 반드시 그리는데**, 그 칩은 목록에 표본이
  없어 `?? code` 로 떨어졌다 — dev `/emergency` 에 `ANIMAL_HOSPITAL 0 · ANIMAL_PHARMACY 0`
  이 그대로 나갔다. 데이터가 차더라도 "반경 안에 병원만 있는" 흔한 경우에 재현된다.
*/
describe('EmergencyFilterChips — 유형 칩 라벨 (#205)', () => {
  const EMPTY = facilityResult({ facilities: [], totalCount: 0 })

  it('결과가 0건이어도 enum 코드를 노출하지 않는다', () => {
    expect(render(EMPTY)).not.toContain('ANIMAL_')
  })

  /* 개수까지 붙여서 본다. 라벨만 검사하면 칩이 코드로 떨어져도 통과한다 */
  it('결과가 0건이어도 두 유형을 한국어로 그린다', () => {
    const markup = render(EMPTY)

    expect(markup).toContain(`${messages.emergency.typeByCode.ANIMAL_HOSPITAL} 0`)
    expect(markup).toContain(`${messages.emergency.typeByCode.ANIMAL_PHARMACY} 0`)
  })

  /* 실제로 가장 자주 밟는 경로다 — 반경 안에 병원만 있는 경우 */
  it('병원만 있는 목록에서도 약국 칩이 한국어다', () => {
    const markup = render(ONE)

    expect(markup).not.toContain('ANIMAL_')
    expect(markup).toContain(`${messages.emergency.typeByCode.ANIMAL_PHARMACY} 0`)
  })
})

describe('EmergencyFilterChips — 배치', () => {
  /* 칩은 모든 폭에 선다 — 데스크톱에서 숨기는 클래스를 스스로 걸지 않는다 */
  it('스스로 lg:hidden 을 걸지 않고 className 을 그대로 받는다', () => {
    expect(render(ONE)).not.toContain('lg:hidden')
    const custom = render(ONE, { className: 'mt-2' })
    expect(custom.slice(0, custom.indexOf('>'))).toContain('mt-2')
  })
})

/*
 **#537 — 두 축이 생김새로 갈린다.** 유형(택일)은 탭 한 줄, 조건(다중)은 칩 한 줄이다.
 */
describe('EmergencyFilterChips — 축 분리 (#537)', () => {
  const typeGroup = (markup: string) => {
    const start = markup.indexOf('role="radiogroup"')
    expect(start).toBeGreaterThan(-1)
    return markup.slice(start, markup.indexOf('</div>', start))
  }

  it('택일 축은 radiogroup 한 덩어리다 — 토글이 아니다', () => {
    const markup = render(ONE)

    expect(markup).toContain(`role="radiogroup" aria-label="${messages.emergency.typeGroupLabel}"`)
    // 택일 칸은 radio 셋 — 병원 · 약국 · 전체
    expect(typeGroup(markup).match(/role="radio"/g)?.length).toBe(3)
    expect(typeGroup(markup)).not.toContain('aria-pressed')
    // 다중 축(진료중 · 24시간)과 둘을 함께 끄는 `전체` 만 aria-pressed 다
    expect(markup.match(/aria-pressed=/g)?.length).toBe(3)
  })

  it('고른 유형만 checked 이고 탭 정지가 하나다', () => {
    const group = typeGroup(render(ONE))

    expect(group.match(/aria-checked="true"/g)?.length).toBe(1)
    expect(group.match(/tabindex="0"/gi)?.length).toBe(1)
    expect(group.match(/tabindex="-1"/gi)?.length).toBe(2)
  })

  it('반경 축이 조건 줄에 칩으로 선다', () => {
    expect(render(ONE, { radius: RADIUS_OPTIONS[0] })).toContain(
      messages.emergency.radiusLabel.replace('{radius}', formatDistance(RADIUS_OPTIONS[0])),
    )
  })

  /* 시트를 여는 트리거라 aria-expanded 다 — aria-pressed 면 "이미 적용됨" 으로 들린다 */
  it('기본 반경이 아니면 칩이 채워진다', () => {
    const tagOf = (radius: (typeof RADIUS_OPTIONS)[number]) => {
      const markup = render(ONE, { radius })
      const at = markup.indexOf(
        messages.emergency.radiusLabel.replace('{radius}', formatDistance(radius)),
      )
      expect(at).toBeGreaterThan(-1)
      return markup.slice(markup.lastIndexOf('<button', at), at)
    }

    expect(tagOf(RADIUS_OPTIONS[0])).not.toContain('bg-fg ')
    expect(tagOf(RADIUS_OPTIONS[1])).toContain('bg-fg ')
    expect(tagOf(RADIUS_OPTIONS[1])).toContain('aria-expanded="false"')
  })

  /* 지역은 여기서 고른다 — 지금 어디 기준인지 칩이 말한다 */
  it('기준 칩이 지금 기준을 말하고 시트를 연다', () => {
    const markup = render(ONE, { basisLabel: '서귀포' })
    const at = markup.indexOf('서귀포')
    const tag = markup.slice(markup.lastIndexOf('<button', at), at)

    expect(tag).toContain('aria-expanded="false"')
    expect(tag).toContain('aria-haspopup="dialog"')
  })
})

describe('EmergencyFilterChips — 조건 줄의 순서 (#654 E-3)', () => {
  it('지금 진료중이 첫 조건 칩이고 반경이 마지막이다', () => {
    const markup = render(ONE)
    const row = markup.slice(markup.indexOf(`aria-label="${messages.emergency.narrowGroupLabel}"`))
    const positions = [messages.emergency.openNow, messages.emergency.open24, '반경'].map((label) =>
      row.indexOf(label),
    )

    expect(positions.some((index) => index < 0)).toBe(false)
    expect(positions).toEqual([...positions].sort((left, right) => left - right))
    expect(row.indexOf('<button')).toBeLessThan(positions[0]!)
    expect(row.indexOf('<button', row.indexOf('<button') + 1)).toBeGreaterThan(positions[0]!)
  })
})

describe('EmergencyFilterChips — 초기화', () => {
  it('기본 조건에서는 없고 조건을 바꾸면 선다', () => {
    expect(render(ONE)).not.toContain(messages.place.resetFilters)
    expect(render(ONE, { filters: { ...DEFAULT_FACILITY_FILTERS, openNowOnly: false } })).toContain(
      messages.place.resetFilters,
    )
  })
})

describe('EmergencyFilterChips — 누르는 자리', () => {
  it('조건 칩은 44, 유형 탭은 46 이다', () => {
    const tags = render(ONE).match(/<button[^>]*>/g) ?? []

    expect(tags.length).toBeGreaterThan(3)
    for (const tag of tags) expect(tag).toMatch(/\bh-11(\.5)?\b/)
  })
})
