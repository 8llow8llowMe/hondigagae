import { describe, expect, it } from 'vitest'

import { messages } from '@/lib/messages'
import { dayVerdictText } from '@/lib/plan/day-verdict-text'
import { planVerdict } from '@/test/fixtures/plan'
import type { PlanDailyWeatherItem, PlanDayWeatherItem } from '@/types/plan'

const RAIN = { code: 'RAIN', name: '비', description: '비가 올 수 있어요.', scoreDelta: -20 }
const HEAT = { code: 'HEAT', name: '더위', description: '낮이 더워요.', scoreDelta: -10 }
const INFO = { code: 'INFO', name: '정보', description: '혼잡도 정보가 없어요.', scoreDelta: 0 }
const BONUS = { code: 'PARK', name: '가점', description: '그늘이 많아요.', scoreDelta: 5 }
const LOW = { code: 'LOW', name: '여행 주의', description: null, scoreDescription: null }

function weather(overrides: Partial<PlanDailyWeatherItem>): PlanDailyWeatherItem {
  return { ...planVerdict.weather!, ...overrides }
}

function text(
  overrides: Partial<PlanDayWeatherItem> = {},
  options: { petConditionApplied?: boolean; basisPetName?: string | null } = {},
) {
  return dayVerdictText(
    { ...planVerdict, ...overrides },
    { petConditionApplied: true, basisPetName: null, ...options },
  )
}

const feelsLike = messages.plan.verdictFeelsLikeSentence.replace('{value}', '27.5')
const basisPlace = messages.plan.verdictBasisPlace.replace(
  '{title}',
  planVerdict.representativePlaceTitle!,
)

describe('dayVerdictText — 문장 순서와 근거 나누기', () => {
  it('좋지 않은 날은 감점 이유, 기온, 장소, 아이, 특성 미반영 순으로 말한다', () => {
    const result = text(
      { suitabilityLevel: LOW, reasons: [RAIN, INFO, HEAT, BONUS] },
      { basisPetName: '초코', petConditionApplied: false },
    )

    expect(result.sentences).toEqual([
      RAIN.description,
      HEAT.description,
      feelsLike,
      basisPlace,
      messages.plan.verdictBasisPet.replace('{name}', '초코'),
      messages.plan.verdictPetConditionMissing,
    ])
  })

  it('문장에 쓰지 않은 근거는 순서대로 남기고 감점 0 만 정보성이다', () => {
    const result = text({ suitabilityLevel: LOW, reasons: [RAIN, INFO, HEAT, BONUS] })

    expect(result.more).toEqual([
      { description: INFO.description, informational: true },
      { description: BONUS.description, informational: false },
    ])
  })

  it('좋은 날은 기온이 먼저고 감점까지 모두 펼침 근거에 남는다', () => {
    const result = text({ reasons: [RAIN, INFO] })

    expect(result.sentences).toEqual([feelsLike, basisPlace])
    expect(result.more.map((reason) => reason.description)).toEqual([
      RAIN.description,
      INFO.description,
    ])
  })

  it('장소와 예보가 없으면 문장을 지어내지 않는다', () => {
    expect(text({ weather: null, representativePlaceTitle: null }).sentences).toEqual([])
  })
})

describe('dayVerdictText — 기온 문장', () => {
  const sentenceOf = (overrides: Partial<PlanDailyWeatherItem>) =>
    text({ weather: weather(overrides), representativePlaceTitle: null }).sentences[0]
  const max24 = messages.plan.verdictMaxSentence.replace('{value}', '24')

  it('체감이 없으면 최고기온으로 말한다', () => {
    expect(sentenceOf({ maxFeelsLikeTemperature: null, maxTemperature: 24 })).toBe(max24)
  })

  it('중기예보 값이면 출처를 앞에 붙인다', () => {
    expect(
      sentenceOf({
        maxFeelsLikeTemperature: null,
        maxTemperature: 24,
        forecastSourceCode: 'MID_TERM',
        forecastSourceName: '중기예보',
      }),
    ).toBe(
      messages.plan.verdictForecastSource
        .replace('{source}', '중기예보')
        .replace('{sentence}', max24),
    )
  })

  it('중기예보라도 출처 이름이 없으면 붙이지 않는다', () => {
    expect(
      sentenceOf({
        maxFeelsLikeTemperature: null,
        maxTemperature: 24,
        forecastSourceCode: 'MID_TERM',
        forecastSourceName: null,
      }),
    ).toBe(max24)
  })

  it('0℃ 는 값이다', () => {
    expect(sentenceOf({ maxFeelsLikeTemperature: 0 })).toBe(
      messages.plan.verdictFeelsLikeSentence.replace('{value}', '0'),
    )
  })
})
