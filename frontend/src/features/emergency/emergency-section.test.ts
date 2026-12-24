import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import {
  arrangeFacilities,
  EmergencySection,
  type EmergencySectionProps,
  EmergencySource,
  narrowedTitle,
} from '@/features/emergency/emergency-section'
import { formatDistance } from '@/lib/format/distance'
import { messages } from '@/lib/messages'
import { widen } from '@/lib/url/emergency-filters'
import { facility } from '@/test/fixtures/emergency'
import { DEFAULT_FACILITY_FILTERS, type FacilityFilters } from '@/types/emergency'

/**
 * **아무 축도 걸지 않은 상태** — `DEFAULT_FACILITY_FILTERS` 가 아니다 (#654 E-3).
 *
 * 기본값은 `type: 'ANIMAL_HOSPITAL'` · `openNowOnly: true` 라 `openNow !== true` 인 곳이 목록에서 빠진다.
 * 이 파일이 재는 것은 **행이 무엇을 그리는가**(상태 배지 3상태 · 운영시간 · 전화)이고,
 * 그 단언에 기본 필터를 걸면 재려는 행이 아예 렌더되지 않는다. 거르기 자체는
 * `facility-filters.test.ts` 가 잰다. 기본값이 거른다는 사실만 아래에서 따로 잰다.
 */
const SHOW_ALL: FacilityFilters = {
  ...DEFAULT_FACILITY_FILTERS,
  type: null,
  openNowOnly: false,
}

/**
 * 문 연 첫 곳은 큰 칸(`FacilityFeature`)이 가져가 이 섹션에 서지 않는다. 행을 재려면
 * 그 자리를 채울 곳을 맨 앞에 하나 둔다.
 */
const LEAD = facility({ facilityId: 'lead', name: '맨앞병원' })

const widenLabel = (radius: number) =>
  messages.emergency.widenRadius.replace('{radius}', formatDistance(widen(radius)))

function listOf(...facilities: ReturnType<typeof facility>[]) {
  return {
    facilities: [LEAD, ...facilities],
    totalCount: facilities.length + 1,
    radius: 10_000,
    open24Only: false,
    providerName: '출처',
  }
}

function render(overrides: Partial<EmergencySectionProps> = {}) {
  const props: EmergencySectionProps = {
    result: {
      facilities: [LEAD, facility()],
      totalCount: 2,
      radius: 10_000,
      open24Only: false,
      providerName: '한국문화정보원 반려동물 동반 가능 문화시설 위치 데이터',
    },
    loading: false,
    errorStatus: null,
    onRetry: () => undefined,
    filters: SHOW_ALL,
    onFiltersChange: () => undefined,
    basis: 'current',
    regionCode: null,
    onWidenRadius: () => undefined,
    canWiden: true,
    ...overrides,
  }

  return renderToStaticMarkup(createElement(EmergencySection, props))
}

describe('EmergencySection — 상태 배타성', () => {
  it('로딩 중에는 skeleton 만 보이고 목록이 함께 나오지 않는다', () => {
    const markup = render({ loading: true })

    expect(markup).toContain('animate-pulse')
    expect(markup).not.toContain('제주24시동물병원')
  })

  /*
    **칩 자리를 더 흉내 내지 않는다** (#460). 칩이 카드 밖 `EmergencyFilterChips` 로 나가
    응답과 무관하게 실제로 서 있으므로, 스켈레톤이 칩 폭을 잡아 두면 실제 칩 아래 가짜 칩이
    한 줄 더 생긴다. 남는 것은 카드 안 내용 — 기준 줄과 행 셋이다.
  */
  it('로딩 스켈레톤은 칩 자리를 그리지 않는다 — 칩은 카드 밖에 실제로 서 있다', () => {
    const markup = render({ loading: true })

    expect(markup).not.toContain('w-20')
    expect(markup).not.toContain('w-28')
    // 행 여섯 × 원 버튼 둘(길찾기·전화) 자리만 둥글다 — 칩이 섞이면 수가 는다 (#603)
    expect(markup.match(/rounded-full/g)?.length ?? 0).toBe(12)
  })

  it('오류에서는 재시도를 준다', () => {
    const markup = render({ errorStatus: 500, result: null })

    expect(markup).toContain(messages.emergency.errorTitle)
    expect(markup).toContain(messages.common.retry)
  })
})

describe('EmergencySection — openNow 3상태 (아트보드 주석)', () => {
  it('true 면 진료중', () => {
    expect(render()).toContain(messages.emergency.statusOpen)
  })

  it('false 면 영업 시간 아님', () => {
    const markup = render({ result: listOf(facility({ openNow: false })) })

    expect(markup).toContain(messages.emergency.statusClosed)
  })

  it('null 은 "닫힘" 이 아니라 색 없는 "확인 필요" 다', () => {
    const markup = render({
      result: listOf(facility({ open24: false, openNow: null, operatingHoursKnown: false })),
    })

    expect(markup).toContain(messages.emergency.statusUnknown)
    expect(markup).not.toContain(messages.emergency.statusClosed)
    expect(markup).not.toContain(messages.emergency.statusOpen)
    expect(markup).not.toMatch(/status-(open|closed)-/)
  })

  /*
    **#598 이 "색이 아니라 무게로 가른다" 를 뒤집었다.** 상태 배지가 1행 오른쪽 끝으로
    올라가 `24시간` 과 나란히 서고 나면 회색 배지 둘이 모양으로 구별되지 않는다 —
    근거는 `facility-row.tsx` 의 `OpenStatus` 머리주석이다.

    **금지가 사라진 것은 아니다.** 아트보드가 막은 것은 *등급 척도를 흉내내는 것*이고
    (초록·주황·빨강 세 단계), 여기 초록/빨강은 열림/닫힘 **두 값**이다. 그래서 중간 등급
    (`metric-mid` · `metric-low`)은 여전히 이 화면에 없어야 한다 — 그것이 나타나면 배지가
    다시 척도로 읽히고 있다는 뜻이다.
  */
  it('등급 색을 쓰지 않는다 — 상태는 척도가 아니라 두 값이다', () => {
    expect(render()).not.toMatch(/metric-(high|mid|low|critical)/)
  })

  it('진료중은 초록, 영업 시간 아님은 빨강이다 (#598)', () => {
    expect(render()).toContain('text-status-open-700')

    const closed = render({ result: listOf(facility({ openNow: false })) })

    expect(closed).toContain('text-status-closed-700')
  })
})

describe('EmergencySection — 운영시간·전화', () => {
  /*
    **읽지 못한 원문은 그대로 흘린다** (#654 E-4의 가드 폴백). 여기 `openNow: null` 은
    서버가 판정하지 못한 곳이라 FE 도 요약하지 않는다 — 원문이 통째로 선다.
    읽은 갈래(오늘 한 줄)는 `facility-row.test.ts` 가 잰다.
  */
  it('요약을 세우지 못하면 진료시간 원문을 그대로 렌더한다', () => {
    const markup = render({
      result: listOf(facility({ open24: false, openNow: null })),
    })

    expect(markup).toContain('월~금 09:00~19:00, 토 09:00~13:00')
  })

  it('operatingHoursKnown 이 false 면 등록돼 있지 않다고 말한다', () => {
    const markup = render({
      result: listOf(facility({ operatingHoursKnown: false, operatingHours: null, openNow: null })),
    })

    expect(markup).toContain(messages.emergency.hoursUnknown)
  })

  it('tel 이 없어도 버튼 자리를 비우지 않고 이유를 준다', () => {
    const markup = render({ result: listOf(facility({ tel: null })) })

    expect(markup).toContain(messages.emergency.telMissing)
    expect(markup).not.toContain('href="tel:')
    // 자리는 남는다 — 사라지면 "화면이 깨졌다" 로 읽힌다
    expect(markup).toMatch(/<span aria-hidden="true" class="[^"]*size-11\.5[^"]*rounded-full/)
  })
})

/*
  **위치 안내 자체는 이제 이 섹션의 몫이 아니다** (#639) — 카드 머리의
  `PositionFallbackHead` 가 맡고 그 렌더 분기는 `position-fallback-head.test.ts` 가 잰다.
  여기 남은 것은 **기준을 말하는가 · 거리를 감추는가** 둘이다.
*/
describe('EmergencySection — 기준과 거리', () => {
  it('제주 중심 폴백이면 거리를 표시하지 않는다 — 거기서 480m 를 "480m" 로 쓸 수 없다', () => {
    const markup = render({ basis: 'jeju' })

    expect(markup).not.toContain('480m')
    expect(markup).toContain(messages.emergency.basisJeju)
  })

  it('폴백이어도 목록과 전화는 그대로 남는다', () => {
    const markup = render({ basis: 'jeju' })

    expect(markup).toContain('제주24시동물병원')
    expect(markup).toContain('href="tel:')
  })

  it('네 기준이 서로 다른 말을 한다', () => {
    expect(render({ basis: 'current' })).toContain(messages.emergency.basisCurrent)
    expect(render({ basis: 'map' })).toContain(messages.emergency.basisMap)
    expect(render({ basis: 'jeju' })).toContain(messages.emergency.basisJeju)
    expect(render({ basis: 'region', regionCode: 'SEOGWIPO' })).toContain('서귀포 기준')
  })

  /*
    **권역은 사용자가 직접 고른 자리다** — `basisMap` 과 같은 판단으로 거리를 보여준다.
    감추는 것은 사용자가 고르지 않은 제주 중심 폴백뿐이다.
  */
  it('권역·지도 기준에서는 거리가 남는다', () => {
    expect(render({ basis: 'region', regionCode: 'EAST' })).toContain('480m')
    expect(render({ basis: 'map' })).toContain('480m')
  })

  /* 위치 안내 문구가 섹션에 남아 있으면 카드 머리와 같은 말을 두 번 하게 된다 */
  it('위치 실패 안내와 다시 찾기 버튼이 섹션에 없다', () => {
    const markup = render({ basis: 'jeju' })

    expect(markup).not.toContain(messages.emergency.positionDenied)
    expect(markup).not.toContain('현재 위치로 다시 찾기')
    expect(markup).not.toContain(messages.emergency.locateCta)
  })
})

describe('EmergencySection — 결과 없음', () => {
  const two = {
    facilities: [facility({ facilityId: '1' }), facility({ facilityId: '2', openNow: false })],
    totalCount: 2,
    radius: 10_000,
    open24Only: false,
    providerName: '출처',
  }

  it('조건을 켜서 0건이면 끄면 몇 개인지 세어 준다', () => {
    const markup = render({
      result: {
        ...two,
        facilities: [facility({ facilityId: '2', openNow: false })],
        totalCount: 1,
      },
      filters: { ...DEFAULT_FACILITY_FILTERS, openNowOnly: true },
    })

    expect(markup).toContain(
      narrowedTitle({ ...DEFAULT_FACILITY_FILTERS, openNowOnly: true }, 10_000),
    )
    expect(markup).toContain(messages.emergency.reliefOpenNow.replace('{n}', '1'))
  })

  /*
    **검색은 사용자가 친 말이 조건이다** (#584). 무엇으로 찾았는지 되돌려 주지 않으면
    0건 화면에서 입력을 다시 봐야 한다. 검색어만 탓하지 않으려고 완화 버튼은 그대로 준다.
  */
  it('검색어로 0건이면 무엇으로 찾았는지 되돌려 주고 지우는 길을 준다', () => {
    const markup = render({
      result: two,
      filters: { ...SHOW_ALL, keyword: '없는이름ZZZ' },
    })

    expect(markup).toContain('없는이름ZZZ')
    expect(markup).not.toContain(messages.emergency.narrowedTitle)
    expect(markup).toContain(messages.emergency.reliefKeyword.replace('{n}', '2'))
  })

  /*
    **잘린 목록에서는 "없어요" 를 확언하지 않는다** (#584). 칩은 같은 조건에서 이미 숫자를
    빼는데(`countsAreComplete`) 검색만 단언하면, 급할 때 여는 화면이 **있는 병원을 없다고**
    말한다. `totalCount` 가 받은 개수보다 크면 반경 안에 못 받아 온 곳이 남아 있다.
  */
  it('목록이 잘린 채 검색이 0건이면 범위를 밝힌다', () => {
    const markup = render({
      result: { ...two, totalCount: 300 },
      filters: { ...SHOW_ALL, keyword: '없는이름ZZZ' },
    })

    expect(markup).toContain(messages.emergency.searchTruncatedNote)
  })

  it('다 받아 온 목록이면 그 안내를 띄우지 않는다', () => {
    const markup = render({
      result: two,
      filters: { ...SHOW_ALL, keyword: '없는이름ZZZ' },
    })

    expect(markup).not.toContain(messages.emergency.searchTruncatedNote)
  })

  /* 칩만으로 0건이 된 것은 받아 온 범위와 무관하다 — 검색어가 없으면 띄우지 않는다 */
  it('검색어 없이 잘린 목록이면 그 안내를 띄우지 않는다', () => {
    const markup = render({
      result: {
        ...two,
        facilities: [facility({ facilityId: '2', openNow: false })],
        totalCount: 300,
      },
      filters: { ...DEFAULT_FACILITY_FILTERS, openNowOnly: true },
    })

    expect(markup).not.toContain(messages.emergency.searchTruncatedNote)
  })

  it('검색어가 없으면 0건 제목이 켜 둔 조건(지금 진료중)을 되돌려 말한다', () => {
    const markup = render({
      result: {
        ...two,
        facilities: [facility({ facilityId: '2', openNow: false })],
        totalCount: 1,
      },
      filters: { ...DEFAULT_FACILITY_FILTERS, openNowOnly: true },
    })

    expect(markup).toContain(
      messages.emergency.narrowedTitleOpenNow
        .replace('{radius}', '10km')
        .replace('{noun}', messages.emergency.listNoun.ANIMAL_HOSPITAL),
    )
  })

  it('조건을 켜지 않았는데 0건이면 반경 문제로 안내한다', () => {
    const markup = render({
      result: { ...two, facilities: [], totalCount: 0 },
    })

    expect(markup).toContain(messages.emergency.emptyTitle)
    expect(markup).toContain(widenLabel(10_000))
  })

  it('반경 상한이면 넓히기 버튼을 주지 않는다', () => {
    const markup = render({
      result: { ...two, facilities: [], totalCount: 0, radius: 50_000 },
      canWiden: false,
    })

    expect(markup).toContain(messages.emergency.emptyTitle)
    expect(markup).not.toContain('넓히기')
  })
})

/*
  **#205.** 유형 칩 라벨은 `EmergencyFilterChips` 로 옮겨 갔고 그 테스트도 함께 갔다
  (`emergency-filter-chips.test.ts`). 여기 남는 것은 그 반대편 — **목록 행은 그대로 서버
  metadata 를 쓴다.** 거기는 데이터가 있는 자리라 `frontend/CLAUDE.md` 의 "서버 enum
  metadata 를 그대로 렌더한다" 가 적용된다 — #205 가 그 규칙을 화면 전체로 뒤집은 것이
  아님을 고정한다.
*/
describe('EmergencySection — 유형 표기', () => {
  it('목록 행의 유형 표기는 서버 name 을 계속 쓴다', () => {
    const markup = render({
      result: listOf(
        facility({
          facilityType: { code: 'ANIMAL_PHARMACY', name: '동물약국', description: null },
        }),
      ),
    })

    expect(markup).toContain('동물약국')
    expect(markup).not.toContain('ANIMAL_')
  })
})

/*
  목록 갈래는 본문 폭 안에, 지도 SDK 폴백은 카드 없는 페이지에 그대로 선다. 인셋은
  담는 곳이 정한다 (`lib/ui/inset.ts`).
*/
describe('EmergencySection — 인셋과 구분선', () => {
  const EMPTY = { ...listOf(), facilities: [], totalCount: 0 }

  it('기본 인셋은 card(모바일 24 · 768 이상 0) 다 — 페이지 인셋이 겹치지 않는다', () => {
    const markup = render()

    expect(markup).toContain('px-6 md:px-0')
    expect(markup).not.toContain('md:px-10')
  })

  it('inset="main" 을 받으면 상태가 전부 페이지 값 40 으로 선다 — 폴백은 카드가 아니다', () => {
    const states: Partial<EmergencySectionProps>[] = [
      {},
      { loading: true },
      { errorStatus: 500, result: null },
      { result: EMPTY },
      // 조건을 켜서 0건 — `reliefs` 갈래
      {
        result: { ...EMPTY, facilities: [facility({ openNow: false })], totalCount: 1 },
        filters: { ...DEFAULT_FACILITY_FILTERS, openNowOnly: true },
      },
      // 제주 중심 폴백 — 거리 줄이 빠지는 갈래
      { basis: 'jeju' as const },
    ]

    for (const state of states) {
      const markup = render({ ...state, inset: 'main' })

      expect(markup).toContain('md:px-10')
      expect(markup).not.toContain('md:px-0')
    }
  })

  it('로딩 · 오류 · 목록 · 0건이 같은 인셋에 선다 — 상태가 바뀌는 순간 왼쪽 선이 뛰지 않는다', () => {
    const loading = render({ loading: true })
    const error = render({ errorStatus: 500, result: null })
    const list = render()
    const empty = render({ result: EMPTY })

    for (const markup of [loading, error, list, empty]) expect(markup).toContain('px-6 md:px-0')
  })

  it('필터 칩이 없다 — 칩은 섹션 밖 EmergencyFilterChips 의 몫이다', () => {
    const markup = render()

    expect(markup).not.toContain(`${messages.emergency.typeAll} 1`)
    expect(markup).not.toContain('aria-pressed')
  })

  it('행 사이 선은 목록이 긋고 행은 스스로 border-b 를 갖지 않는다', () => {
    const markup = render({
      result: listOf(facility({ facilityId: '1' }), facility({ facilityId: '2' })),
    })

    expect(markup).toMatch(/<ul class="[^"]*border-t/)
    expect(markup).not.toMatch(/<li[^>]*border-b/)
  })

  /* 두 칸으로 나누면 한 곳만 남았을 때 오른쪽 반이 통째로 빈다 (#1547) */
  it('목록과 스켈레톤이 같은 한 칸 목록을 쓴다', () => {
    for (const markup of [render({ loading: true }), render()]) {
      expect(markup).toMatch(/<ul class="[^"]*border-t/)
      expect(markup).not.toContain('grid-cols-2')
    }
  })
})

describe('EmergencySection — 맨 앞 한 곳과 출처', () => {
  const now = new Date(2026, 8, 16, 12)

  it('문 연 첫 곳은 큰 칸이 갖고 목록에는 다시 서지 않는다', () => {
    const { featured, rest } = arrangeFacilities([LEAD, facility()], SHOW_ALL, 'current', now)

    expect(featured?.facilityId).toBe('lead')
    expect(rest.map((item) => item.facilityId)).toEqual([facility().facilityId])
    expect(render()).not.toContain('맨앞병원')
  })

  it('문 연 곳이 없으면 큰 칸을 세우지 않는다 — 닫힌 곳으로 보내지 않는다', () => {
    const { featured } = arrangeFacilities(
      [facility({ openNow: false }), facility({ facilityId: '2', openNow: null })],
      SHOW_ALL,
      'current',
      now,
    )

    expect(featured).toBeNull()
  })

  it('한 곳뿐이면 목록 자리에 그 사실을 말한다', () => {
    const markup = render({ result: { ...listOf(), totalCount: 1 } })

    expect(markup).toContain(messages.emergency.listOnlyOne)
    expect(markup).not.toContain('<ul')
  })

  it('출처 줄은 24시간 데이터의 한계와 제공처를 함께 적는다', () => {
    const markup = renderToStaticMarkup(
      createElement(EmergencySource, {
        providerName: '한국문화정보원',
        open24Note: messages.emergency.open24NoteUnknown,
      }),
    )

    expect(markup).toContain(messages.emergency.open24NoteUnknown)
    expect(markup).toContain('한국문화정보원')
  })
})

/*
  **기본이 «지금 진료중» 이다** (#654 E-3).

  이 화면을 여는 사람의 과업은 *"지금 갈 수 있는 곳에 전화"* 하나인데, 감사 실측에서
  그 축은 칩 여섯 개 중 여섯 번째였다. 대가는 분명하다 — `openNow !== true` 인 곳이
  닫힌 곳뿐 아니라 **판정할 수 없는 곳(`null`)까지** 함께 감춰진다. 그래서 되돌아가는
  손잡이가 **두 군데** 있어야 성립한다: 첫 칩(카드 밖 `EmergencyFilterChips`)과 0건
  화면의 완화 버튼이다. 이 파일은 뒤쪽을 잰다.
*/
describe('EmergencySection — 기본이 지금 진료중이다 (#654 E-3)', () => {
  const MIXED = {
    facilities: [
      facility({ facilityId: '1', name: '지금여는병원', openNow: true }),
      facility({ facilityId: '2', name: '문닫은병원', openNow: false }),
      facility({
        facilityId: '3',
        name: '확인필요병원',
        openNow: null,
        operatingHoursKnown: false,
        operatingHours: null,
      }),
    ],
    totalCount: 3,
    radius: 10_000,
    open24Only: false,
    providerName: '출처',
  }

  it('기본 조건에서는 진료중만 목록에 서고 모르는 곳은 아래 묶음으로 간다', () => {
    const markup = render({
      result: { ...MIXED, facilities: [LEAD, ...MIXED.facilities], totalCount: 4 },
      filters: DEFAULT_FACILITY_FILTERS,
    })

    const [open, later] = markup.split('data-later')

    expect(open).toContain('지금여는병원')
    expect(open).not.toContain('확인필요병원')
    expect(later).toContain(
      messages.emergency.unknownHoursTitle.replace(
        '{noun}',
        messages.emergency.listNoun.ANIMAL_HOSPITAL,
      ),
    )
    expect(later).toContain('확인필요병원')
  })

  it('끄면 전부 돌아온다', () => {
    const markup = render({
      result: { ...MIXED, facilities: [LEAD, ...MIXED.facilities], totalCount: 4 },
      filters: SHOW_ALL,
    })

    expect(markup).toContain('문닫은병원')
    expect(markup).toContain('확인필요병원')
  })

  /** 기본값 때문에 0건이 되면 되돌아갈 길이 화면 안에 있어야 한다 */
  it('기본값 때문에 0건이면 끄는 길을 첫 후보로 준다', () => {
    const markup = render({
      result: { ...MIXED, facilities: [MIXED.facilities[1]!], totalCount: 1 },
      filters: DEFAULT_FACILITY_FILTERS,
    })

    expect(markup).toContain(messages.emergency.reliefOpenNow.replace('{n}', '1'))
  })
})
