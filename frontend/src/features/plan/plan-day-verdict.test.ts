import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { PlanDaySection } from '@/features/plan/plan-day-section'
import { PlanDayVerdict } from '@/features/plan/plan-day-verdict'
import { messages } from '@/lib/messages'
import {
  planDayAdd,
  planDayItemTime,
  planDayVisit,
  planDayWalkSafety,
  planVerdict,
} from '@/test/fixtures/plan'
import type { PlaceDetail } from '@/types/place'
import type { PlanDailyWeatherItem, PlanDayWeatherItem } from '@/types/plan'

function weather(overrides: Partial<PlanDailyWeatherItem>): PlanDailyWeatherItem {
  if (planVerdict.weather === null) throw new Error('fixture 에 예보가 있어야 한다')
  return { ...planVerdict.weather, ...overrides }
}

function render(
  overrides: Partial<PlanDayWeatherItem> = {},
  extra: { dayHasItems?: boolean } = {},
) {
  return renderToStaticMarkup(
    createElement(PlanDayVerdict, {
      verdict: { ...planVerdict, ...overrides },
      petConditionApplied: true,
      basisPetName: null,
      failed: false,
      onRetry: () => undefined,
      dayHasItems: true,
      ...extra,
    }),
  )
}

/** 등급은 일차 제목 줄의 배지가 말한다 — 판정 본문은 되풀이하지 않는다 */
function renderSection(overrides: Partial<PlanDayWeatherItem> = {}) {
  return renderToStaticMarkup(
    createElement(PlanDaySection, {
      day: 1,
      date: '2026-09-12',
      rows: [],
      places: new Map<string, PlaceDetail>(),
      verdict: { ...planVerdict, ...overrides },
      petConditionApplied: true,
      basisPetName: null,
      verdictFailed: false,
      onRetryVerdict: () => undefined,
      onStartEdit: () => undefined,
      add: planDayAdd,
      visit: planDayVisit,
      walkSafety: planDayWalkSafety,
      itemTime: planDayItemTime,
      regenerateHref: null,
    }),
  )
}

/* 일정 화면의 등급어도 같은 축 어휘를 쓴다 — 화면마다 갈리면 배운 규칙이 깨진다 (#652) */
describe('PlanDayVerdict — 판정이 축을 밝힌다 (#652 · #856)', () => {
  const axis = messages.common.metricAxisSuitability
  const name = planVerdict.suitabilityLevel!.name

  it('등급 배지가 적합도 축임을 말한다', () => {
    expect(renderSection()).toContain(`<span class="sr-only">${axis} </span>${name}`)
  })

  it('등급어는 서버 값을 한 번만 말한다 — 본문이 되풀이하지 않는다', () => {
    expect(renderSection().split(name)).toHaveLength(2)
    expect(render()).not.toContain(name)
  })
})

/*
  일자 판정은 그날 순서가 가장 앞선 장소 하나의 판정이다 (`pickRepresentative`). 이름을 밝히지
  않으면 그 장소의 사정(`소형견만 가능` · 추가 요금)이 하루 전체의 판정으로 읽힌다.
*/
describe('PlanDayVerdict — 기준 장소를 밝힌다', () => {
  const sentence = messages.plan.verdictBasisPlace.replace('{title}', '포시즌펜션')

  it('판정을 낸 장소 이름을 문장으로 붙인다', () => {
    expect(render({ representativePlaceTitle: '포시즌펜션' })).toContain(sentence)
  })

  it('기준 장소는 접힌 근거가 아니라 바로 읽는 문장에 선다', () => {
    const html = render({ representativePlaceTitle: '포시즌펜션' })

    expect(html.indexOf(sentence)).toBeGreaterThan(-1)
    expect(html.indexOf(sentence)).toBeLessThan(html.indexOf('<details'))
  })

  it('기준 장소가 없으면 빈 `기준` 을 남기지 않는다', () => {
    const html = render({ representativePlaceTitle: null })

    expect(html).not.toContain(messages.plan.verdictBasisPlace.replace('{title}', ''))
  })
})

/* 문장에 쓰는 온도 — `{value}` 를 채운 문장 전체를 견준다 */
function feelsLikeSentence(value: string): string {
  return messages.plan.verdictFeelsLikeSentence.replace('{value}', value)
}
function maxSentence(value: string): string {
  return messages.plan.verdictMaxSentence.replace('{value}', value)
}

describe('PlanDayVerdict — 온도 문장 (#253)', () => {
  it('체감온도를 그 이름으로 말한다', () => {
    const html = render({ weather: weather({ maxFeelsLikeTemperature: 33.4 }) })

    expect(html).toContain(feelsLikeSentence('33.4'))
  })

  /* #1067 — 혼자 서는 값이라 `.0` 을 떼고, 소수가 의미 있는 값은 위 테스트가 지킨다 */
  it('정수 값은 소수점을 떼어 말한다', () => {
    const html = render({ weather: weather({ maxFeelsLikeTemperature: 33 }) })

    expect(html).toContain(feelsLikeSentence('33'))
    expect(html).not.toContain('33.0')
  })

  /* **최고기온과 나란히 세우지 않는다.** 숫자가 두 개면 어느 쪽이 무엇인지 헷갈린다 */
  it('체감온도가 있으면 최고기온을 함께 말하지 않는다', () => {
    const html = render({
      weather: weather({ maxFeelsLikeTemperature: 33.4, maxTemperature: 26 }),
    })

    expect(html).not.toContain(maxSentence('26'))
    expect(html).not.toContain('최고기온')
  })

  /* 중기예보 구간은 체감온도가 **언제나 null** 이다 — 최고기온을 체감온도라고 부르지 않는다 */
  it('체감온도가 없으면 최고기온이라고 말하고 중기예보임을 밝힌다', () => {
    const html = render({
      weather: weather({
        maxFeelsLikeTemperature: null,
        maxTemperature: 24,
        forecastSourceCode: 'MID_TERM',
        forecastSourceName: '중기예보',
      }),
    })

    expect(html).toContain(
      messages.plan.verdictForecastSource
        .replace('{source}', '중기예보')
        .replace('{sentence}', maxSentence('24')),
    )
    expect(html).not.toContain(feelsLikeSentence('24'))
  })

  it('예보 출처를 몰라도 무엇이 섰는지는 말한다', () => {
    const html = render({
      weather: weather({
        maxFeelsLikeTemperature: null,
        maxTemperature: 24,
        forecastSourceCode: 'SHORT_TERM',
        forecastSourceName: null,
      }),
    })

    expect(html).toContain(maxSentence('24'))
  })

  it('예보가 없으면 온도 문장이 없다 — 등급 배지는 남는다', () => {
    const html = render({ weather: null })

    expect(html).not.toContain('℃')
    expect(renderSection({ weather: null })).toContain(planVerdict.suitabilityLevel!.name)
  })
})

/**
 * 판정을 못 낸 날의 문구 — 사유 코드가 가른다 (#497).
 *
 * 문장은 서버 enum(`PlanDayWeatherUnavailableReason`)의 것을 그대로 둔다. 짧게 줄여 적으면
 * **화면이 실제로 받는 문장이 아닌 것으로 검증하게 된다.**
 */
const NO_PLACE_ITEM_SENTENCE =
  '이 날짜에는 장소가 지정된 일정 항목이 없어 날씨를 붙이지 못했습니다.'
const PAST_DATE_SENTENCE =
  '이미 지난 날짜라 예보가 남아 있지 않습니다. 이 날의 날씨는 확인할 수 없습니다.'
const BEYOND_RANGE_SENTENCE =
  '예보는 오늘부터 11일까지만 제공되어 이 날짜는 아직 알려 드릴 수 없습니다.'
const LOOKUP_FAILED_SENTENCE = '날씨 정보를 가져오지 못했습니다. 잠시 후 다시 시도해 주세요.'

/** 판정을 못 낸 날의 공통 모양 — 점수도 등급도 없다 */
function unavailable(code: string | null, reason: string | null): Partial<PlanDayWeatherItem> {
  return {
    score: null,
    suitabilityLevel: null,
    unavailableReasonCode: code,
    unavailableReason: reason,
  }
}

describe('PlanDayVerdict — 판정 불가 사유마다 말이 다르다 (#497)', () => {
  /*
    빈 일차에서 같은 사실을 두 번 말하던 것이 이 이슈다. 아래 `이 날은 아직 담은 곳이
    없어요.` 가 이미 그 말을 하므로 판정 자리는 **입을 다문다.**
  */
  it('NO_PLACE_ITEM 이고 항목이 없으면 아무것도 그리지 않는다 — 빈 일차 안내가 이미 말한다', () => {
    const html = render(unavailable('NO_PLACE_ITEM', NO_PLACE_ITEM_SENTENCE), {
      dayHasItems: false,
    })

    expect(html).toBe('')
  })

  /*
    **산책 항목만 있는 날이 이 갈래다.** `WALK` 의 `targetId` 는 장소가 아니라 판정 기준이
    못 되므로 `NO_PLACE_ITEM` 인데, 항목은 있어 빈 일차 안내가 나지 않는다. 여기서까지
    감추면 판정이 왜 없는지 아무도 말하지 않는다.
  */
  it('NO_PLACE_ITEM 이어도 항목이 있으면 서버 문장을 남긴다 — 대신 말해 줄 안내가 없다', () => {
    const html = render(unavailable('NO_PLACE_ITEM', NO_PLACE_ITEM_SENTENCE), { dayHasItems: true })

    expect(html).toContain(NO_PLACE_ITEM_SENTENCE)
  })

  it('PAST_DATE 는 화면 말투로 바꿔 말하고 재시도를 권하지 않는다', () => {
    const html = render(unavailable('PAST_DATE', PAST_DATE_SENTENCE), { dayHasItems: false })

    expect(html).toContain(messages.plan.verdictPastDate)
    // 합쇼체 서버 문장이 그대로 새어 나오지 않는다 (`DESIGN.md` 문구 톤)
    expect(html).not.toContain(PAST_DATE_SENTENCE)
    expect(html).not.toContain('다시 시도')
  })

  /*
    **예보 범위(11일)는 서버 상수다** (`PlanDayWeatherUnavailableReason.FORECAST_HORIZON_DAYS`).
    화면이 같은 숫자를 베껴 두면 원천 커버리지가 바뀔 때 둘이 갈린다.
  */
  it('BEYOND_FORECAST_RANGE 는 서버 문장을 그대로 쓴다 — 예보 범위는 서버가 안다', () => {
    const html = render(unavailable('BEYOND_FORECAST_RANGE', BEYOND_RANGE_SENTENCE), {
      dayHasItems: true,
    })

    expect(html).toContain(BEYOND_RANGE_SENTENCE)
  })

  it('LOOKUP_FAILED 는 감추지 않는다 — 넷 중 이것만 장애다', () => {
    const html = render(unavailable('LOOKUP_FAILED', LOOKUP_FAILED_SENTENCE), {
      dayHasItems: false,
    })

    expect(html).toContain(LOOKUP_FAILED_SENTENCE)
  })

  /*
    서버가 사유를 늘려도 화면이 말을 잃지 않아야 한다. 코드를 union 으로 좁히지 않고
    `string` 으로 둔 이유이기도 하다.
  */
  it('모르는 코드는 서버 문장으로 물러선다', () => {
    const html = render(unavailable('SOMETHING_NEW', '새로 생긴 사유입니다.'), {
      dayHasItems: true,
    })

    expect(html).toContain('새로 생긴 사유입니다.')
  })

  it('사유가 통째로 비면 자리를 만들지 않는다 — 빈 여백만 남는다', () => {
    const html = render(unavailable(null, null), { dayHasItems: true })

    expect(html).toBe('')
  })
})

/* 판정 본문은 면 · 테두리 · 등급 색 없이 문장으로만 선다. 등급은 제목 줄 배지가 말한다 */
describe('PlanDayVerdict — 문장과 접힌 근거', () => {
  it('판정을 못 낸 날은 문장만 든다 — 낮은 등급으로 칠하지 않는다', () => {
    const html = render({
      score: null,
      suitabilityLevel: null,
      unavailableReasonCode: 'PAST_DATE',
    })

    expect(html).toContain(messages.plan.verdictPastDate)
    expect(html).not.toMatch(/metric-|danger/)
  })

  it('할 말이 없는 날은 아무것도 그리지 않는다', () => {
    const html = render(
      { score: null, suitabilityLevel: null, unavailableReasonCode: 'NO_PLACE_ITEM' },
      { dayHasItems: false },
    )

    expect(html).toBe('')
  })

  it('온도 값에 등급 색을 쓰지 않는다', () => {
    expect(render()).not.toContain('text-metric-')
  })

  it('나머지 근거는 이름이 있는 펼침 안에 서고 펼침은 44px 높이다', () => {
    const html = render()

    expect(html).toMatch(
      new RegExp(
        `<summary class="[^"]*min-h-11[^"]*">${messages.plan.verdictMoreReasons}</summary>`,
      ),
    )
    expect(html.indexOf(planVerdict.reasons[0]!.description)).toBeGreaterThan(
      html.indexOf('<summary'),
    )
    expect(html).not.toContain('list-disc')
  })

  it('남은 근거가 없으면 펼침을 만들지 않는다', () => {
    expect(render({ reasons: [] })).not.toContain('<details')
  })

  /*
    **정보성을 경고 아래 보조 묶음으로 내린다** (#1016). 이 밴드는 일정 상세에서 항목 목록
    위에 서서 근거 다섯이 같은 22px 줄을 차지하면 첫 항목이 접힘 아래로 밀렸다. 서버 문장 ·
    접지 않음(#840) · 각 묶음의 서버 순서는 그대로다.
  */
  it('정보성 근거를 경고 아래 caption 묶음으로 모은다 — 순서와 문장은 서버 그대로다', () => {
    const reason = (code: string, scoreDelta: number) => ({
      code,
      name: code,
      description: `${code} 문장입니다.`,
      scoreDelta,
    })
    const html = render({
      reasons: [
        reason('INFO_A', 0),
        reason('HEAT', -15),
        reason('INFO_B', 0),
        reason('WIND', -5),
        reason('INFO_C', 0),
      ],
    })

    const lists = [...html.matchAll(/<ul class="([^"]*)">(.*?)<\/ul>/g)].map((match) => ({
      classes: (match[1] ?? '').split(' '),
      items: [...(match[2] ?? '').matchAll(/<li class="([^"]*)">([^<]*)<\/li>/g)].map((li) => ({
        classes: (li[1] ?? '').split(' '),
        text: li[2],
      })),
    }))

    expect(lists.map((list) => list.items.map((item) => item.text))).toEqual([
      ['HEAT 문장입니다.', 'WIND 문장입니다.'],
      ['INFO_A 문장입니다.', 'INFO_B 문장입니다.', 'INFO_C 문장입니다.'],
    ])
    for (const item of lists[0]?.items ?? []) expect(item.classes).toContain('text-body-2')
    for (const item of lists[1]?.items ?? []) {
      expect(item.classes).toContain('text-caption')
      expect(item.classes).toContain('text-fg-muted')
    }
    expect(lists[1]?.classes).toContain('gap-1')
  })
})

/* 좋은 날의 감점을 첫 문장으로 세우면 판정과 반대 말이 이유처럼 읽힌다 (#1179) */
describe('PlanDayVerdict — 감점 근거의 자리 (#1179)', () => {
  const crowded = {
    code: 'CROWDED',
    name: '혼잡',
    description: '관광객 집중률 74% 로 붐빌 것으로 예상됩니다.',
    scoreDelta: -8,
  }
  const petAllowed = planVerdict.reasons[0]!
  const low = { code: 'LOW', name: '여행 주의', description: null, scoreDescription: null }

  it('여행 적합인 날의 감점은 문장에 앞세우지 않고 펼침에 그대로 담는다', () => {
    const html = render({ reasons: [crowded, petAllowed] })
    const summary = html.indexOf('<summary')

    expect(html.indexOf(crowded.description)).toBeGreaterThan(summary)
    expect(html.indexOf(petAllowed.description)).toBeGreaterThan(summary)
  })

  it('낮은 판정의 날에는 감점이 바로 읽는 문장이다 — 한 번만 선다', () => {
    const html = render({ reasons: [crowded, petAllowed], suitabilityLevel: low })

    expect(html.indexOf(crowded.description)).toBeLessThan(html.indexOf('<details'))
    expect(html.split(crowded.description)).toHaveLength(2)
  })
})
