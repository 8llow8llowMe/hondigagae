import { describe, expect, it } from 'vitest'

import { readSource as repoSource, stripComments as withoutComments } from '@/test/source'

/**
 * 값이 **두 곳에 나뉘어 있어 눈으로는 못 잡는** 산술 두 건의 회귀 검사 — 이슈 #412 · #530 · #1068.
 *
 *  (1) 권역 칸 폭 ↔ 칸 안에서 가장 넓은 줄. 칸 폭은 레일이 정하고 줄 폭은 글자가 정한다.
 *  (2) `BottomSheet` 데스크톱 폭 ↔ `Modal` 기본 폭. 갈리면 같은 화면에서 뜨는 오버레이
 *      두 계열의 폭이 달라진다.
 */

/**
 * 권역은 4차에서 **가로 레일의 칸**에서 **세로 줄**로 바뀌었다. 칸 폭 산식(#412 · #530 · #1068)은
 * 함께 사라졌고, 여기서는 그 자리를 대신하는 줄의 계약을 잠근다.
 */
describe('권역 줄 — 세로 목록 (4차)', () => {
  const source = withoutComments(repoSource('src/features/home/regional-weather-section.tsx'))

  it('가로로 넘기는 레일이 아니다 — 네 권역이 한눈에 들어온다', () => {
    expect(source).not.toContain('overflow-x-auto')
    expect(source).not.toContain('snap-start')
  })

  it('이름 열의 폭이 고정이고 점수는 줄지 않는다 — 줄마다 같은 자리에서 비교한다', () => {
    expect(source).toContain('w-20 shrink-0')
    expect(source).toContain('shrink-0 text-end')
  })

  it('점수 막대는 장식이다 — 점수는 글자가 말한다', () => {
    expect(source).toMatch(/<span aria-hidden className="bg-border/)
    expect(source).toContain('messages.home.regionScorePoint')
  })

  it('추천 권역은 색이나 자리만이 아니라 낱말로도 말한다', () => {
    expect(source).toContain('messages.home.regionRecommendedMark')
  })

  it('칸에 고정 숫자 자리를 되살리지 않는다', () => {
    expect(source).not.toMatch(/flex w-\d+ flex-col items-start/)
  })

  it('칸에 justify-between 을 되살리지 않는다', () => {
    expect(source).not.toContain('justify-between')
  })
})

describe('오버레이 폭 — BottomSheet 와 Modal 이 같은 값을 쓴다 (#412)', () => {
  const sheet = withoutComments(repoSource('src/components/bottom-sheet.tsx'))
  const modal = withoutComments(repoSource('src/components/modal.tsx'))

  it('시트의 데스크톱 폭이 Modal 기본 크기와 같다', () => {
    // Modal 은 size 기본값이 sm 이다 — `size === 'md' ? 'max-w-md' : 'max-w-sm'`
    expect(modal).toContain("'max-w-sm'")
    expect(sheet).toContain('md:max-w-sm')
    expect(sheet).not.toContain('md:max-w-md')
  })
})
