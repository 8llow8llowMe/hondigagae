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
import type { PlaceWalkSafetyPanelProps } from '@/features/place/place-walk-safety-panel'
import { CONGESTION_DEFAULT_DAYS } from '@/lib/insight/congestion'
import { messages } from '@/lib/messages'
import {
  congestion as congestionFixture,
  suitability as suitabilityFixture,
  walkSafety as walkSafetyFixture,
} from '@/test/fixtures/insight'
import {
  placeDetail,
  placeDetailDelisted,
  placeDetailFromTourApi,
  placeDetailWithoutOptionalSections,
} from '@/test/fixtures/place'
import type { PlaceDetail } from '@/types/place'

/** 판정이 이미 도착한 상태. 판정 분기 자체는 `place-suitability-panel.test.ts` 가 본다 */
const suitability: PlaceSuitabilityPanelProps = {
  data: suitabilityFixture,
  loading: false,
  failed: false,
  onRetry: () => undefined,
  petName: '몽실이',
  authed: true,
}

/** 산책 위험도도 도착한 상태. 분기 자체는 `place-walk-safety-panel.test.ts` 가 본다 */
const walkSafety: PlaceWalkSafetyPanelProps = {
  data: walkSafetyFixture,
  loading: false,
  failed: false,
  onRetry: () => undefined,
  petName: '몽실이',
}

/** 기간 혼잡도도 도착한 상태 (#430). 분기는 `place-congestion-panel.test.ts` 가 본다 */
const congestion: PlaceCongestionPanelProps = {
  data: congestionFixture,
  loading: false,
  failed: false,
  onRetry: () => undefined,
  days: CONGESTION_DEFAULT_DAYS,
  onDaysChange: () => undefined,
}

/** 하단 바의 기본 상태 — 로그인 · 미저장 · 아직 담지 않음 */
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

describe('PlaceDetailSection — 상태 배타성', () => {
  it('로딩 중에는 skeleton 만 보이고 본문이 함께 나오지 않는다', () => {
    const markup = render({ loading: true })

    expect(markup).toContain('animate-pulse')
    expect(markup).not.toContain(placeDetail.title)
    expect(markup).not.toContain(messages.common.retry)
  })

  it('성공 시 장소명과 기본 정보를 렌더한다', () => {
    const markup = render()

    expect(markup).toContain(placeDetail.title)
    expect(markup).toContain('제주특별자치도 제주시 한림읍 용금로 906-107')
    expect(markup).not.toContain(messages.common.retry)
  })
})

/** 이름 아래 결론과 점수. 등급 두 개가 나란히 서면 무엇의 등급인지 알 수 없다 (#652) */
describe('PlaceDetailSection — 첫 줄의 결론과 점수', () => {
  function header(markup: string): string {
    return markup.slice(markup.indexOf('<header'), markup.indexOf('</header>'))
  }

  it('이름 다음에 갈 수 있는지를 말하고, 점수가 무엇의 점수인지 함께 적는다', () => {
    const head = header(render())

    expect(head.indexOf('갈 수 있어요')).toBeGreaterThan(head.indexOf('</h1>'))
    expect(head).toContain(`여행 적합 ${suitabilityFixture.score}점`)
  })

  it('서버 등급 이름은 적합 근거 절에 그대로 남는다', () => {
    expect(render()).toContain(suitabilityFixture.suitabilityLevel.name)
  })
})

describe('PlaceDetailSection — 에러 분기', () => {
  it('데이터 부재(404)에서는 재시도 버튼을 노출하지 않는다', () => {
    const markup = render({ place: null, errorStatus: 404 })

    expect(markup).not.toContain(messages.common.retry)
    expect(markup).toContain(messages.place.backToList)
  })

  it('데이터 부재(404)에서는 서버 resultMessage 를 그대로 노출한다', () => {
    const markup = render({
      place: null,
      errorStatus: 404,
      errorMessage: '존재하지 않는 장소입니다.',
    })

    expect(markup).toContain('존재하지 않는 장소입니다.')
  })

  it('resultMessage 가 문자열이 아니면 기본 문구로 대체한다', () => {
    const markup = render({ place: null, errorStatus: 404, errorMessage: { placeId: '형식 오류' } })

    expect(markup).toContain(messages.place.detailNotFoundTitle)
    expect(markup).not.toContain('[object Object]')
  })

  it('일시 장애(5xx)에서는 재시도 버튼을 노출한다', () => {
    const markup = render({ place: null, errorStatus: 503 })

    expect(markup).toContain(messages.common.retry)
    expect(markup).toContain(messages.place.detailErrorTitle)
  })

  it('무응답(status 0)도 일시 장애로 처리해 재시도를 제공한다', () => {
    expect(render({ place: null, errorStatus: 0 })).toContain(messages.common.retry)
  })

  it('입력 오류(400)에서는 재시도 대신 목록으로 안내한다 — 같은 주소는 다시 불러도 400 이다', () => {
    const markup = render({ place: null, errorStatus: 400 })

    expect(markup).toContain(messages.common.validationErrorTitle)
    expect(markup).toContain(messages.place.backToList)
    expect(markup).not.toContain(messages.common.retry)
  })
})

describe('PlaceDetailSection — nullable 섹션은 숨긴다', () => {
  it('intro / images / overview 가 없으면 해당 묶음이 렌더되지 않는다', () => {
    const markup = render({ place: placeDetailWithoutOptionalSections })

    expect(markup).not.toContain('이용 안내')
    // 소개는 제목 카드 안 문단이라 절 이름이 없다 — 본문 자체가 없는지로 본다
    expect(placeDetailWithoutOptionalSections.overview).toBeNull()
    expect(render()).toContain('제주 자연을 그대로 살린 공간이다.')
    expect(markup).not.toContain('제주 자연을 그대로 살린 공간이다.')
  })

  it('petInfo 가 없어도 반려견 동반 정보 섹션은 숨기지 않는다 (아트보드 04-①)', () => {
    const markup = render({ place: placeDetailWithoutOptionalSections })

    // 동반 여부는 이 서비스의 핵심 질문이다. 섹션이 사라지면 "확인해 봤는데 없더라" 와
    // "확인조차 안 했다" 를 구분할 수 없다 — 대신 없는 것이 무엇인지 드러내고 전화로 안내한다.
    //
    // **이 픽스처는 `petAllowanceType` 이 `PARTIALLY_ALLOWED` 다.** 즉 동반 여부는
    // 등록돼 있고 세부 조건만 없는 상태라, "동반 가능 여부가 등록되지 않았어요" 라고
    // 말하면 제목 옆 배지와 다른 말을 한다. `UNKNOWN` 갈래는 place-pet-info.test.ts 가 잠근다.
    expect(markup).toContain(messages.place.detailSectionPet)
    expect(markup).toContain(placeDetailWithoutOptionalSections.petAllowanceType.description)
    expect(markup).toContain(messages.place.detailPetInfoDetailsMissingText)
    expect(markup).not.toContain(messages.place.detailPetInfoEmptyText)
  })

  it('결합 데이터가 없어도 에러가 아니라 장소명이 그대로 보인다', () => {
    const markup = render({ place: placeDetailWithoutOptionalSections })

    expect(markup).toContain(placeDetailWithoutOptionalSections.title)
    expect(markup).not.toContain(messages.common.retry)
  })

  it('intro 객체는 있지만 내부 값이 전부 없으면 섹션을 만들지 않는다', () => {
    const markup = render({
      place: {
        ...placeDetail,
        intro: {
          infoCenter: null,
          useTime: null,
          open24: null,
          openNow: null,
          restDate: null,
          parking: null,
          chkPet: null,
          chkBabyCarriage: null,
          chkCreditCard: null,
        },
      },
    })

    expect(markup).not.toContain('이용 안내')
  })

  it('주소가 없으면 주소 줄을 렌더하지 않는다', () => {
    const markup = render({ place: { ...placeDetail, addr1: null, addr2: null } })

    expect(markup).not.toContain(messages.place.detailAddress)
  })

  it('홈페이지 원문이 링크로 볼 수 없는 값이면 줄을 렌더하지 않는다', () => {
    const markup = render({ place: { ...placeDetail, homepage: '전화로 문의해 주세요' } })

    expect(markup).not.toContain(messages.place.detailHomepage)
  })

  it('저작권 코드도 출처명도 없으면 출처 줄을 숨긴다', () => {
    const markup = render({ place: { ...placeDetail, cpyrhtDivCd: null, sourceName: null } })

    expect(markup).not.toContain('정보 출처: 한국관광공사')
    expect(markup).not.toContain('정보 출처')
  })

  it('분류가 없으면 분류 줄을 렌더하지 않는다', () => {
    const markup = render({ place: { ...placeDetail, sourceCategory: null } })

    expect(markup).not.toContain(messages.place.detailSourceCategory)
  })
})

describe('PlaceDetailSection — 실내 여부 (#112)', () => {
  it('메타 줄에 실내 낱말을 붙인다', () => {
    expect(render()).toContain(`문화시설, ${messages.place.rowIndoor}`)
  })

  it('야외면 야외라고 쓴다 — 서버 값을 그대로 옮긴다', () => {
    const markup = render({ place: { ...placeDetail, indoor: false } })

    expect(markup).toContain(`문화시설, ${messages.place.rowOutdoor}`)
  })

  it('모르면 "미확인" 이라고 적는다 — 야외라고 단정하지 않는다', () => {
    const markup = render({ place: { ...placeDetail, indoor: null } })

    expect(markup).not.toContain(`문화시설, ${messages.place.rowOutdoor}`)
    // 숨기면 실내 필터에서 이 장소가 왜 사라지는지 설명할 길이 없다 (목록 행과 같은 처리)
    expect(markup).toContain(messages.place.rowIndoorUnknown)
  })

  it('실내 여부를 알면 미확인이라고 적지 않는다', () => {
    expect(render()).not.toContain(messages.place.rowIndoorUnknown)
  })
})

describe('PlaceDetailSection — 분류와 정보 출처 (#112)', () => {
  it('원천이 준 분류를 기본 정보에 낸다 — contentType 으로는 카페·펜션이 갈리지 않는다', () => {
    const markup = render()

    expect(markup).toContain(messages.place.detailSourceCategory)
    expect(markup).toContain('미술관')
  })

  it('저작권 코드가 없는 원천은 sourceName 으로 출처를 밝힌다 — 그전에는 줄이 없었다', () => {
    const markup = render({ place: { ...placeDetail, cpyrhtDivCd: null } })

    expect(markup).toContain('정보 출처: 문화정보원')
  })

  it('저작권 코드가 있으면 기관명과 유형을 쓰고 sourceName 을 겹쳐 쓰지 않는다 (D5-2)', () => {
    // 공공누리 출처 표시 의무는 기관명(한국관광공사)이어야 성립한다 —
    // sourceName 의 "관광정보 API" 로 바꾸면 표기 의무를 만족하지 못한다
    const markup = render({ place: placeDetailFromTourApi })

    expect(markup).toContain('정보 출처: 한국관광공사')
    expect(markup).toContain(messages.place.detailCopyrightType1)
    expect(markup).not.toContain('정보 출처: 관광정보 API')
  })

  it('출처명이 공백뿐이면 줄을 만들지 않는다', () => {
    const markup = render({ place: { ...placeDetail, cpyrhtDivCd: null, sourceName: '   ' } })

    expect(markup).not.toContain('정보 출처')
  })
})

describe('PlaceDetailSection — 서버 문구를 그대로 쓴다', () => {
  it('enum metadata 의 name 을 렌더한다', () => {
    const markup = render()

    expect(markup).toContain(placeDetail.contentType.name)
    expect(markup).toContain(placeDetail.petAllowanceType.name)
    expect(markup).toContain(placeDetail.petInfo?.allowedPetSize.name ?? '')
    // 동반 가능 구역은 배지가 아니라 조건 문장으로 들어간다 — 서버 description 그대로다
    expect(markup).toContain(placeDetail.petInfo?.allowanceScope.description ?? '')
  })

  it('모르는 petAllowanceType code 에서도 화면이 비지 않는다', () => {
    const markup = render({
      place: {
        ...placeDetail,
        petAllowanceType: { code: 'BRAND_NEW_CODE', name: '새 등급', description: null },
      },
    })

    expect(markup).toContain('새 등급')
    expect(markup).toContain(placeDetail.title)
    // 뜻을 모르는 등급을 갈 수 있다고 단정하지 않는다
    expect(markup.slice(0, markup.indexOf('</header>'))).not.toContain('갈 수 있어요')
  })
})

/*
  #530 — 헤더의 동반 배지가 서버 `name` 그대로 `정보 없음` 이라, `중소형견 가능` ·
  `목줄 필요` 옆에서 **무엇의 정보가 없다는 것인지** 말하지 않는 배지가 됐다.
  목록 행 · 홈 행과 같은 처리다 (`place-row.tsx` 의 `PlaceBadges` 주석이 근거다).

  **#1226 이후 머리에는 어떤 code 에서도 동반 배지가 없다** (아래 #1226 describe 가 잠근다).
  여기 남은 것은 `UNKNOWN` 이어도 동반 절이 사라지지 않는다는 것이다.
*/
describe('PlaceDetailSection — 동반 정보 없음 (#530)', () => {
  const unknown: PlaceDetail = {
    ...placeDetail,
    petAllowanceType: { code: 'UNKNOWN', name: '동반 정보 없음', description: null },
  }

  /*
    **동반 조건을 감추는 것이 아니다.** 아래 `반려견 동반` 섹션이 같은 `allowance` 를
    받아 문장으로 말한다 (`place-pet-info.tsx`) — 헤더에서 뺀 것은 배지 한 칸뿐이다.
  */
  it('동반 섹션은 그대로 남는다', () => {
    const markup = render({ place: unknown })

    expect(markup).toContain(messages.place.detailSectionPet)
    expect(markup).toContain(placeDetail.petInfo?.allowedPetSize.description ?? '')
  })
})

/** 머리의 세 줄: 동반 조건 · 시간 · 위치. 자세한 조건은 아래 동반 조건 절이 맡는다 */
describe('PlaceDetailSection — 머리의 사실 세 줄', () => {
  function header(markup: string): string {
    return markup.slice(markup.indexOf('<header'), markup.indexOf('</header>'))
  }

  it('허용 크기와 동반 등급을 서버 이름 그대로 적는다', () => {
    const head = header(render())

    expect(head).toContain(placeDetail.petInfo?.allowedPetSize.name ?? '')
    expect(head).toContain(placeDetail.petAllowanceType.name)
  })

  it('실내 여부를 모르면 머리에서도 미확인이라고 적는다', () => {
    const head = header(render({ place: { ...placeDetail, indoor: null } }))

    expect(head).toContain(messages.place.rowIndoorUnknown)
  })

  it('목줄은 필요할 때만 동반 조건에 선다', () => {
    const petInfo = placeDetail.petInfo
    if (petInfo === null) throw new Error('fixture 에 petInfo 가 있어야 한다')

    const required = render({
      place: { ...placeDetail, petInfo: { ...petInfo, leashRequired: true } },
    })
    const notRequired = render({
      place: { ...placeDetail, petInfo: { ...petInfo, leashRequired: false } },
    })

    expect(required).toContain(messages.place.detailPetLeashRequired)
    expect(notRequired).not.toContain(messages.place.detailPetLeashRequired)
  })
})

describe('PlaceDetailSection — 방문 핵심 줄 (#1226)', () => {
  function header(markup: string): string {
    return markup.slice(markup.indexOf('<header'), markup.indexOf('</header>'))
  }

  it('제목 머리 안에 전화 · 길찾기를 세운다', () => {
    const head = header(render({ place: { ...placeDetail, tel: '064-710-6043' } }))

    expect(head).toContain('tel:0647106043')
    expect(head).toContain(messages.map.directions)
  })

  /*
    동반 정보가 비면 절이 `방문 전 전화로 확인해 주세요` 라고 말한다. 예전에는 그 아래 `{tel} 전화`
    링크가 따로 서서 핵심 줄과 같은 카드에 번호가 두 번 섰다. 이제 전화는 핵심 줄 · 방문 정보 카드
    두 곳뿐이다.
  */
  it('동반 정보가 비어도 전화 링크는 핵심 줄 · 방문 정보 두 곳뿐이다', () => {
    const markup = render({ place: { ...placeDetail, petInfo: null, tel: '064-710-6043' } })

    expect(markup.match(/href="tel:0647106043"/g)).toHaveLength(2)
  })

  it('판정이 없으면 운영시간 원문 첫 줄을 쓴다', () => {
    const intro = placeDetail.intro
    if (intro === null) throw new Error('fixture 에 intro 가 있어야 한다')

    const head = header(
      render({
        place: {
          ...placeDetail,
          intro: { ...intro, openNow: null, open24: false, useTime: '상시 개방' },
        },
      }),
    )

    expect(head).toContain('상시 개방')
  })
})

describe('PlaceDetailSection — 분류 낱말뿐인 소개는 그리지 않는다 (#1226 · #1216)', () => {
  /* 소개가 없는 장소와 **같은 마크업**이어야 한다 — 낱말 하나짜리 절이 남지 않는다 */
  it('개요가 분류명과 같으면 소개가 없는 장소와 같다', () => {
    const word = render({ place: { ...placeDetail, overview: placeDetail.contentType.name } })

    expect(word).toBe(render({ place: { ...placeDetail, overview: null } }))
  })

  it('원천 분류와 같아도 같다', () => {
    const place = { ...placeDetail, sourceCategory: '박물관' }

    expect(render({ place: { ...place, overview: '박물관' } })).toBe(
      render({ place: { ...place, overview: null } }),
    )
  })

  it('분류 낱말이 섞인 문장은 그대로 그린다', () => {
    expect(render({ place: { ...placeDetail, overview: '바다를 낀 관광지' } })).toContain(
      '바다를 낀 관광지',
    )
  })
})

describe('PlaceDetailSection — 외부 원문 처리', () => {
  it('개요의 br 태그를 개행으로 바꿔 평문으로 렌더한다', () => {
    const markup = render()

    expect(markup).toContain('제주 자연을 그대로 살린 공간이다.')
    expect(markup).not.toContain('&lt;br&gt;')
  })

  it('홈페이지 anchor 원문에서 href 만 뽑아 새 탭 링크로 만든다', () => {
    const markup = render()

    expect(markup).toContain('href="https://www.visitjeju.net/kr"')
    expect(markup).toContain('rel="noopener noreferrer"')
  })

  it('javascript 스킴 홈페이지는 링크로 만들지 않는다', () => {
    const markup = render({
      place: { ...placeDetail, homepage: '<a href="javascript:alert(1)">클릭</a>' },
    })

    expect(markup).not.toContain('javascript:alert(1)')
    expect(markup).not.toContain(messages.place.detailHomepage)
  })

  it('사진이 없으면 카테고리 일러스트로 자리를 채운다 (DESIGN.md §7-3)', () => {
    // fixture 의 contentType 은 CULTURE — 일러스트 자산이 있는 코드다
    const markup = render({ place: { ...placeDetail, images: [], firstImage: null } })

    expect(markup).toContain('/illustrations/place-culture.webp')
    // 없애려던 것은 자리가 아니라 **회색 벽**이었다. 그것은 여전히 그리지 않는다
    expect(markup).not.toContain(messages.place.noImage)
    // 일러스트는 한국관광공사가 준 사진이 아니다 — 사진 출처를 달지 않는다
    expect(markup).not.toContain(messages.place.photoSource)
    expect(markup).toContain(placeDetail.title)
  })

  it('사진이 있으면 갤러리 바로 아래에 사진 출처를 붙인다', () => {
    const markup = render()

    expect(markup).toContain(messages.place.photoSource)
  })

  /* 첫 장은 대표 사진이 이미 쓴다 — 구획을 그리면 제목 아래에 사진 없이 출처만 남는다 (#1537) */
  describe('사진 장수', () => {
    const photo = (id: number) => ({
      originImgUrl: `https://tong.visitkorea.or.kr/cms/resource/mock/count-${id}.jpg`,
      imgName: `사진 ${id}`,
    })
    const renderPhotos = (count: number, overview: string | null) =>
      render({
        place: {
          ...placeDetail,
          overview,
          firstImage: null,
          images: Array.from({ length: count }, (_, index) => ({
            ...placeDetail.images[0]!,
            ...photo(index + 1),
          })),
        },
      })
    const HEADING_ID = 'id="place-overview-heading"'
    const creditCount = (markup: string) => markup.split(messages.place.photoSource).length - 1

    it('한 장이고 소개가 없으면 사진 구획이 없고 출처는 한 번 남는다', () => {
      const markup = renderPhotos(1, null)

      expect(markup).not.toContain(HEADING_ID)
      expect(creditCount(markup)).toBe(1)
    })

    it('한 장이고 소개가 있으면 출처가 소개보다 앞, 대표 사진 아래에 선다', () => {
      const markup = renderPhotos(1, '바다를 보며 걷는 길입니다.')

      expect(markup).toContain(HEADING_ID)
      expect(creditCount(markup)).toBe(1)
      expect(markup.indexOf(messages.place.photoSource)).toBeLessThan(markup.indexOf(HEADING_ID))
    })

    it('두 장이면 사진 구획이 서고 출처는 그 안에 한 번만 적는다', () => {
      const markup = renderPhotos(2, null)

      expect(markup).toContain(HEADING_ID)
      expect(creditCount(markup)).toBe(1)
      expect(markup.indexOf(messages.place.photoSource)).toBeGreaterThan(markup.indexOf(HEADING_ID))
    })
  })

  it('전폭 히어로를 쓰지 않는다 — 표시 폭에 상한이 있다', () => {
    const markup = render()

    // 웹에서는 옆칸 340 을 뺀 본문 열 안에 선다
    expect(markup).toContain('content-container')
    expect(markup).toContain('lg:grid-cols-[1fr_340px]')
  })
})

describe('PlaceDetailSection — 모바일 하단 바의 바닥 오프셋', () => {
  /**
   * #1369 부터 이 화면에는 탭바가 없다 (`hidesTabBar`). 예전에는 바가 탭바 위(`bottom-16`)에 떠서
   * 둘이 겹쳐 쌓여 화면의 17% 를 가렸다. 이제 모든 폭에서 바닥에 붙고 홈 인디케이터를 비킨다.
   * 범위를 바의 여는 태그로 좁힌다 — 마크업 전체의 `bottom-16` 은 다른 요소에 속는다.
   */
  it('바닥에 붙고 안전영역을 비킨다 — 탭바 높이만큼 뜨지 않는다', () => {
    const markup = render()
    const at = markup.indexOf('sticky bottom-0')
    const tag = markup.slice(markup.lastIndexOf('<', at), markup.indexOf('>', at) + 1)

    expect(at).toBeGreaterThan(-1)
    expect(tag).toContain('pb-safe')
    expect(tag).toContain('md:hidden')
    expect(markup).not.toContain('bottom-16')
  })
})

describe('원천에서 사라진 장소 — 안내를 먼저 보여 준다 (#146)', () => {
  it('delisted 면 제목·설명이 함께 나온다', () => {
    const markup = render({ place: placeDetailDelisted })

    expect(markup).toContain(messages.place.detailDelistedTitle)
    expect(markup).toContain(messages.place.detailDelistedDescription)
  })

  it('delisted 여도 상세 정보는 그대로 남는다 — 200 응답이라 빈 화면이 아니다', () => {
    const markup = render({ place: placeDetailDelisted })

    expect(markup).toContain(placeDetailDelisted.title)
    expect(markup).toContain(messages.place.detailSectionVisit)
  })

  it('평소에는 안내가 없다', () => {
    expect(render()).not.toContain(messages.place.detailDelistedTitle)
  })

  it('404 는 이 경로가 아니다 — 없는 장소는 빈 화면으로 간다', () => {
    const markup = render({ place: null, errorStatus: 404 })

    expect(markup).not.toContain(messages.place.detailDelistedTitle)
    expect(markup).toContain(messages.place.detailNotFoundDescription)
  })
})

/**
 * DOM 순서가 곧 모바일 순서다. 웹에서는 grid 가 산책 · 혼잡도를 오른쪽 340 열로 보낸다.
 * 폭마다 트리를 나누면 스크린리더가 같은 내용을 두 번 읽는다.
 */
describe('PlaceDetailSection — 섹션 순서', () => {
  const HEADINGS = [
    messages.place.detailSectionOverview,
    messages.place.detailSectionPet,
    `여행 적합 ${suitabilityFixture.score}점인가요`,
    messages.place.detailSectionVisit,
    messages.place.detailWalkSafetyLabel,
    messages.place.detailCongestionTitle,
  ]

  it('소개 → 동반 조건 → 적합 이유 → 방문 정보 → 산책 → 혼잡도 순이다', () => {
    const titles = [...render().matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map((match) => match[1] ?? '')

    expect(titles).toHaveLength(HEADINGS.length)
    HEADINGS.forEach((heading, index) => expect(titles[index]).toContain(heading))
  })

  it('갈 수 있는지는 모든 절보다 먼저 온다', () => {
    const markup = render()

    expect(markup.indexOf('갈 수 있어요')).toBeGreaterThan(-1)
    expect(markup.indexOf('갈 수 있어요')).toBeLessThan(markup.indexOf('<h2'))
  })

  it('좌표가 있으면 머리에 길찾기가 하나 선다 (#14)', () => {
    expect(render().match(new RegExp(`${messages.map.directions}</a>`, 'g'))).toHaveLength(1)
  })

  it('좌표가 없으면 지도도 길찾기도 없다', () => {
    const markup = render({ place: { ...placeDetail, lat: null, lng: null } })

    expect(markup).not.toContain(messages.map.directions)
    expect(markup).toContain(messages.place.detailSectionVisit)
  })
})

/*
  방문 정보 = 기본 정보 + 이용 안내 (#935 · 제안 A). 운영시간과 휴무일이 한 목록에
  서고, 같은 번호가 전화·문의처로 두 번 서지 않는다.
*/
describe('PlaceDetailSection — 방문 정보', () => {
  it('휴무일은 운영시간과 같은 목록, 이용 안내 묶음보다 앞이다', () => {
    const markup = render({
      place: { ...placeDetail, intro: { ...placeDetail.intro!, restDate: '매주 월요일' } },
    })
    const useTime = markup.indexOf(messages.place.detailUseTime)
    const restDate = markup.indexOf(messages.place.detailRestDate)

    expect(useTime).toBeGreaterThan(-1)
    expect(restDate).toBeGreaterThan(useTime)
    const intro = markup.indexOf('이용 안내')
    if (intro > -1) expect(restDate).toBeLessThan(intro)
  })

  it('문의처가 전화와 같은 번호면 한 번만 선다', () => {
    const markup = render({
      place: {
        ...placeDetail,
        tel: '064-772-3701',
        intro: { ...placeDetail.intro!, infoCenter: '064)772-3701' },
      },
    })

    expect(markup).not.toContain(messages.place.detailInfoCenter)
  })

  it('문의처에 번호 말고 더 적혀 있으면 남긴다', () => {
    const markup = render({
      place: {
        ...placeDetail,
        tel: '064-772-3701',
        intro: { ...placeDetail.intro!, infoCenter: '관리사무소 064-772-3701' },
      },
    })

    expect(markup).toContain(messages.place.detailInfoCenter)
    expect(markup).toContain('관리사무소 064-772-3701')
  })

  /* 휴무일만 있고 편의 항목이 비면 제목만 남은 빈 묶음이 된다 */
  it('편의 항목이 전부 비면 이용 안내 묶음을 만들지 않는다 — 휴무일은 위로 올라갔다', () => {
    const markup = render({
      place: {
        ...placeDetail,
        tel: '064-772-3701',
        intro: {
          ...placeDetail.intro!,
          restDate: '연중무휴',
          parking: null,
          chkBabyCarriage: null,
          chkCreditCard: null,
          infoCenter: '064-772-3701',
        },
      },
    })

    expect(markup).toContain('연중무휴')
    expect(markup).not.toContain('이용 안내')
  })
})

/*
  **#294.** 영업 상태는 `운영시간` 원문 **위**에 서는 판정값이다.

  **`openNow: null` 을 드러내지 않는 것이 이 묶음의 요점이다.** 긴급 시설은 같은 `null` 을
  점선 배지("영업 여부 확인 필요")로 드러내지만, 그 화면에는 원문조차 없는 곳이 있어 "모름"
  이 정보였다. 장소는 원문이 항상 함께 있어 정보가 아니다 — dev 실측 2026-09-08 로 장소
  200곳의 `openNow` 가 전부 `null` 이라, 드러냈다면 131곳 전부가 그 배지 하나만 달았다.
*/
describe('PlaceDetailSection — 영업 상태 (#294)', () => {
  function withIntro(overrides: Partial<NonNullable<PlaceDetail['intro']>>) {
    return render({
      place: {
        ...placeDetail,
        intro: { ...placeDetail.intro!, ...overrides },
      },
    })
  }

  it('openNow 가 true 면 영업 중을 쓴다', () => {
    const markup = withIntro({ open24: false, openNow: true })

    expect(markup).toContain(messages.place.detailOpenNow)
    expect(markup).not.toContain(messages.place.detailOpenClosed)
  })

  it('openNow 가 false 면 영업 시간 아님을 쓴다', () => {
    const markup = withIntro({ open24: false, openNow: false })

    expect(markup).toContain(messages.place.detailOpenClosed)
    expect(markup).not.toContain(messages.place.detailOpenNow)
  })

  /*
    #1160 — `openNow` 는 참/거짓뿐이라 개점 전과 마감 후를 가르지 못한다. "영업 종료" 는 09:29 에
    `10:00~18:00` 인 곳을 "오늘은 끝났다" 로 읽혔다. 끝·마감을 말하는 낱말이 돌아오면 걸린다.
  */
  it('openNow false 문구는 시점을 말하지 않는다 — 개점 전에도 맞아야 한다', () => {
    for (const word of ['종료', '마감', '끝']) {
      expect(messages.place.detailOpenClosed).not.toContain(word)
      expect(messages.emergency.statusClosed).not.toContain(word)
    }
  })

  /*
    24시간인 곳에 "지금 영업 중" 은 동어반복이고 "영업 시간 아님" 은 모순이다. 그 모순이 실제로
    오므로(긴급 시설 dev 응답의 청사약국 — `10:00~24:00` 인데 `open24: true`/`openNow: false`)
    화면은 `24시간` 하나만 말한다.
  */
  it('open24 면 openNow 가 어긋나도 24시간만 쓴다', () => {
    const markup = withIntro({ open24: true, openNow: false })

    expect(markup).toContain(messages.place.detailOpen24)
    expect(markup).not.toContain(messages.place.detailOpenClosed)
    expect(markup).not.toContain(messages.place.detailOpenNow)
  })

  it('open24 이고 openNow 가 null 이어도 24시간을 쓴다', () => {
    expect(withIntro({ open24: true, openNow: null })).toContain(messages.place.detailOpen24)
  })

  /* 이 갈래가 회귀하면 dev 의 모든 장소에 쓸모없는 배지가 붙는다 */
  it('openNow 가 null 이면 배지를 아예 그리지 않는다', () => {
    const markup = withIntro({ open24: false, openNow: null })

    expect(markup).not.toContain(messages.place.detailOpenNow)
    expect(markup).not.toContain(messages.place.detailOpenClosed)
    expect(markup).not.toContain(messages.place.detailOpen24)
  })

  it('open24 가 null 이어도 같다 — false 와 구분해 다루지 않는다', () => {
    const markup = withIntro({ open24: null, openNow: null })

    expect(markup).not.toContain(messages.place.detailOpen24)
  })

  /* 판정값은 원문을 대체하지 않는다 — 위계를 가르는 것이지 감추는 것이 아니다 */
  it('어느 갈래에서도 운영시간 원문이 남는다', () => {
    const useTime = placeDetail.intro!.useTime!

    expect(withIntro({ open24: false, openNow: true })).toContain(useTime)
    expect(withIntro({ open24: false, openNow: false })).toContain(useTime)
    expect(withIntro({ open24: true, openNow: false })).toContain(useTime)
    expect(withIntro({ open24: false, openNow: null })).toContain(useTime)
  })

  /*
    `useTime` 이 없으면 `운영시간` 행 자체가 사라지는 기존 동작을 그대로 둔다.
    근거 없이 판정만 오는 갈래는 계약상 없다 (`types/place.ts` 의 `openNow` 주석).
  */
  it('운영시간 원문이 없으면 행이 사라져 판정값도 함께 사라진다', () => {
    const markup = withIntro({ useTime: null, open24: false, openNow: true })

    expect(markup).not.toContain(messages.place.detailUseTime)
    expect(markup).not.toContain(messages.place.detailOpenNow)
  })
})

describe('PlaceDetailSection — 표면', () => {
  it('카드 테두리도 그림자도 쓰지 않는다 — 여백과 제목이 절을 가른다', () => {
    const markup = render()

    expect(markup).not.toContain('md:rounded-lg md:border')
    expect(markup).not.toContain('shadow-')
    expect(markup).not.toContain('bg-band h-2')
  })

  it('담기 버튼은 폭마다 하나만 보인다 — 모바일은 바닥, 태블릿부터는 머리', () => {
    const markup = render()

    expect(markup.split(`>${messages.plan.addToPlanAction}</button>`)).toHaveLength(3)
    expect(markup).toContain('hidden pt-6 md:block')
    expect(markup).toMatch(/sticky bottom-0[^"]*md:hidden/)
  })

  it('원천에서 사라진 안내는 이름보다 먼저 온다', () => {
    const markup = render({ place: placeDetailDelisted })

    expect(markup.indexOf(messages.place.detailDelistedTitle)).toBeLessThan(markup.indexOf('<h1'))
  })

  it('로딩 골격도 같은 두 열이다', () => {
    const columns = 'lg:grid-cols-[1fr_340px]'

    expect(render()).toContain(columns)
    expect(render({ loading: true, place: null })).toContain(columns)
  })
})

describe('PlaceDetailSection — 반려견은 야외만 되는 곳 (#1513)', () => {
  it('위치 줄과 동반 절이 같은 근거로 말한다', () => {
    const markup = render({
      place: {
        ...placeDetail,
        indoor: false,
        petInfo: null,
        petRestriction: '야외만 반려동물 동반 가능',
      },
    })

    expect(markup).toContain(`${placeDetail.contentType.name}, ${messages.place.petOutdoorOnly}`)
    expect(markup).toContain('야외만 반려동물 동반 가능')
    expect(markup).not.toContain(`${placeDetail.contentType.name}, ${messages.place.rowOutdoor}`)
  })

  it('원래 야외인 곳은 제한사항이 null 이든 필드가 없든 마크업이 같다', () => {
    const outdoor = { ...placeDetail, indoor: false }

    expect(render({ place: { ...outdoor, petRestriction: null } })).toBe(render({ place: outdoor }))
    expect(render({ place: outdoor })).toContain(
      `${placeDetail.contentType.name}, ${messages.place.rowOutdoor}`,
    )
  })
})

describe('PlaceDetailSection — 변경 금지 사진 (#1544)', () => {
  const SRC = 'http://tong.visitkorea.or.kr/cms/resource/01/'
  const photo = (id: number, cpyrhtDivCd: string | null) => ({
    originImgUrl: `${SRC}${id}.jpg`,
    smallImageUrl: null,
    imgName: null,
    cpyrhtDivCd,
  })
  const fits = (place: Partial<PlaceDetail>) =>
    (render({ place: { ...placeDetail, ...place } }).match(/<img[^>]*>/g) ?? []).map((tag) =>
      tag.includes('object-contain') ? 'whole' : 'fill',
    )

  it('장소가 아니라 그 사진의 값으로 정한다', () => {
    const images = [photo(1, 'Type1'), photo(2, 'Type3'), photo(3, null)]

    expect(fits({ cpyrhtDivCd: 'Type3', images })).toEqual(['fill', 'whole', 'fill'])
  })

  it.each([
    ['Type3', 'whole'],
    ['Type4', 'whole'],
    ['Type1', 'fill'],
    [null, 'fill'],
  ])('사진 목록이 비어 대표 사진을 쓰면 장소의 값(%s)을 쓴다', (cpyrhtDivCd, expected) => {
    expect(fits({ images: [], firstImage: `${SRC}1.jpg`, cpyrhtDivCd })).toEqual([expected])
  })
})
