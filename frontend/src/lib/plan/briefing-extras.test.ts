import { describe, expect, it } from 'vitest'

import { nearestHospital } from '@/lib/plan/briefing-extras'
import { planEmergency, planEmergencyFacility, planEmergencySpot } from '@/test/fixtures/emergency'

const hospital = (name: string, distanceMeters: number) =>
  planEmergencyFacility({ name, distanceMeters })

describe('nearestHospital', () => {
  it('그날의 모든 장소를 통틀어 가장 가까운 병원과 그 장소 이름을 고른다', () => {
    const data = planEmergency({
      days: [
        {
          day: 1,
          spots: [
            planEmergencySpot({ title: '첫 장소', facilities: [hospital('먼 병원', 3000)] }),
            planEmergencySpot({
              planItemId: 'i-1-1',
              title: '둘째 장소',
              facilities: [hospital('중간 병원', 2000), hospital('가까운 병원', 500)],
            }),
          ],
        },
      ],
    })

    expect(nearestHospital(data, 1)).toEqual({
      facility: hospital('가까운 병원', 500),
      spotTitle: '둘째 장소',
    })
  })

  it('약국은 더 가까워도 건너뛴다', () => {
    const data = planEmergency({
      days: [
        {
          day: 1,
          spots: [
            planEmergencySpot({
              facilities: [
                planEmergencyFacility({ typeName: '동물약국', distanceMeters: 100 }),
                hospital('병원', 900),
              ],
            }),
          ],
        },
      ],
    })

    expect(nearestHospital(data, 1)?.facility.name).toBe('병원')
  })

  it('거리가 같으면 먼저 들르는 장소의 것이다', () => {
    const data = planEmergency({
      days: [
        {
          day: 1,
          spots: [
            planEmergencySpot({ title: '먼저', facilities: [hospital('갑', 700)] }),
            planEmergencySpot({
              planItemId: 'i-1-1',
              title: '나중',
              facilities: [hospital('을', 700)],
            }),
          ],
        },
      ],
    })

    expect(nearestHospital(data, 1)?.spotTitle).toBe('먼저')
  })

  it('다른 날의 병원은 가까워도 쓰지 않는다', () => {
    const data = planEmergency({
      days: [
        { day: 1, spots: [planEmergencySpot({ facilities: [hospital('첫날', 100)] })] },
        { day: 2, spots: [planEmergencySpot({ facilities: [hospital('둘째 날', 5000)] })] },
      ],
    })

    expect(nearestHospital(data, 2)?.facility.name).toBe('둘째 날')
  })

  it.each([
    ['아직 응답이 없으면', undefined],
    ['그날이 응답에 없으면', planEmergency({ days: [] })],
    ['그날 장소가 없으면', planEmergency({ days: [{ day: 1, spots: [] }] })],
    [
      '약국뿐이면',
      planEmergency({
        days: [
          {
            day: 1,
            spots: [
              planEmergencySpot({
                facilities: [planEmergencyFacility({ typeName: '동물약국' })],
              }),
            ],
          },
        ],
      }),
    ],
  ])('%s null 이다', (_, data) => {
    expect(nearestHospital(data, 1)).toBeNull()
  })
})
