import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import {
  RegionalWeatherSection,
  RegionalWeatherSkeleton,
} from '@/features/home/regional-weather-section'
import { mockRegionalWeather } from '@/lib/api/mock/insight-data'
import { messages } from '@/lib/messages'
import type { RegionalWeatherResponse } from '@/types/insight'

function render(data: RegionalWeatherResponse | null, loading = false) {
  return renderToStaticMarkup(createElement(RegionalWeatherSection, { data, loading }))
}

/** 추천이 있는 날. mock 점수는 `72 · 86 · 64 · 78` 이라 **단독 1위**다 */
const GOOD_DAY = mockRegionalWeather(false)
/** 특보 경보로 추천이 없는 날 */
const BAD_DAY = mockRegionalWeather(true)

/**
 * 2026-09-15 dev 실측 — 점수 있는 권역이 전부 100 인 날 (#638).
 *
 * **드문 날이 아니다.** 날씨만 보는 점수라 섬 전체가 맑으면 다섯이 같은 값으로 나온다.
 * `한라산권`(예보 없음)은 mock 그대로 null 이라 셈에서 빠진다.
 */
const TIED_DAY: RegionalWeatherResponse = {
  ...GOOD_DAY,
  regions: GOOD_DAY.regions.map((region) =>
    region.weatherScore === null ? region : { ...region, weatherScore: 100 },
  ),
}

/** 최고점이 둘뿐인 날 — 전부 동점과 갈래가 다르다 */
const TWO_TIED_DAY: RegionalWeatherResponse = {
  ...GOOD_DAY,
  regions: GOOD_DAY.regions.map((region, index) =>
    region.weatherScore === null ? region : { ...region, weatherScore: index < 2 ? 100 : 60 },
  ),
}

describe('RegionalWeatherSection — 추천', () => {
  it('추천 권역과 이유를 서버 문장 그대로 쓴다', () => {
    const markup = render(GOOD_DAY)

    expect(markup).toContain('서귀포권')
    expect(markup).toContain(GOOD_DAY.recommendationReasons[0] as string)
  })

  /*
    적합도는 0점, 산책은 위험이라고 말하는 같은 서비스가 여기서만 "여기 가세요" 라고 하면
    안 된다. 서버가 경보일 때 recommendedRegion 을 null 로 주는 이유이고, 화면이 대체
    권역을 지어내면 그 설계가 무너진다.
  */
  it('추천이 없는 날에 권역을 지어내지 않는다', () => {
    const markup = render(BAD_DAY)

    expect(markup).toContain(messages.home.regionNone)
    expect(markup).not.toContain(messages.home.regionRecommended.replace('{name}', ''))
  })

  it('추천이 없어도 비교표는 그대로 보여 준다 — 여전히 정보다', () => {
    const markup = render(BAD_DAY)

    expect(markup).toContain('제주시권')
    expect(markup).toContain('한라산권')
  })
})

/*
  **#905 R2 — 추천이 없는 이유를 한 줄 말한다.** `regionNone` 한 줄만 있으면 바로 아래 표에
  점수 배지가 그대로 서 있어 "점수는 있는데 추천할 곳이 없다" 는 모순처럼 읽혔다.
*/
describe('RegionalWeatherSection — 추천 없음 사유 (#905 R2)', () => {
  /** 어느 권역도 예보를 못 받은 날 — 서버가 추천을 비우는 첫째 경우다 */
  const NO_FORECAST_DAY: RegionalWeatherResponse = {
    ...BAD_DAY,
    weatherWarning: null,
    // 예보를 못 받은 권역은 점수뿐 아니라 날씨 값도 전부 null 이다 (`RegionWeatherItem` 주석)
    regions: BAD_DAY.regions.map((region) => ({
      ...region,
      weatherScore: null,
      temperature: null,
      humidity: null,
      skyState: null,
      precipitationType: null,
    })),
  }

  it('경보로 추천이 빈 날은 경보를 사유로 든다', () => {
    const markup = render(BAD_DAY)

    expect(markup).toContain(messages.home.regionNoneWarning)
    expect(markup).not.toContain(messages.home.regionNoneForecast)
  })

  /*
    #1065. 경보 사유는 **한 줄**이다. 예전 앞 문장(`기상특보 경보가 발효 중이라 권역을 추천하지
    않아요`)은 바로 위 `regionNone` 과 최상단 띠가 이미 말한다. 남는 것은 "표를 참고로 읽어라"
    뿐이고, 그것이 #905 R2 의 모순(점수는 있는데 추천이 없다)을 푼다.
  */
  it('경보 사유는 참고용이라는 한 줄만 남긴다 (#1065)', () => {
    const markup = render(BAD_DAY)

    expect(messages.home.regionNoneWarning).toContain('참고용')
    expect(markup).not.toContain('권역을 추천하지 않아요')
  })

  it('예보를 못 받아 추천이 빈 날은 예보를 사유로 든다', () => {
    const markup = render(NO_FORECAST_DAY)

    expect(markup).toContain(messages.home.regionNoneForecast)
    expect(markup).not.toContain(messages.home.regionNoneWarning)
  })

  /*
    주의보가 떠 있는데 예보까지 못 받은 날. 추천이 빈 이유는 예보이고, `weatherWarning` 이
    null 이 아니라는 것만 보고 "경보가 발효 중" 이라고 말하면 거짓이 된다.
  */
  it('특보가 있어도 점수 있는 권역이 없으면 예보를 사유로 든다', () => {
    const warning = BAD_DAY.weatherWarning
    if (warning === null) throw new Error('mock 경보 날에 특보가 있어야 한다')

    const markup = render({
      ...NO_FORECAST_DAY,
      weatherWarning: {
        ...warning,
        level: { code: 'ADVISORY', name: '주의보', description: '주의가 필요한 단계입니다.' },
      },
    })

    expect(markup).toContain(messages.home.regionNoneForecast)
    expect(markup).not.toContain(messages.home.regionNoneWarning)
  })

  /* 추천이 없는 날은 `regionNone` 이 제목이고 사유가 그 아래 선다 */
  it('사유는 추천 없음 제목 아래 보조 글줄이다', () => {
    const markup = render(BAD_DAY)
    const headingEnd = markup.indexOf('</h2>')
    const reason = markup.indexOf(
      `<p class="text-body-2 text-fg-muted break-keep">${messages.home.regionNoneWarning}`,
    )

    expect(markup.slice(0, headingEnd)).toContain(messages.home.regionNone)
    expect(reason).toBeGreaterThan(headingEnd)
    expect(reason).toBeLessThan(markup.indexOf('<ul'))
  })

  it('추천이 있는 날에는 사유를 내지 않는다', () => {
    const markup = render(GOOD_DAY)

    expect(markup).not.toContain(messages.home.regionNoneWarning)
    expect(markup).not.toContain(messages.home.regionNoneForecast)
  })
})

describe('RegionalWeatherSection — 비교표', () => {
  it('다섯 권역을 모두 남긴다', () => {
    const markup = render(GOOD_DAY)

    for (const name of ['제주시권', '서귀포권', '동부권', '서부권', '한라산권']) {
      expect(markup).toContain(name)
    }
  })

  /*
    예보를 못 받은 권역을 목록에서 지우면 사용자는 그 권역이 조회되지 않았다는 것조차
    모른 채 "비교 대상이 넷" 이라고 읽는다. 0 으로 채우면 "나쁘다" 로 읽는다.
  */
  it('예보를 못 받은 권역은 0 이 아니라 "예보 없음" 이다', () => {
    const markup = render(GOOD_DAY)

    expect(markup).toContain(messages.home.regionScoreUnavailable)
    expect(markup).toContain('한라산권')
  })

  /*
    **#342 에서 하단 보조 문구를 걷었다.** 표 아래 한 줄은 배지를 다 읽은 뒤에야 닿아서,
    무엇의 100인지 모르는 채로 다섯 칸을 훑게 된다. 점수의 뜻은 이제 제목 옆 ⓘ 가,
    만점도 ⓘ 가 말한다 (#638 → #1065).
  */
  it('보조 문구를 표 아래로 되돌리지 않는다', () => {
    const markup = render(GOOD_DAY)

    expect(markup).not.toContain('날씨만 본 점수')
    expect(markup).not.toContain(messages.home.regionScoreInfo)
  })
})

/*
  **#638 — 무엇의 100인지 화면이 말한다.** 2026-09-15 실측에서 다섯 배지가 전부 `100`
  이었는데 만점도 단위도 어디에도 없었다. 같은 화면의 장소 적합도는 `90 /100` 으로 쓰고
  있어서, 권역 배지만 축이 다른 값처럼 보였다.
*/
describe('RegionalWeatherSection — 점수 라벨 (#638 → #1065)', () => {
  /*
    #1065. 점수의 뜻과 만점은 제목 옆 ⓘ 가 말한다. `InfoTip` 은 열렸을 때만 내용을 그리므로
    첫 렌더에는 **트리거만** 선다.
  */
  it('제목 아래 상시 캡션을 두지 않고 제목 옆에 ⓘ 를 둔다', () => {
    const markup = render(GOOD_DAY)
    const headingEnd = markup.indexOf('</h2>', markup.indexOf('id="region-heading"'))
    const tip = markup.indexOf(`aria-label="${messages.home.regionScoreInfoLabel}"`)

    expect(markup).not.toContain('100점 만점')
    expect(messages.home.regionScoreInfo).toContain('100점 만점')
    expect(tip).toBeGreaterThan(headingEnd)
    expect(tip).toBeLessThan(markup.indexOf('<ul'))
  })

  it('ⓘ 버튼 이름이 제목(섹션 이름)에 섞이지 않는다', () => {
    const markup = render(GOOD_DAY)
    const start = markup.indexOf('id="region-heading"')
    const heading = markup.slice(start, markup.indexOf('</h2>', start))

    // 제목은 서버가 고른 답이다 — `…이 가장 나아요`
    expect(heading).toContain(messages.home.regionRecommended.replace('{name}', '서귀포권'))
    expect(heading).not.toContain('<button')
    expect(markup).toContain(`<ul aria-label="${messages.home.regionHeading}"`)
  })

  it('점수 옆에 단위가 선다', () => {
    const markup = render(GOOD_DAY)

    expect(cellOf(markup, '서귀포권')).toContain(
      `>${messages.home.regionScorePoint.replace('{score}', '86')}</span>`,
    )
  })

  /*
    예보를 못 받은 권역은 `0/100` 이 아니라 `예보 없음` 이다 — 모르는 것과 나쁜 것은 다르다.
    그 권역의 칸만 본다.
  */
  it('예보 없는 권역에 점수를 붙이지 않는다', () => {
    const cell = cellOf(render(GOOD_DAY), '한라산권')

    expect(cell).toContain(messages.home.regionScoreUnavailable)
    expect(cell).not.toMatch(/\d점/)
  })

  /* 스켈레톤은 제목도 ⓘ 도 없는 표면이다 — 로딩 중에 물음표만 먼저 뜨면 안 된다 */
  it('로딩 중에는 ⓘ 를 내지 않는다', () => {
    expect(render(null, true)).not.toContain(messages.home.regionScoreInfoLabel)
  })
})

/*
  **#638 — 동점이면 1위를 단정하지 않는다.** 실측에서 배지 다섯이 전부 `100` 인데 문장은
  "오늘은 제주시권이 가장 나아요" 였다. 바로 아래 표가 그 말을 받쳐 주지 못하면 사용자는
  자기가 표를 잘못 읽었다고 생각한다.
*/
describe('RegionalWeatherSection — 동점 문장 (#638)', () => {
  it('점수 있는 권역이 전부 동점이면 한 곳을 고르지 않는다', () => {
    const markup = render(TIED_DAY)

    expect(markup).toContain(messages.home.regionTiedAll)
    expect(markup).not.toContain('가장 나아요')
  })

  /*
    #1380 — 동점은 "어디든 좋다" 가 아니라 "고를 차이가 없다" 다. 다섯 권역이 모두 강수 90% 로 같은
    점수인 날에도 `좋아요` 가 나가 바로 아래 근거(`야외 일정에 영향`)와 부딪쳤다(ux-review §3-4).
  */
  it('전부 동점이면 좋다고 하지 않고 차이가 없다고 한다', () => {
    expect(messages.home.regionTiedAll).toBe('권역별 차이가 없어요')
    expect(render(TIED_DAY)).not.toContain('좋아요')
  })

  it('두 곳만 동점이면 그 이름들을 세운다', () => {
    const markup = render(TWO_TIED_DAY)

    expect(markup).toContain(messages.home.regionTied.replace('{names}', '서귀포권 · 제주시권'))
    expect(markup).not.toContain('가장 나아요')
  })

  /* 서버가 고른 권역을 지우지 않고 앞세운다 — 동점 문장이 바꾸는 것은 "어디가" 뿐이다 */
  it('서버 추천 권역이 동점 문장의 첫 자리다', () => {
    const markup = render(TWO_TIED_DAY)

    expect(markup).toContain('오늘은 서귀포권 · 제주시권이')
  })

  /* 근거 문장은 "왜 좋은가" 라 동점이든 아니든 그대로 붙는다 */
  it('동점이어도 서버 근거 문장을 그대로 붙인다', () => {
    expect(render(TIED_DAY)).toContain(TIED_DAY.recommendationReasons[0] as string)
  })

  it('단독 1위는 현행 문장 그대로다', () => {
    const markup = render(GOOD_DAY)

    expect(markup).toContain(messages.home.regionRecommended.replace('{name}', '서귀포권'))
    expect(markup).not.toContain(messages.home.regionTiedAll)
  })

  /*
    서버가 추천을 내지 않은 날에 동점을 세어 "어디든 좋아요" 라고 말하면, 서버가 막아 둔
    문을 화면이 다시 여는 것이 된다. mock 의 경보 날은 점수가 전부 갈려 있지만 여기서는
    **점수를 전부 같게 만들어** 계산이 돌지 않는다는 것을 직접 잡는다.
  */
  it('추천이 없는 날에는 동점을 세지 않는다', () => {
    const markup = render({
      ...BAD_DAY,
      regions: BAD_DAY.regions.map((region) =>
        region.weatherScore === null ? region : { ...region, weatherScore: 100 },
      ),
    })

    expect(markup).toContain(messages.home.regionNone)
    expect(markup).not.toContain(messages.home.regionTiedAll)
  })
})

/*
  **#342.** 값 넷이 한 줄로 흐르던 것을 아이콘 / 숫자 두 줄 / 배지 세 자리로 갈랐고,
  아이콘에 날씨 전용 색(`--weather-*`)을 줬다. 등급 색(`--metric-*`)과 다른 축이다.
*/
describe('RegionalWeatherSection — 날씨 아이콘 (#342)', () => {
  it('맑은 권역의 아이콘에 해 색을 준다', () => {
    expect(render(GOOD_DAY)).toContain('text-weather-sun')
  })

  it('비 오는 권역의 아이콘에 비 색을 준다', () => {
    const markup = render(GOOD_DAY)

    expect(markup).toContain('text-weather-rain')
    expect(markup).toContain('비')
  })

  /*
    등급 색을 날씨에 전용하지 않는다 — 두 축이 섞이면 점수와 날씨가 같은 것으로 읽힌다.

    **마크업 전체에서 금지할 수는 없다** — 같은 행의 점수 배지는 등급 색을 쓰는 것이
    맞다. 아이콘 래퍼(`inline-flex shrink-0 items-center …`)만 본다.
  */
  it('아이콘 래퍼에 등급 색을 쓰지 않는다', () => {
    const markup = render(GOOD_DAY)
    const wrappers = [...markup.matchAll(/class="inline-flex shrink-0 items-center([^"]*)"/g)].map(
      (match) => match[1] ?? '',
    )

    expect(wrappers.length).toBeGreaterThan(0)
    expect(wrappers.filter((classes) => classes.includes('metric'))).toEqual([])
  })

  /* §9 "24px 기본". 16px 인라인이던 것을 키웠다 */
  it('아이콘이 24px 이다', () => {
    expect(render(GOOD_DAY)).toContain('width="24"')
  })

  /* 아이콘은 장식이고 의미는 sr-only 낱말이 진다 — 색을 줘도 이 구조는 그대로다 */
  it('색을 줘도 sr-only 낱말을 남긴다', () => {
    const markup = render(GOOD_DAY)

    expect(markup).toContain('sr-only')
    expect(markup).toContain('맑음')
  })

  /* 값이 없는 권역(`한라산권`)에 아이콘 · 기온 · 강수를 지어내지 않는다 */
  it('값이 없는 권역에 날씨 값을 만들지 않는다', () => {
    const cell = cellOf(render(GOOD_DAY), '한라산권')

    expect(cell).not.toContain('<svg')
    expect(cell).not.toContain('℃')
    expect(cell).not.toContain('강수')
  })
})

/*
  권역은 서로 견주라고 있는 표다. 모든 폭에서 한 권역이 한 줄이고 다섯 줄이 한눈에 선다 —
  가로로 넘기거나 접지 않는다. 넓은 화면에서는 `왜 이렇게 봤나요` 와 반씩 선다.
*/
describe('RegionalWeatherSection — 모든 폭에서 한 권역 한 줄', () => {
  it('점수 높은 순으로 다섯 줄이 선다', () => {
    const markup = render(GOOD_DAY)
    const names = ['서귀포권', '서부권', '제주시권', '동부권', '한라산권']
    const at = names.map((name) => markup.indexOf(`>${name}<`))

    expect(markup.split('<li').length - 1).toBe(5)
    expect(at.every((index) => index > -1)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  it('동점 날에도 접거나 숨기지 않는다', () => {
    const markup = render(TIED_DAY)

    expect(markup.split('<li').length - 1).toBe(5)
    expect(markup).not.toContain('hidden md:block')
    expect(markup).not.toContain('aria-controls')
  })

  it('가로로 넘기는 레일이 아니다', () => {
    expect(render(GOOD_DAY)).not.toContain('overflow-x-auto')
  })

  /* 위는 서버가 고른 답과 이유이고 아래는 그 답을 견주는 근거다 */
  it('서버 근거 문장이 표보다 앞이다', () => {
    const markup = render(GOOD_DAY)
    const reason = markup.indexOf(GOOD_DAY.recommendationReasons[0] as string)

    expect(reason).toBeGreaterThan(-1)
    expect(reason).toBeLessThan(markup.indexOf('<ul'))
  })
})

describe('RegionalWeatherSection — 상태', () => {
  it('조회 실패는 섹션을 통째로 숨긴다', () => {
    expect(render(null)).toBe('')
  })

  it('로딩 중에는 skeleton 만 보인다', () => {
    const markup = render(null, true)

    expect(markup).toContain('animate-pulse')
    expect(markup).not.toContain('서귀포권')
  })

  /*
    **#349.** 예전에는 이 섹션이 제목 옆에 특보 배지를 그렸고, 그것이 모바일의 유일한 특보
    표시를 겸했다. 페이지 최상단 `WeatherWarningStrip` 하나로 모으면서 여기서 걷었다 —
    세 섹션의 `weatherWarning` 은 백엔드 단일 지점에서 온 같은 값이라 갈릴 수 없다.
  */
  /*
    **낱말 `경보` 로 잡지 않는다** (#905 R2). 추천 없음 사유가 "기상특보 경보가 발효 중" 이라고
    말하게 되면서 그 낱말은 이 섹션에 정당하게 선다. 배지가 쓰던 것은 특보 **종류** 이름이다.
  */
  it('특보가 있어도 배지를 그리지 않는다', () => {
    const warning = BAD_DAY.weatherWarning

    expect(warning).not.toBeNull()
    expect(render(BAD_DAY)).not.toContain(warning?.type.name as string)
  })
})

/*
  **#206 → #352 → #1068.** 표가 온도를 숫자만 그려 `27.0℃` 가 최고인지 최저인지 알 수 없었고
  (#206), 최저를 버리고 있었다(#352). 두 값이 `최고`·`최저` 두 줄로 섰는데, #1068 에서
  `24–31℃` 한 줄로 합쳤다 — 범위의 순서(낮은 값 → 높은 값)가 두 라벨이 하던 일을 한다.
  갈래 전체는 `lib/insight/region-cell.test.ts` 가 갖고, 여기서는 칸에 실제로 서는지만 본다.
*/
describe('RegionalWeatherSection — 기온 한 줄 (#206 · #352 → #1068)', () => {
  /* mock 은 최저 24.0 · 최고 31.0 — #1067 표기라 `.0` 을 뗀다 */
  it('최저와 최고를 한 줄 범위로 쓴다', () => {
    const markup = render(GOOD_DAY)

    expect(markup).toContain('24–31℃')
    expect(markup).not.toContain('31.0℃')
  })

  it('두 값이 다 오면 최고·최저 라벨을 붙이지 않는다', () => {
    const markup = render(GOOD_DAY)

    expect(markup).not.toContain(`${messages.home.regionTempPrefix} `)
    expect(markup).not.toContain(`${messages.home.regionMinTempPrefix} `)
  })

  /* 한쪽만 오면 범위를 못 만든다 — 접두 없이 `31℃` 만 두면 #206 이 되살아난다 */
  it('최저가 없으면 최고임을 밝히고 강수는 그대로 남는다', () => {
    const markup = render({
      ...GOOD_DAY,
      regions: GOOD_DAY.regions.map((region) => ({ ...region, minTemperature: null })),
    })

    expect(markup).toContain(`${messages.home.regionTempPrefix} 31℃`)
    expect(markup).toContain('강수 10%')
  })

  /* 기온 → 강수 순서다. 하늘 아이콘이 기온 줄 머리에 선다 */
  it('기온 줄이 강수 줄보다 앞에 선다', () => {
    const markup = render(GOOD_DAY)

    expect(markup.indexOf('24–31℃')).toBeGreaterThan(-1)
    expect(markup.indexOf('강수 ')).toBeGreaterThan(markup.indexOf('24–31℃'))
  })

  /*
    다 없으면 감싼 `<span>` 자체를 내지 않는다 — 빈 flex 항목을 남기면 칸의 `gap-2` 가 그
    자리에도 붙는다 (#342 가 두 값일 때 잡아 둔 갈래).
  */
  it('날씨 값이 다 없으면 감싼 자리도 내지 않는다', () => {
    const markup = render({
      ...GOOD_DAY,
      regions: GOOD_DAY.regions.map((region) => ({
        ...region,
        skyState: null,
        precipitationType: null,
        minTemperature: null,
        maxTemperature: null,
        maxPrecipitationProbability: null,
      })),
    })

    expect(markup).not.toContain('<svg aria-hidden="true" class="text-weather')
    expect(markup).not.toContain('℃')
    expect(markup).not.toContain('강수 ')
  })
})

/** 줄 하나의 마크업 — `<li` 부터 `</li>` 까지 */
function cellOf(markup: string, name: string): string {
  const at = markup.search(new RegExp(`>${name}(<)`))
  const start = markup.lastIndexOf('<li', at)

  return markup.slice(start, markup.indexOf('</li>', at))
}

/*
  점수는 숫자(`86점`)와 막대(길이 = 점수, 색 = 등급) 두 갈래로 선다 (#1068).
*/
describe('RegionalWeatherSection — 점수 시각화 (#1068)', () => {
  /* GOOD_DAY: 서귀포권 86(높음) · 서부권 78 · 제주시권 72 · 동부권 64(보통) */
  it('막대 길이가 점수다', () => {
    const cell = cellOf(render(GOOD_DAY), '서귀포권')

    expect(cell).toContain('86점')
    expect(cell).toContain('width:86%')
  })

  /* `SuitabilityLevel.from` 경계와 같다 — 80 이상 높음 · 60 이상 보통 · 그 아래 낮음 */
  it('막대 색은 등급 면이고 80 / 60 에서 갈린다', () => {
    const markup = render(GOOD_DAY)

    expect(cellOf(markup, '서귀포권')).toContain('bg-metric-high-500')
    expect(cellOf(markup, '동부권')).toContain('bg-metric-mid-500')
    // 경보 날 mock 은 전부 60 미만이다
    expect(cellOf(render(BAD_DAY), '서귀포권')).toContain('bg-metric-low-500')
  })

  /* 막대는 옆 숫자의 그림이다 — 보조기기에 점수가 두 번 읽히지 않는다 */
  it('막대는 보조기기에 읽히지 않는다', () => {
    const cell = cellOf(render(GOOD_DAY), '서귀포권')

    expect(cell).toMatch(/<span aria-hidden="true" class="bg-border[^"]*"><span/)
  })

  /* 모르는 것과 나쁜 것은 다르다 — 0점은 빈 막대가 서고, 예보 없음은 막대 대신 낱말이 선다 */
  it('예보 없는 권역은 막대 없이 예보 없음이다', () => {
    const cell = cellOf(render(GOOD_DAY), '한라산권')

    expect(cell).toContain(messages.home.regionScoreUnavailable)
    expect(cell).not.toContain('width:')
    expect(cell).not.toContain('bg-metric-')
  })

  it('0점은 예보 없음이 아니라 빈 막대다', () => {
    const markup = render({
      ...GOOD_DAY,
      regions: GOOD_DAY.regions.map((region) =>
        region.region.name === '동부권' ? { ...region, weatherScore: 0 } : region,
      ),
    })
    const cell = cellOf(markup, '동부권')

    expect(cell).toContain('0점')
    expect(cell).toContain('width:0%')
    expect(cell).not.toContain(messages.home.regionScoreUnavailable)
  })

  it('강수는 낱말과 함께 적는다', () => {
    expect(cellOf(render(GOOD_DAY), '서귀포권')).toContain('강수 10%')
  })

  /* 날씨 아이콘이 기온 앞에 선다 */
  it('날씨 아이콘이 기온 줄 머리에 24px 로 선다', () => {
    const cell = cellOf(render(GOOD_DAY), '서귀포권')
    const icon = cell.indexOf('width="24"')

    expect(icon).toBeGreaterThan(-1)
    expect(cell.indexOf('24–31℃')).toBeGreaterThan(icon)
  })
})

/*
 **#1068 — 추천 표시.** 서버가 추천을 낸 날 제목이 그 권역을 말하고, 낭독기에는 그 줄에도 표시가 선다.
 */
describe('RegionalWeatherSection — 추천 표시 (#1068)', () => {
  const mark = ` ${messages.home.regionRecommendedMark}</span>`

  it('서버 추천 권역 줄에만 붙는다', () => {
    const markup = render(GOOD_DAY)

    expect(cellOf(markup, '서귀포권')).toContain(`<span class="sr-only">`)
    expect(cellOf(markup, '서귀포권')).toContain(mark)
    for (const name of ['제주시권', '동부권', '서부권', '한라산권']) {
      expect(cellOf(markup, name)).not.toContain(mark)
    }
  })

  /* 경보 날 — 서버가 막아 둔 문을 줄 표시가 다시 열지 않는다 */
  it('추천이 없는 날에는 어느 줄에도 없다', () => {
    expect(render(BAD_DAY)).not.toContain(mark)
  })

  /* 동점 날 제목은 한 곳을 단정하지 않는다 (#638) — 줄도 고르지 않는다 */
  it('최고점이 동점인 날에는 어느 줄에도 없다', () => {
    expect(render(TIED_DAY)).not.toContain(mark)
    expect(render(TWO_TIED_DAY)).not.toContain(mark)
  })
})

describe('RegionalWeatherSkeleton — 높이 (#963 → #1068)', () => {
  it('다섯 줄 자리를 h-72 로 잡아 둔다', () => {
    const markup = renderToStaticMarkup(createElement(RegionalWeatherSkeleton))

    expect(markup).toContain('h-72 w-full')
    expect(markup).toContain('animate-pulse')
  })
})
