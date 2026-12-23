import { describe, expect, it } from 'vitest'

import { facilityOrder, orderFacilities, pickFeatured } from '@/features/emergency/facility-order'
import type { NearbyFacilityItem } from '@/types/emergency'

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
