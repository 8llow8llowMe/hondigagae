import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import {
  PlaceCardsEndCard,
  PlaceInsightCard,
  PlaceInsightCardList,
} from '@/features/home/place-insight-card'
import { toRecommendationCards } from '@/lib/insight/recommendation'
import { messages } from '@/lib/messages'
import { recommendations, suitability, suitabilityInsufficient } from '@/test/fixtures/insight'
import { placeSummary } from '@/test/fixtures/place'
import { readSourceWithoutComments } from '@/test/source'
import type { CongestionItem, PlaceSuitabilityResponse } from '@/types/insight'
import type { PlaceSummary } from '@/types/place'

function card(
  data: PlaceSuitabilityResponse = suitability,
  place: PlaceSummary | undefined = placeSummary,
) {
  return renderToStaticMarkup(createElement(PlaceInsightCard, { data, place }))
}

/** 상태 한 줄 — 점 + `동반 여부, 등급, 혼잡` */
function statusOf(markup: string): { classes: string; text: string } {
  const match = /<span class="(text-body-2 mt-1 [^"]*)">([^<]*)<\/span>/.exec(markup)

  return { classes: match?.[1] ?? '', text: match?.[2] ?? '' }
}

const CROWDED: CongestionItem = {
  level: {
    code: 'HIGH',
    name: '혼잡',
    description: '관광객 집중도가 높아 붐빌 것으로 예상됩니다.',
  },
  concentrationRate: 72.4,
}

/*
  사진 → 제목 → `지역, 실내외` → 상태 한 줄. 사진 위에는 아무것도 얹지 않는다 (DESIGN.md §0).
*/
describe('PlaceInsightCard — 순서', () => {
  it('제목 → 메타 → 상태 줄 순서로 선다', () => {
    const markup = card()

    const title = markup.indexOf(suitability.placeTitle)
    const meta = markup.indexOf('제주시 한림읍, 실내')
    const status = markup.indexOf(placeSummary.petAllowanceType.name)

    expect(title).toBeGreaterThan(-1)
    expect(title).toBeLessThan(meta)
    expect(meta).toBeLessThan(status)
  })

  /* 제목 옆에 아무것도 두지 않는다 — 제목 줄이 자기 요소 하나로 끝난다 */
  it('제목은 최대 두 줄이고 옆에 붙는 것이 없다', () => {
    const markup = card()

    expect(markup).toMatch(new RegExp(`line-clamp-2[^"]*">${suitability.placeTitle}</span>`))
  })

  it('장소 상세로 간다', () => {
    expect(card()).toContain(`href="/places/${suitability.placeId}"`)
  })

  /* 전체 주소는 375 에서 두 줄을 먹는다 — 시군구·읍면까지만 */
  it('메타 줄은 짧은 주소와 실내외다', () => {
    const markup = card()

    expect(markup).toContain('제주시 한림읍, 실내')
    expect(markup).not.toContain('용금로')
  })
})

describe('PlaceInsightCard — 동반 여부', () => {
  it('사진 위가 아니라 상태 줄 맨 앞에 점과 글자로 선다', () => {
    const markup = card()
    const status = statusOf(markup)

    expect(status.text.startsWith(placeSummary.petAllowanceType.name)).toBe(true)
    expect(status.classes).toContain('before:rounded-full')
    expect(markup).not.toContain('shadow-md')
    expect(markup).not.toMatch(/class="[^"]*\babsolute\b[^"]*">[^<]+</)
  })

  /* 서버 `name` 이 `정보 없음` 이라 그대로 두면 무엇의 정보가 없는지 말하지 않는다 (#530) */
  it('UNKNOWN 이면 동반 여부를 적지 않는다', () => {
    const markup = card(suitability, {
      ...placeSummary,
      petAllowanceType: { code: 'UNKNOWN', name: '정보 없음', description: null },
    })

    expect(markup).not.toContain('정보 없음')
    expect(statusOf(markup).text).toBe(suitability.suitabilityLevel.name)
  })

  /* 문구가 아니라 code 로 거른다 */
  it('같은 문구라도 code 가 다르면 그린다', () => {
    expect(
      card(suitability, {
        ...placeSummary,
        petAllowanceType: { code: 'NOT_ALLOWED', name: '정보 없음', description: null },
      }),
    ).toContain('정보 없음')
  })

  /* 목록 응답이 비어도 카드는 선다 — 동반 여부와 메타만 빠진다 */
  it('place 가 없으면 제목과 등급만 선다', () => {
    // `card(…, undefined)` 는 기본 인자로 떨어지므로 직접 렌더한다
    const markup = renderToStaticMarkup(
      createElement(PlaceInsightCard, { data: suitability, place: undefined }),
    )

    expect(markup).toContain(suitability.placeTitle)
    expect(markup).not.toContain('제주시')
    expect(statusOf(markup).text).toBe(suitability.suitabilityLevel.name)
  })
})

describe('PlaceInsightCard — 사진', () => {
  it('3:2 면을 사진이 없어도 남긴다', () => {
    expect(card()).toContain('aspect-3/2')
  })

  /* `firstImage` 가 null 이면 카테고리 일러스트 — 장식이라 alt="" */
  it('사진이 없으면 카테고리 일러스트를 쓴다', () => {
    expect(card()).toMatch(/<img src="\/illustrations\/[^"]+" alt=""/)
  })

  /*
    #1358 — 추천 카드 사진은 첫 화면 근처라 LCP 가 된다. 세 장 다 지연 로딩하지 않는다.
    범위를 사진 `<img>` 여는 태그로 좁힌다 — 카드 전체에서 `loading` 을 찾으면 다른 이미지에 속는다.
  */
  it('사진을 지연 로딩하지 않는다 — preload 여부와 무관하다', () => {
    const withPhoto = { ...placeSummary, firstImage: 'https://tong.visitkorea.or.kr/a.jpg' }
    const photoTag = (markup: string) => /<img[^>]*a\.jpg[^>]*>/.exec(markup)?.[0] ?? ''

    const plain = photoTag(card(suitability, withPhoto))
    const eager = photoTag(
      renderToStaticMarkup(
        createElement(PlaceInsightCard, { data: suitability, place: withPhoto, preload: true }),
      ),
    )

    expect(plain).not.toBe('')
    expect(eager).not.toBe('')
    expect(plain).not.toContain('loading="lazy"')
    expect(eager).not.toContain('loading="lazy"')
  })

  it('일러스트도 없으면 이미지 없음 문구를 둔다', () => {
    const markup = card(suitability, {
      ...placeSummary,
      contentType: { code: 'NOPE', name: '?', description: null },
    })

    expect(markup).toContain(messages.place.noImage)
  })
})

/*
  판정은 상태 한 줄이다. 색은 적합 등급을 따라가고 글자가 같은 말을 한다.
*/
describe('PlaceInsightCard — 판정 줄', () => {
  it('등급어는 서버 문구 그대로 · 상자 없는 등급 색 글자다', () => {
    const status = statusOf(card())

    expect(status.text).toContain(suitability.suitabilityLevel.name)
    expect(status.classes).toContain('text-metric-high-700')
    expect(card()).not.toContain('bg-metric-')
  })

  it('낮은 등급은 좋음 색으로 서지 않는다', () => {
    const status = statusOf(
      card({
        ...suitability,
        suitabilityLevel: { ...suitability.suitabilityLevel, code: 'LOW', name: '주의 필요' },
      }),
    )

    expect(status.text).toContain('주의 필요')
    expect(status.classes).toContain('text-metric-low-700')
    expect(status.classes).not.toContain('text-metric-high')
  })

  it('혼잡할 때만 `혼잡` 을 붙인다', () => {
    expect(statusOf(card({ ...suitability, congestion: CROWDED })).text).toMatch(/, 혼잡$/)
    // fixture 의 혼잡도는 UNKNOWN 이다 — 카드는 말하지 않는다
    expect(statusOf(card()).text).not.toContain('혼잡')
  })

  /* 행 시절의 `혼잡도 정보 없음` 배지가 카드에는 없다 */
  it('혼잡도 축 라벨 배지를 그리지 않는다', () => {
    expect(card()).not.toContain(`${messages.common.metricAxisCongestion} </span>`)
  })

  /* 카드는 등급어까지만 말하고 점수는 장소 상세가 말한다 (2026-12-23 시안) */
  it('점수 숫자를 그리지 않고 등급어로 말한다', () => {
    expect(statusOf(card()).text).toContain(suitability.suitabilityLevel.name)
    expect(statusOf(card()).text).not.toContain(String(suitability.score))
  })

  it('점수가 없으면 숫자 없이 등급어만 선다', () => {
    const markup = card(suitabilityInsufficient)

    expect(markup).not.toContain('>/100<')
    expect(markup).not.toMatch(/>0(<|점)/)
    expect(statusOf(markup).text).toContain(suitabilityInsufficient.suitabilityLevel.name)
  })
})

/*
  #1380 — 카드는 그대로이고 **추천 항목이 카드가 받는 모양으로 옮겨져 온다** (`toRecommendationCards`).
  옮긴 값으로 전제 · 정체 · 판정이 모두 서는지 본다 — 목록 응답에만 있던 필드에 기대지 않는다.
*/
describe('PlaceInsightCard — 추천 항목에서 온 카드 (#1380)', () => {
  const [first, second] = toRecommendationCards(recommendations, null)
  if (first === undefined || second === undefined) throw new Error('fixture 는 카드 셋이다')

  const markup = renderToStaticMarkup(createElement(PlaceInsightCard, first))

  it('제목 · 점수 · 등급어가 선다', () => {
    expect(markup).toContain('캠파제주')
    expect(markup).toContain('84')
    expect(markup).toContain(first.data.suitabilityLevel.name)
    expect(markup).toContain('href="/places/212481712381923401"')
  })

  it('사진 · 동반 여부 · 실내외가 선다', () => {
    expect(markup).toContain('<img')
    expect(markup).toContain('동반 가능')
    expect(markup).toContain(messages.home.outdoor)
  })

  /* 실내 여부가 null 이면 모른다 — `실내` · `야외` 어느 쪽도 쓰지 않는다 */
  it('실내 여부를 모르면 메타 줄에 실내외가 없다', () => {
    const unknown = renderToStaticMarkup(createElement(PlaceInsightCard, second))

    expect(unknown).toContain('부분 동반 가능')
    expect(unknown).not.toContain(`, ${messages.home.indoor}<`)
    expect(unknown).not.toContain(`, ${messages.home.outdoor}<`)
  })
})

describe('PlaceCardsEndCard — 끝 카드', () => {
  function end() {
    return renderToStaticMarkup(createElement(PlaceCardsEndCard))
  }

  /*
    **수가 없다** (#1380 · 홈-세부명세 D10-4). 예전 `장소 {n}곳 전체 보기` 의 `{n}` 은 목록 전체
    수였는데(#905 R7), 추천 API 는 그 수를 주지 않는다 — 수를 위해 목록을 따로 부르지 않는다.
  */
  it('수 없이 장소 목록에 간다', () => {
    const markup = end()

    expect(markup).toContain('href="/places"')
    expect(markup).toContain(messages.home.allPlaces)
    expect(messages.home.allPlaces).not.toMatch(/\{n\}|\d/)
  })

  /* 꺾쇠는 문구가 아니라 장식 조각이다 — 줄바꿈 없는 공백으로 앞 낱말에 붙는다 */
  it('꺾쇠는 aria-hidden 조각이고 앞 낱말과 떨어지지 않는다', () => {
    expect(messages.home.allPlaces).not.toContain('›')
    expect(end()).toContain('<span aria-hidden="true">\u00a0›</span>')
  })

  /* 점수를 못 낸 곳은 서버가 추천에서 뺀다 — 셀 것이 없다 (#1380) */
  it('점수를 못 낸 곳의 줄이 없다', () => {
    expect(end()).not.toContain('점수를 내지 못한')
    expect(Object.keys(messages.home)).not.toContain('unscoredInAllPlaces')
  })

  /* L2 항목의 채널은 채움이다 — 테두리를 두르지 않는다 (DESIGN.md §0) */
  it('--band 채움이고 테두리가 없다', () => {
    const markup = end()

    expect(markup).toContain('bg-band')
    expect(markup).not.toMatch(/class="[^"]*\bborder\b/)
  })

  /* 레일에는 칸이 없다 (#1400) — 사진 카드와 같은 폭의 마지막 장이다 */
  it('사진 카드와 같은 폭 토큰이고 그리드 칸을 차지하지 않는다', () => {
    expect(end()).toContain('w-(--home-place-card-w)')
    expect(end()).not.toContain('col-span')
  })
})

/*
  모든 폭에서 가로 레일이다. 카드는 한 벌이다.
*/
describe('PlaceInsightCardList — 틀', () => {
  const markup = renderToStaticMarkup(
    createElement(
      PlaceInsightCardList,
      null,
      createElement(PlaceInsightCard, {
        data: suitability,
        place: placeSummary,
      }),
    ),
  )

  it('1024 미만은 스냅하는 가로 캐러셀이다', () => {
    expect(markup).toContain('snap-x snap-mandatory')
    expect(markup).toContain('overflow-x-auto')
    expect(markup).toContain('snap-start')
  })

  /* 다음 카드가 비쳐 보이는 폭 — 1024+ 도 30% 라 넷째 가장자리가 보인다 (#1400) */
  it('카드 폭은 토큰이다', () => {
    expect(markup).toContain('w-(--home-place-card-w)')
  })

  /* #1404 — 마우스로 잡고 끄는 레일. 끝 흐림은 사진 카드 위에서 이상하게 읽혀 걷었다 */
  it('레일이 끌기 커서를 달고 끝 흐림 마스크는 걸지 않는다', () => {
    expect(markup).toContain('drag-scroll')
    expect(markup).not.toMatch(/scroll-fade-(left|right|both|wide)/)
  })

  /* #1400 — 추천이 10곳이라 1024+ 도 레일이다. 그리드로 두면 네 줄이 된다 */
  it('1024 이상도 그리드로 바뀌지 않는다 — 스크롤 · 스냅을 끄지 않는다', () => {
    expect(markup).not.toContain('lg:grid')
    expect(markup).not.toContain('lg:overflow-visible')
    expect(markup).not.toContain('lg:w-auto')
  })

  /* 넘치는 카드 폭이 조상 `scrollWidth` 로 새면 390 에서 `main` 이 가로로 늘어난다 */
  /* `.scroll-rail` 이 `contain: layout` 을 갖는다(app/globals.css) — 화살표의 기준면이기도 하다 (#1400) */
  it('스크롤러를 .scroll-rail 이 감싼다', () => {
    expect(markup.indexOf('class="scroll-rail"')).toBeGreaterThan(-1)
    expect(markup.indexOf('class="scroll-rail"')).toBeLessThan(markup.indexOf('<ul'))
  })

  it('재조회 중에는 흐리고 aria-busy 를 건다', () => {
    const busy = renderToStaticMarkup(
      createElement(PlaceInsightCardList, { busy: true, children: null }),
    )

    expect(busy).toContain('aria-busy="true"')
    expect(busy).toContain('opacity-55')
    expect(markup).not.toContain('aria-busy')
  })
})

/*
  #1358 — 홈은 **첫 카드에만** `preload` 를 넘긴다. 셋 다 넘기면 캐러셀 둘째 · 셋째(화면 밖)까지
  첫 화면 대역폭을 나눠 쓴다. `home-view.tsx` 는 훅을 써서 렌더할 수 없어 소스로 잠근다.
*/
describe('홈 → 첫 카드 preload (#1358)', () => {
  const HOME = readSourceWithoutComments('src/features/home/home-view.tsx')

  it('PlaceInsightCard 에 preload={index === 0} 을 넘긴다', () => {
    const usage = /<PlaceInsightCard\b[\s\S]*?\/>/.exec(HOME)?.[0] ?? ''

    expect(usage).toContain('preload={index === 0}')
  })
})

const PHOTO = 'http://tong.visitkorea.or.kr/cms/resource/60/2666460_image2_1.jpg'

describe('추천 카드 사진 — 변경 금지면 자르지 않는다 (#1546)', () => {
  it.each([
    ['Type3', 'object-contain'],
    ['Type4', 'object-contain'],
    ['Type1', 'object-cover'],
    [null, 'object-cover'],
  ])('%s 는 %s 로 그린다', (cpyrhtDivCd, expected) => {
    expect(card(suitability, { ...placeSummary, firstImage: PHOTO, cpyrhtDivCd })).toContain(
      expected,
    )
  })

  it('이 칸이 없는 옛 응답이면 지금처럼 칸을 채운다', () => {
    expect(card(suitability, { ...placeSummary, firstImage: PHOTO })).toContain('object-cover')
  })
})
