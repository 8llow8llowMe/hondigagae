import { describe, expect, it } from 'vitest'

import { directionsUrl, mapSearchUrl } from '@/lib/geo/map-link'

describe('directionsUrl', () => {
  it('위도가 먼저다 — 뒤집으면 기니 만으로 안내한다', () => {
    const url = directionsUrl({ name: '협재해수욕장', lat: 33.3936, lng: 126.2396 })

    expect(url).toContain(',33.3936,126.2396')
  })

  it('이름을 인코딩한다 — 콤마가 링크 구분자와 충돌한다', () => {
    const url = directionsUrl({ name: '가까운약국, 본점', lat: 33.4, lng: 126.5 })

    expect(url).not.toContain('약국, 본점')
    expect(url).toContain('%2C')
  })

  it('좌표가 없으면 null 이다 — 호출부가 버튼을 그리지 않는다', () => {
    expect(directionsUrl({ name: '협재해수욕장', lat: null, lng: 126.2 })).toBeNull()
    expect(directionsUrl({ name: '협재해수욕장', lat: 33.3, lng: null })).toBeNull()
  })

  it('좌표 0 은 미상으로 보고 null 이다', () => {
    expect(directionsUrl({ name: '어딘가', lat: 0, lng: 0 })).toBeNull()
  })

  it('이름이 비어도 링크는 만든다 — 좌표만 있으면 길찾기는 성립한다', () => {
    const url = directionsUrl({ name: '   ', lat: 33.4, lng: 126.5 })

    expect(url).toContain('%EB%AA%A9%EC%A0%81%EC%A7%80')
  })
})

describe('mapSearchUrl', () => {
  const BASE = 'https://map.kakao.com/link/search/'

  it('이름과 주소를 공백으로 이어 인코딩한다', () => {
    expect(mapSearchUrl('제주24시동물병원', '제주시 연북로 100')).toBe(
      `${BASE}${encodeURIComponent('제주24시동물병원 제주시 연북로 100')}`,
    )
  })

  it('빈 낱말과 앞뒤 공백은 뺀다', () => {
    expect(mapSearchUrl('  한라동물약국 ', '', '   ')).toBe(
      `${BASE}${encodeURIComponent('한라동물약국')}`,
    )
  })

  it('주소 구분자로 읽힐 글자를 그대로 두지 않는다', () => {
    const url = mapSearchUrl('A/B 약국?#')

    expect(url.slice(BASE.length)).not.toMatch(/[/?#\s]/)
  })
})
