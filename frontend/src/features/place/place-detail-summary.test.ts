import { describe, expect, it } from 'vitest'

import {
  canPark,
  congestionSayLine,
  dayText,
  hoursFact,
  locationFact,
  petFact,
  placeDayLabel,
  placeLeadLine,
  placeSayLine,
} from '@/features/place/place-detail-summary'
import { messages } from '@/lib/messages'
import {
  congestion,
  suitability,
  suitabilityInsufficient,
  walkSafety,
} from '@/test/fixtures/insight'
import { placeDetail } from '@/test/fixtures/place'
import type { PlaceDetail } from '@/types/place'

function withAllowance(code: string, name = '등급', petInfo = placeDetail.petInfo) {
  return { petAllowanceType: { code, name, description: null }, petInfo } as Pick<
    PlaceDetail,
    'petAllowanceType' | 'petInfo'
  >
}

describe('placeSayLine — 갈 수 있는지', () => {
  it('이름이 있으면 그 아이로, 없으면 반려견으로 말한다', () => {
    expect(placeSayLine(withAllowance('ALLOWED'), '몽실이', null)).toContain('몽실이')
    expect(placeSayLine(withAllowance('ALLOWED'), null, null)).toContain('갈 수 있어요')
  })

  it('동반 불가 · 정보 없음 · 모르는 등급은 갈 수 있다고 하지 않는다', () => {
    for (const code of ['NOT_ALLOWED', 'UNKNOWN', 'BRAND_NEW_CODE']) {
      expect(placeSayLine(withAllowance(code), '몽실이', 'SMALL')).not.toContain('갈 수 있어요')
    }
  })

  it('허용 크기에 맞지 않으면 갈 수 있다고 하지 않는다', () => {
    const petInfo = placeDetail.petInfo
    if (petInfo === null) throw new Error('fixture 에 petInfo 가 있어야 한다')
    const smallOnly = {
      ...petInfo,
      allowedPetSize: { code: 'SMALL_ONLY', name: '소형견만', description: null },
    }

    expect(
      placeSayLine(withAllowance('ALLOWED', '동반 가능', smallOnly), '보리', 'LARGE'),
    ).not.toBe(placeSayLine(withAllowance('ALLOWED', '동반 가능', smallOnly), '보리', 'SMALL'))
  })
})

describe('placeLeadLine — 점수와 산책', () => {
  const base = { suitability, walk: walkSafety, hourly: [], petName: '몽실이', trip: false }

  it('점수와 지금 산책을 함께 말한다', () => {
    const line = placeLeadLine(base) ?? ''

    expect(line).toContain(`여행 적합 ${suitability.score}점`)
    expect(line).toContain(messages.place.leadNow)
  })

  it('점수가 없으면 0점이라고 하지 않고 서버 등급명을 쓴다', () => {
    const line = placeLeadLine({ ...base, suitability: suitabilityInsufficient }) ?? ''

    expect(line).toContain(suitabilityInsufficient.suitabilityLevel.name)
    expect(line).not.toContain('0점')
  })

  it('반려견이 없으면 점수를 빼고, 둘 다 없으면 줄이 없다', () => {
    expect(placeLeadLine({ ...base, petName: null })).not.toContain('여행 적합')
    expect(placeLeadLine({ ...base, suitability: null, walk: null })).toBeNull()
  })

  it('여행일이면 지금이라고 하지 않는다', () => {
    const line = placeLeadLine({ ...base, trip: true }) ?? ''

    expect(line).toContain(messages.place.leadTrip)
    expect(line).not.toContain(messages.place.leadNow)
  })
})

describe('머리의 사실 세 줄', () => {
  it('부분 동반은 서버 이름을 남기고 동반 가능은 겹쳐 적지 않는다', () => {
    expect(petFact(withAllowance('PARTIALLY_ALLOWED', '부분 동반 가능')).title).toContain(
      '부분 동반 가능',
    )
    expect(petFact(withAllowance('ALLOWED', '동반 가능')).title).not.toContain('동반 가능')
  })

  it('세부 조건이 없으면 방문 전에 물어보라고 한다', () => {
    expect(petFact(withAllowance('UNKNOWN', '정보 없음', null))).toEqual({
      title: messages.place.petAllowanceUnknown,
      note: messages.place.factAskBeforeVisit,
    })
  })

  it('시간도 주차도 혼잡도도 없으면 시간 줄이 없다', () => {
    expect(hoursFact({ intro: null }, null)).toBeNull()
    expect(hoursFact({ intro: null }, congestion)?.title).toContain('9월 5일(토)')
  })

  it('주소가 없으면 유형과 실내 여부를 제목으로 올린다', () => {
    const fact = locationFact({ ...placeDetail, addr1: null, indoor: null })

    expect(fact.title).toContain(placeDetail.contentType.name)
    expect(fact.title).toContain(messages.place.rowIndoorUnknown)
    expect(fact.note).toBeNull()
  })

  it('제한사항이 야외만이면 시설이 야외라고 하지 않는다 (#1513)', () => {
    const fact = locationFact({
      ...placeDetail,
      indoor: false,
      petRestriction: '야외만 반려동물 동반 가능',
    })

    expect(fact.note).toBe(`${placeDetail.contentType.name}, ${messages.place.petOutdoorOnly}`)
  })

  // 해변 · 오름처럼 원래 야외인 곳이다. 필드가 없는 응답도 같은 말을 해야 한다
  it.each([
    ['null', { petRestriction: null }],
    ['필드 없음', {}],
    ['다른 제한', { petRestriction: '목줄, 배변봉투' }],
  ])('제한사항이 야외만이 아니면(%s) 야외 그대로다', (_, restriction) => {
    expect(placeDetail).not.toHaveProperty('petRestriction')
    const fact = locationFact({ ...placeDetail, indoor: false, ...restriction })

    expect(fact.note).toBe(`${placeDetail.contentType.name}, ${messages.place.rowOutdoor}`)
  })
})

describe('canPark', () => {
  it.each([
    ['주차 가능', true],
    ['무료', true],
    ['있음 (30대)', true],
    ['주차 불가', false],
    ['없음', false],
    ['문의', false],
    [null, false],
  ])('%s → %s', (text, expected) => {
    expect(canPark(text)).toBe(expected)
  })
})

describe('날짜와 하루 띠 문장', () => {
  it('읽지 못한 날짜는 문장을 만들지 않는다', () => {
    expect(dayText('2026-09-05')).toBe('9월 5일(토)')
    expect(dayText('garbage')).toBeNull()
  })

  it('집중률이 없으면 숫자를 지어내지 않는다', () => {
    const least = congestion.leastCrowded
    if (least === null) throw new Error('fixture 에 leastCrowded 가 있어야 한다')

    expect(congestionSayLine({ ...least, concentrationRate: null }, [])).not.toMatch(/집중률/)
  })

  it('기상특보가 있으면 지역 날씨보다 먼저 말한다', () => {
    const label = placeDayLabel({
      addr1: '제주특별자치도 제주시 한림읍',
      walk: walkSafety,
      hourly: [],
      warning: {
        type: { code: 'HEAT_WAVE', name: '폭염', description: null },
        level: { code: 'WARNING', name: '경보', description: null },
        effectiveAt: '2026-08-27T11:00:00',
      },
    })

    expect(label.startsWith('폭염 경보')).toBe(true)
    expect(label).toContain('제주시')
  })
})
