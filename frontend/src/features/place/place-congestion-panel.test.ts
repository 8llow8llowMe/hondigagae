import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import {
  PlaceCongestionPanel,
  type PlaceCongestionPanelProps,
} from '@/features/place/place-congestion-panel'
import { CONGESTION_DAYS, CONGESTION_DEFAULT_DAYS } from '@/lib/insight/congestion'
import { messages } from '@/lib/messages'
import { congestion, congestionAllUnknown } from '@/test/fixtures/insight'

function render(overrides: Partial<PlaceCongestionPanelProps> = {}) {
  const props: PlaceCongestionPanelProps = {
    data: congestion,
    loading: false,
    failed: false,
    onRetry: () => undefined,
    // 화면의 기본값과 같다 — 기본이 7일이던 시절의 습관으로 두면 테스트만 다른 화면을 본다
    days: CONGESTION_DEFAULT_DAYS,
    onDaysChange: () => undefined,
    ...overrides,
  }

  return renderToStaticMarkup(createElement(PlaceCongestionPanel, props))
}

/*
  이 카드의 배지와 장소 상세 이름 옆 배지가 390 실측에서 문구·폭·색까지 같았다 — 같은
  화면에 선 `보통` 둘이 다른 축이었다 (#652 · 진단 D-2).
*/
describe('PlaceCongestionPanel — 혼잡도 축만 말한다 (#652)', () => {
  /* 축은 혼잡도 하나다 — 적합도 라벨이 이 카드에 새어 들어오면 축이 다시 섞인다 */
  it('이 카드에 적합도 라벨이 새어 들어오지 않는다', () => {
    expect(render()).not.toContain(`>${messages.common.metricAxisSuitability} </span>`)
  })

  /*
    막대가 글자로 말하는 것은 그대로다 — 축 라벨은 배지에만 붙는다.

    **`not.toContain('sr-only">혼잡도')` 로 재지 않는다.** `sr-only` 의 첫 텍스트는 언제나
    날짜라 그 단언은 구조상 참일 수밖에 없다(뮤테이션으로 확인: 막대의 `level.name` 을
    바꿔도 통과했다). 실제 문구를 통째로 잰다.
  */
  it('막대의 sr-only 문구를 바꾸지 않는다', () => {
    const markup = render()

    expect(markup).toContain('9월 4일 금요일 정보 없음')
    expect(markup).not.toContain(`정보 없음${messages.common.metricAxisCongestion}`)
  })
})

describe('PlaceCongestionPanel — 상태 배타성', () => {
  /* 제목은 어느 상태에서나 선다 — 카드가 통째로 사라지면 자리가 흔들린다 */
  it('조회 중에도 제목은 두고 본문만 스켈레톤이다', () => {
    const markup = render({ data: null, loading: true })

    expect(markup).toContain(messages.place.detailCongestionTitle)
    expect(markup).not.toContain('9월 5일(토)')
    expect(markup).not.toContain(messages.place.detailCongestionErrorTitle)
  })

  /*
    **이 카드만 덮는다.** 판정 둘과 기본 정보는 그대로 쓸모가 있다 — 적합도 패널이 화면
    전체를 에러로 덮지 않는 것과 같은 판단이다.
  */
  it('조회가 실패하면 그 자리에서 재시도를 준다', () => {
    const markup = render({ data: null, failed: true })

    expect(markup).toContain(messages.place.detailCongestionErrorTitle)
    expect(markup).toContain(messages.common.retry)
  })
})

describe('PlaceCongestionPanel — 서버가 고른 날', () => {
  /*
    규칙(`UNKNOWN` 제외 최저 집중률, 동률이면 이른 날짜)은 BE `CongestionSnapshot` 한
    곳이다. FE 가 다시 고르면 같은 기간에 다른 날을 추천하게 된다 — fixture 의 최저는
    `2026-09-05`(21.4)이고 화면이 그 날을 그대로 말해야 한다.
  */
  it('leastCrowded 의 날짜를 그대로 쓴다', () => {
    const markup = render()

    expect(markup).toContain('9월 5일(토)')
    // 달력에서도 그 날 하나만 잉크 면으로 선다
    expect(markup.match(/bg-fg text-fg-inverse/g)).toHaveLength(1)
    // 집중률은 정수로 읽는다 (#651)
    expect(markup).toContain(`${messages.place.detailCongestionRateLabel} 21`)
  })

  /* 등급 문구는 서버 `name` 이다. FE 가 한국어 매핑 테이블을 만들지 않는다 */
  it('등급은 서버 name 을 그대로 쓴다', () => {
    expect(render()).toContain('한산')
  })

  /*
    **`null` 이면 자리를 만들지 않는다.** 아는 날이 하나도 없다는 뜻이라, 비워 둔 자리는
    "한산한 날이 없다" 로 읽힌다. 대신 자료가 없다는 사실을 말한다.
  */
  it('leastCrowded 가 null 이면 그 줄 대신 빈 상태를 말한다', () => {
    const markup = render({ data: congestionAllUnknown })

    expect(markup).not.toContain(messages.place.detailCongestionRateLabel)
    expect(markup).toContain(messages.place.detailCongestionEmptyTitle)
  })

  /* 404 가 아니라 빈 상태다 — 장소는 있고 연결된 통계가 없다. 재시도할 것이 없다 */
  it('빈 상태에 재시도를 달지 않는다', () => {
    const markup = render({ data: congestionAllUnknown })

    expect(markup).not.toContain(messages.common.retry)
  })

  /* 전부 모르는 날이면 펼칠 이유가 없다 — 30일도 같은 빈 답이다 */
  it('빈 상태에는 펼치기를 두지 않는다', () => {
    expect(render({ data: congestionAllUnknown })).not.toContain(
      messages.place.detailCongestionExpand,
    )
  })
})

/**
 * 자료가 하나도 없을 때 **차트를 그리지 않는다** (#731).
 *
 * #670 은 차트를 남기고 veil 로 덮었고, #708 이 그 위 문구에 불투명 면을 줬다. 390 실측에서
 * 그 조합이 **"아직 안 그려진 차트"** 로 읽혔다 — 점선 30칸 · 정상 갈래와 같은 색의 날짜 축
 * 30개 · 볼 것이 없는데 살아 있는 가로 스크롤(`scrollWidth` 1254 / `clientWidth` 358).
 * 그리지 않으면 그 넷이 한꺼번에 사라진다.
 */
describe('PlaceCongestionPanel — 자료가 없으면 차트를 그리지 않는다 (#731)', () => {
  const empty = () => render({ data: congestionAllUnknown })

  /*
    **레일·막대·점선 격자·날짜 축을 통째로 내지 않는다.** 칸이 하나라도 남으면 그 자리가
    다시 "덜 그려진 그래프" 가 된다.
  */
  it('칸도 점선 격자도 남기지 않는다', () => {
    const markup = empty()

    expect(markup).not.toContain('<li ')
    expect(markup).not.toContain('grid-cols-7')
  })

  /*
    **날짜 축이 사라진다.** "자료가 없다" 고 말하면서 날짜만 또렷하던 모순이 이 갈래의
    결함 중 하나였다. 픽스처 7일의 날짜가 하나도 남지 않았는지 본다.
  */
  it('날짜 축을 남기지 않는다', () => {
    const markup = empty()

    // `9월 4일 금요일 …` 같은 sr-only 줄도, 축의 `4금` 도 없다
    expect(markup).not.toContain('9월 4일')
    expect(markup).not.toContain('정보 없음')
  })

  /*
    **볼 것이 없는데 구르지 않는다.** 스크롤 컨테이너와 레일이 만들어지는 수단 자체를 잰다 —
    화살표(`ScrollRailArrows`)는 스크롤 여지를 잰 뒤에만 그려 서버 렌더에는 정상 갈래에서도
    나오지 않으므로, 라벨 부재로 재면 언제나 참인 공허한 단언이 된다.
  */
  it('스크롤 컨테이너도 레일도 만들지 않는다', () => {
    const markup = empty()

    expect(markup).not.toContain('overflow-x-auto')
    expect(markup).not.toContain('scroll-rail')
  })

  /*
    **가릴 것이 없으면 덮개도 없다** — veil(`absolute inset-0` + `bg-bg/70`)과 그것을 앉히던
    `aria-hidden` 차트가 함께 사라졌다. 이 단언이 깨지면 #670 의 구조가 되돌아온 것이다.
  */
  it('veil 도 aria-hidden 도 남지 않는다', () => {
    const markup = empty()

    expect(markup).not.toContain('absolute inset-0')
    expect(markup).not.toContain('bg-bg/70')
    expect(markup).not.toContain('aria-hidden')
    // 갱신이 아니라 진입 시점의 정적 콘텐츠다
    expect(markup).not.toContain('role="status"')
  })

  /*
    **자료 0건인데 기간을 제시하지 않는다.** 머리의 `9.1 – 9.7` 이 남으면 카드가 "이 기간을
    재어 봤다" 고 말하는데 본문은 "잰 것이 없다" 고 말한다.
  */
  it('카드 머리의 기간 표기를 내리지만 제목은 남긴다', () => {
    const markup = empty()

    expect(markup).not.toContain(messages.place.detailCongestionRangeAction)
    expect(markup).toContain(messages.place.detailCongestionTitle)
  })

  /*
    이 갈래는 점선의 **뜻**이 아니라 **이 장소에 자료가 없다**는 사실을 말한다. 점선이
    없어졌으니 그 설명도 설 자리가 없다.
  */
  it('점선 설명도 예측 범위도 내지 않는다', () => {
    const markup = empty()

    expect(markup).not.toContain(messages.place.detailCongestionUnknownNote)
    expect(markup).not.toContain(messages.place.detailCongestionExtendedNote)
    expect(markup).not.toContain(messages.place.detailCongestionLegend)
    expect(markup).not.toContain(messages.place.detailCongestionRangeAction)
  })

  /* 문구 키를 새로 만들지도, 같은 말을 두 번 내지도 않는다 */
  it('빈 상태 문구를 한 번만 낸다', () => {
    const markup = empty()

    expect(markup.split(messages.place.detailCongestionEmptyTitle)).toHaveLength(2)
    expect(markup.split(messages.place.detailCongestionEmptyDescription)).toHaveLength(2)
  })

  /*
    **재시도는 여전히 없다.** 404 가 아니라 빈 상태이고, 눌러도 같은 빈 답이 온다. 30일도
    같은 빈 답이라 펼치기도 내밀지 않는다 (#670 의 결정을 그대로 지킨다).
  */
  it('재시도도 기간 토글도 두지 않는다', () => {
    const markup = empty()

    expect(markup).not.toContain('<button')
    expect(markup).not.toContain(messages.common.retry)
    expect(markup).not.toContain(messages.place.detailCongestionErrorTitle)
    expect(markup).not.toContain(messages.place.detailCongestionExpand)
    expect(markup).not.toContain(messages.place.detailCongestionCollapse)
  })

  /*
    **대안 링크는 기존 장소 검색 경로다.** 상세 응답에 `sigunguCode` 가 없어 같은 시군구로
    좁힐 수 없으므로 `/places` 를 기본 필터 그대로 연다 — 없는 라우트를 만들지 않는다.
  */
  it('다른 장소로 가는 길을 하나 준다', () => {
    const markup = empty()

    expect(markup).toContain('href="/places"')
    expect(markup).toContain(messages.place.detailCongestionEmptyAction)
  })

  /*
    서버가 날짜 목록 자체를 비워 보내는 갈래도 같은 화면이다 — 예전에는 높이 0 짜리 veil 을
    피하려 문구만 따로 세우는 갈래가 하나 더 있었는데, 차트를 안 그리면서 그 구분이 없어졌다.
  */
  it('날짜 목록이 비어도 같은 블록 하나다', () => {
    const markup = render({ data: { ...congestionAllUnknown, dailyCongestions: [] } })

    expect(markup).toContain(messages.place.detailCongestionEmptyTitle)
    expect(markup).toContain(messages.place.detailCongestionEmptyDescription)
    expect(markup).toContain('href="/places"')
  })
})

/**
 * **정상 갈래(일부만 `null`)가 회귀하지 않는다** (#731).
 *
 * 이 변경의 가장 위험한 지점이다. 경계는 `hasUnknown` 이 아니라 `leastCrowded === null`
 * 이고(`isCongestionEmpty`), 아는 날이 하루라도 있으면 그 날이 답이다 — 답이 있는 카드에서
 * 차트를 지우면 서비스가 할 말을 스스로 가린다. 픽스처 7일 중 `2026-09-04` 하루가
 * `UNKNOWN` 이라 이 갈래가 실제로 섞인 기간이다.
 */
describe('PlaceCongestionPanel — 일부만 모르는 날은 그대로 둔다 (#731)', () => {
  it('달력에 날짜가 모두 선다', () => {
    const markup = render()

    expect(markup.match(/<li /g)).toHaveLength(7)
    expect(markup).toContain('9월 4일 금요일 정보 없음')
    // 2026-09-01 은 화요일이다. 요일 줄이 일요일부터라 셋째 칸에서 시작한다
    expect(markup).toContain('grid-column-start:3')
  })

  it('문장 · 설명 · 기간 전환 · 예측 범위가 살아 있다', () => {
    const markup = render()

    expect(markup).toContain('9월 5일(토)')
    expect(markup).toContain(messages.place.detailCongestionUnknownNote)
    expect(markup).toContain(messages.place.detailCongestionCollapse)
    expect(markup).toContain(messages.place.detailCongestionRangeAction)
  })

  it('빈 상태 문구와 대안 링크가 새어 들어오지 않는다', () => {
    const markup = render()

    expect(markup).not.toContain(messages.place.detailCongestionEmptyTitle)
    expect(markup).not.toContain(messages.place.detailCongestionEmptyDescription)
    expect(markup).not.toContain(messages.place.detailCongestionEmptyAction)
    expect(markup).not.toContain('href="/places"')
  })
})

/** 빈 상태도 면을 만들지 않고 본문 글과 같은 왼쪽 선에 선다 (#731) */
describe('PlaceCongestionPanel — 빈 상태 블록 (#731)', () => {
  it('면도 테두리도 그림자도 만들지 않고 왼쪽에서 시작한다', () => {
    const markup = render({ data: congestionAllUnknown })

    expect(markup).not.toContain('bg-band ')
    expect(markup).not.toContain('border-border-strong')
    expect(markup).not.toContain('shadow-')
    expect(markup).not.toContain('text-center')
    expect(markup).toContain('items-start')
  })
})

describe('PlaceCongestionPanel — UNKNOWN 날짜', () => {
  /*
    **걸러내지 않는다.** 빠뜨리면 날짜 축에 구멍이 생겨 그 날이 "한산한 날" 로 읽힌다 —
    서버가 데이터 없는 날짜를 목록에 남겨 보내는 이유와 같다. fixture 의 `2026-09-04` 는
    가운데에 있다.
  */
  it('모르는 날도 자리를 지킨다', () => {
    const markup = render()

    // 기간이 7일이면 막대도 7개다 — 모르는 날을 빼면 6개가 된다
    expect(markup.match(/<li /g)).toHaveLength(7)
    // 등급 이름은 서버 `name` 그대로다. 색·높이는 스크린리더에 아무 말도 하지 못한다
    expect(markup).toContain('9월 4일 금요일 정보 없음')
  })

  it('모르는 날은 속이 빈 점이고 그 뜻을 글로 적는다', () => {
    const markup = render()

    expect(markup.match(/border-border-strong border/g)).toHaveLength(1)
    expect(markup).toContain(messages.place.detailCongestionUnknownNote)
  })

  /* 모르는 날이 없으면 점선의 뜻을 설명할 이유도 없다 */
  it('모르는 날이 없으면 점선 설명을 내지 않는다', () => {
    const allKnown = {
      ...congestion,
      dailyCongestions: congestion.dailyCongestions.filter(
        (item) => item.concentrationRate !== null,
      ),
    }
    const markup = render({ data: allKnown })

    expect(markup).not.toContain(messages.place.detailCongestionUnknownNote)
    expect(markup).toContain(messages.place.detailCongestionLegend)
  })
})

describe('PlaceCongestionPanel — 기간', () => {
  /*
    **기본이 30일이다** (#603). 7일은 좁히는 쪽 선택지로 남는다 — 이 카드의 값은 "언제
    갈까" 에 멀리까지 답하는 것이고, 폭으로 기본값을 가를 수 없는 이유는
    `CONGESTION_DEFAULT_DAYS` 주석에 있다.
  */
  it('기본은 30일이고 7일로 좁힐 수 있다', () => {
    expect(render()).toContain(messages.place.detailCongestionCollapse)
    expect(render({ days: CONGESTION_DAYS.week })).toContain(messages.place.detailCongestionExpand)
  })

  it('30일에서는 되돌리는 버튼을 준다', () => {
    expect(render()).toContain(messages.place.detailCongestionCollapse)
  })

  it('예측 범위는 달력 아래 버튼으로 연다', () => {
    const markup = render()

    expect(markup).toContain('aria-haspopup="dialog"')
    expect(markup).toContain(messages.place.detailCongestionRangeAction)
    expect(markup).not.toContain(messages.place.detailCongestionExtendedNote)
  })

  /* 예측이 닿는 범위의 이야기라 펼친 기간과 무관하다 — 토글마다 제목 줄이 흔들리지 않게 */
  it('7일 보기에서도 같은 버튼이 선다', () => {
    expect(render({ days: CONGESTION_DAYS.week })).toContain(
      messages.place.detailCongestionRangeAction,
    )
  })

  it('로딩 · 실패에는 예측 범위 버튼을 내지 않는다', () => {
    const label = messages.place.detailCongestionRangeAction

    expect(render({ data: null, loading: true })).not.toContain(label)
    expect(render({ data: null, failed: true })).not.toContain(label)
  })

  /* 달력이라 30일도 한 화면에 들어온다. 가로로 구르는 영역이 없으니 넘칠 것도 없다 */
  it('30일에도 가로로 구르지 않는다', () => {
    expect(render()).not.toContain('overflow-x-auto')
    expect(render({ days: CONGESTION_DAYS.week })).not.toContain('overflow-x-auto')
  })
})

describe('PlaceCongestionPanel — 달력 점 (#603)', () => {
  /*
    **등급 색을 쓰지 않는다.** 붐비는 날은 위험한 날이 아니라 사람 많은 날이라
    `--metric-critical-*`(산책 위험 전용)이 맞지 않는다 — DESIGN.md §2-3 의 "`LOW` 에
    danger 를 쓰지 않는다" 와 같은 규칙이다.
  */
  it('붐비는 날에 위험 색을 쓰지 않는다', () => {
    expect(render()).not.toContain('bg-metric-critical-500')
  })

  /*
    **선택 표시가 둘이면 어느 쪽이 답인지 흐려진다.** 진한 파랑이 그 역할을 가져가면서
    트랙의 `--brand-500` 테두리와 날짜의 `--brand-700` 을 걷었다.
  */
  it('예전 선택 표시(브랜드 테두리·초록 날짜)를 남기지 않는다', () => {
    const markup = render()

    expect(markup).not.toContain('outline-brand-500')
    expect(markup).not.toContain('text-brand-700')
  })

  /*
    이 카드에서 실제로 비교를 해 주는 것은 막대 **높이**인데 높이는 스크린리더에 아무것도
    전하지 못한다. 등급 이름만 읽으면 같은 `혼잡` 안의 68 과 92 가 한 낱말로 뭉개진다.
  */
  it('보조기기에 등급 이름과 집중률을 함께 읽어 준다', () => {
    const markup = render()

    // 눈으로 보는 값과 갈리지 않게 **정수**로 읽는다 (#651) — 71.8 → 72
    expect(markup).toContain(`${messages.place.detailCongestionRateLabel} 72`)
  })
})

/**
 * 집중률 표현 (#651 · 진단 D-3).
 *
 * `57.77` 은 높은 값인지 낮은 값인지 화면에 비교 기준이 없었다.
 *
 * **계산 규칙은 여기서 재지 않는다.** 반올림 순서 · `UNKNOWN` 제외 · 비교 생략은
 * `lib/insight/congestion.test.ts` 가 분기별로 잰다. 여기서 같은 것을 다시 재려 하면
 * 픽스처가 두 구현에서 같은 값을 내 **항진식이 되기 쉽다** — 실제로 이 픽스처는 반올림
 * 순서를 뒤집어도 `24` 로 같다. 이 파일은 **화면에 나오는 모양**만 본다.
 */
describe('PlaceCongestionPanel — 집중률 표현 (#651)', () => {
  /** 픽스처 7일: 71.8 · 37.2 · 28.6 · null · 21.4 · 44.9 · 68.3 → 아는 날 6일, 평균 45 */
  /**
   * 집중률 줄만 떼어 낸다.
   *
   * **매치 실패를 `''` 로 삼키지 않는다** — 그 위에 쌓은 `not.toContain` 이 전부 공허하게
   * 통과한다. 줄이 사라지는 것 자체가 회귀다.
   */
  const rateLine = (markup: string) => {
    const line = markup.match(new RegExp(`${messages.place.detailCongestionRateLabel}[^<]*`))?.[0]

    expect(line).toBeDefined()
    return line!
  }

  it('집중률에 소수점이 없다', () => {
    const markup = render()

    expect(markup).not.toMatch(new RegExp(`${messages.place.detailCongestionRateLabel} \\d+\\.\\d`))
  })

  it('평균과의 차이를 함께 말한다', () => {
    const line = rateLine(render())

    // leastCrowded 21.4 → 21, 평균 45 → 24 낮다
    expect(line).toContain('21')
    expect(line).toContain('24')
  })

  /* 아는 날이 하나뿐이면 "평균보다 0 낮아요" 가 된다 — 비교 문구를 붙이지 않는다 */
  it('비교할 것이 없으면 숫자만 낸다', () => {
    const onlyOne = {
      ...congestion,
      dailyCongestions: [
        congestion.dailyCongestions[4]!,
        { ...congestion.dailyCongestions[0]!, concentrationRate: null },
      ],
    }
    const line = rateLine(render({ data: onlyOne }))

    expect(line).toContain('21')
    expect(line).not.toContain('평균')
  })

  /** 집중률은 단위가 없는 0~100 지표다 */
  it('% 를 붙이지 않는다', () => {
    expect(rateLine(render())).not.toContain('%')
  })
})

/**
 * 일정에서 들어왔을 때 여행일 혼잡도 (#1429 · 장소상세-세부명세 D1-5).
 *
 * "가장 덜 붐비는 날" 이 이미 정한 여행일을 무시하던 것이 이 이슈다. 받아 둔 기간에서 여행일만
 * 골라 **먼저** 보여 주고, 서버가 고른 날은 그 아래에 그대로 남는다.
 */
describe('PlaceCongestionPanel — 내 여행일 (#1429)', () => {
  it('여행일을 가장 덜 붐비는 날보다 먼저 보여 준다', () => {
    const markup = render({ tripDates: ['2026-09-06', '2026-09-07'] })

    const trip = markup.indexOf(messages.place.detailCongestionTripLabel)
    const least = markup.indexOf(messages.place.detailCongestionRateLabel)
    expect(trip).toBeGreaterThan(-1)
    expect(least).toBeGreaterThan(trip)
    expect(markup).toContain('9월 6일(일)')
    expect(markup).toContain('9월 7일(월)')
  })

  it('받은 기간과 겹치는 여행일이 없으면 자리를 만들지 않는다', () => {
    const markup = render({ tripDates: ['2026-11-06'] })

    expect(markup).not.toContain(messages.place.detailCongestionTripLabel)
    expect(markup).toContain('9월 5일(토)')
  })

  it('tripDates 가 없으면 지금 동작 그대로다', () => {
    expect(render()).not.toContain(messages.place.detailCongestionTripLabel)
  })
})
