import { describe, expect, it } from 'vitest'

import {
  facilityOrder,
  FEW_OPEN,
  laterFacilities,
  orderFacilities,
  pickFeatured,
} from '@/features/emergency/facility-order'
import { DEFAULT_FACILITY_FILTERS, type NearbyFacilityItem } from '@/types/emergency'

/** 화요일 14:00 */
const NOW = new Date(2026, 8, 1, 14, 0)

function facility(id: string, over: Partial<NearbyFacilityItem> = {}): NearbyFacilityItem {
  return {
    facilityId: id,
    facilityType: { code: 'ANIMAL_HOSPITAL', name: '동물병원', description: null },
    name: id,
    addr: '제주특별자치도 제주시 연북로 100',
    lat: 33.49,
    lng: 126.53,
    tel: '064-000-0000',
    operatingHours: null,
    restDate: null,
    open24: false,
    openNow: true,
    operatingHoursKnown: true,
    distanceMeters: 100,
    ...over,
  }
}

const ids = (items: NearbyFacilityItem[]) => items.map((item) => item.facilityId)

describe('facilityOrder', () => {
  it('위치를 모르고 문 연 곳만 볼 때만 늦게 닫는 순이다', () => {
    expect(facilityOrder(false, true)).toBe('late')
    expect(facilityOrder(true, true)).toBe('near')
    expect(facilityOrder(false, false)).toBe('near')
  })
})

describe('orderFacilities', () => {
  const list = [
    facility('seven', { operatingHours: '매일 09:00~19:00' }),
    facility('unknown', { operatingHoursKnown: false }),
    facility('nine', { operatingHours: '매일 09:00~21:00' }),
    facility('all', { open24: true }),
    facility('two', { operatingHours: '매일 09:00~26:00' }),
  ]

  it('24시간, 늦게 닫는 곳, 모르는 곳 순이다', () => {
    const order = ids(orderFacilities(list, 'late', NOW))
    expect(order[0]).toBe('all')
    expect(order.indexOf('nine')).toBeLessThan(order.indexOf('seven'))
    expect(order.indexOf('seven')).toBeLessThan(order.indexOf('unknown'))
  })

  it('거리순은 받은 순서를 건드리지 않는다', () => {
    expect(ids(orderFacilities(list, 'near', NOW))).toEqual(ids(list))
  })
})

describe('pickFeatured', () => {
  it('닫혔거나 모르는 곳은 앞에 세우지 않는다', () => {
    const list = [
      facility('closed', { openNow: false }),
      facility('unknown', { openNow: null }),
      facility('open'),
    ]
    expect(pickFeatured(list)?.facilityId).toBe('open')
    expect(pickFeatured(list.slice(0, 2))).toBeNull()
  })
})

describe('laterFacilities — 문 연 곳이 적을 때 이어서 보여 줄 곳 (#1547)', () => {
  /** 화요일 08:30 */
  const MORNING = new Date(2026, 8, 1, 8, 30)
  const closed = (id: string, operatingHours: string) =>
    facility(id, { openNow: false, operatingHours })
  const unknown = facility('unknown', { openNow: null, operatingHoursKnown: false })
  const list = [
    facility('open', { operatingHours: '매일 08:00~19:00' }),
    closed('ten', '매일 10:00~19:00'),
    closed('nine', '매일 09:00~19:00'),
    closed('unreadable', '문의 바람'),
    unknown,
  ]
  const at = (items: NearbyFacilityItem[], now = MORNING, over = {}) =>
    laterFacilities(items, { ...DEFAULT_FACILITY_FILTERS, ...over }, now)

  it('오늘 여는 곳을 여는 시각이 빠른 순으로 주고 시각을 못 읽은 곳은 뺀다', () => {
    const later = at(list)

    expect(later?.day).toBe('today')
    expect(ids(later?.opening ?? [])).toEqual(['nine', 'ten'])
    expect(ids(later?.unknown ?? [])).toEqual(['unknown'])
  })

  it('오늘 더 열 곳이 없으면 내일 여는 곳을 준다', () => {
    const later = at([closed('nine', '매일 09:00~19:00')], new Date(2026, 8, 1, 23, 0))

    expect(later?.day).toBe('tomorrow')
    expect(ids(later?.opening ?? [])).toEqual(['nine'])
  })

  it('문 연 곳이 넉넉하면 주지 않는다', () => {
    const open = Array.from({ length: FEW_OPEN + 1 }, (_, i) => facility(`open${i}`))

    expect(at([...open, ...list])).toBeNull()
  })

  it('이미 다 보고 있거나 24시간만 찾는 중이면 주지 않는다', () => {
    expect(at(list, MORNING, { openNowOnly: false })).toBeNull()
    expect(at(list, MORNING, { open24Only: true })).toBeNull()
  })

  it('고른 유형 밖의 곳은 섞지 않는다', () => {
    expect(at(list, MORNING, { type: 'ANIMAL_PHARMACY' })).toBeNull()
  })
})
