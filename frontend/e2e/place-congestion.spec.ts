import { expect, type Page, test } from '@playwright/test'

import { messages } from '../src/lib/messages'
import { CONTENT_MAX, hasHorizontalOverflow, VIEWPORTS } from './helpers/layout'

/**
 * 기간 혼잡도 달력이 **가로로 새지 않는지** 잰다 (#603).
 *
 * 날짜 칸마다 붙는 `sr-only` 라벨은 `position: absolute` 라, 칸이 좁아지거나 배치가 바뀌면 정적 위치가
 * 바깥 조상의 `scrollWidth` 로 샐 수 있다. 예전 30일 레일에서 실제로 390 폭 페이지가 1135 까지 넘쳤다.
 * 단위 테스트는 마크업 문자열만 보므로 실제 폭은 여기서 잰다.
 */

/** 목 저장소의 첫 장소. `surface.spec.ts` 도 이 id 로 상세를 연다 */
const PLACE = '/places/212481712381923329'

/** `CONGESTION_DAYS.month` — 혼잡도 예측이 답할 수 있는 끝이고, **첫 화면의 기본값**이다 */
const MONTH_DAYS = 30

/** `CONGESTION_DAYS.week` — 좁히는 쪽 선택지 */
const WEEK_DAYS = 7

/**
 * **`--content-max` 폭을 따로 잰다.**
 *
 * 공용 `VIEWPORTS.desktop` 은 1920 이라 본문 양옆이 넉넉해 30칸이 넘쳐도 화면 안에 든다.
 * 1440 은 시안 기준 폭이고 여유가 가장 적어 넘침이 바로 드러난다.
 */
const CONTENT_MAX_VIEWPORT = { width: CONTENT_MAX, height: 900 } as const

const WIDTHS = { ...VIEWPORTS, contentMax: CONTENT_MAX_VIEWPORT } as const

/**
 * **칸이 다 설 때까지 기다린다.**
 *
 * 30일이 기본이 되면서 클릭이 필요 없어졌지만, 기다리는 이유는 그대로다 — 조회 중에는
 * 스켈레톤이 서고 그 순간에 폭을 재면 넘치기 전 상태를 재고 지나간다.
 */
async function monthCalendar(page: Page) {
  const card = page.getByRole('region', { name: messages.place.detailCongestionTitle })

  await expect(card.getByRole('listitem')).toHaveCount(MONTH_DAYS)

  return card
}

test.describe('기간 혼잡도 — 30일 달력 (#603)', () => {
  for (const [name, viewport] of Object.entries(WIDTHS)) {
    test(`${name} — 기본값인 30일에서 페이지가 가로로 넘치지 않는다`, async ({ page }) => {
      await page.setViewportSize(viewport)
      await page.goto(PLACE)

      const card = await monthCalendar(page)

      await expect.poll(() => hasHorizontalOverflow(page)).toBe(false)

      // 7일로 좁혔다 되돌아와도 그대로다
      await card.getByRole('button', { name: messages.place.detailCongestionCollapse }).click()
      await expect(card.getByRole('listitem')).toHaveCount(WEEK_DAYS)
      await expect.poll(() => hasHorizontalOverflow(page)).toBe(false)

      await card.getByRole('button', { name: messages.place.detailCongestionExpand }).click()
      await expect(card.getByRole('listitem')).toHaveCount(MONTH_DAYS)
      await expect.poll(() => hasHorizontalOverflow(page)).toBe(false)
    })
  }

  /** 페이지가 멀쩡해도 넘침이 중간 조상에 고일 수 있어, 카드 안팎을 끝까지 훑는다 */
  test('1440 — 카드도 그 조상도 가로로 구르지 않는다', async ({ page }) => {
    await page.setViewportSize(CONTENT_MAX_VIEWPORT)
    await page.goto(PLACE)

    const card = await monthCalendar(page)

    const measured = await card.evaluate((section) => {
      /*
        부분 픽셀 반올림으로 1px 이 남는 일이 있어 여유를 둔다. 막으려는 것은 30칸이
        통째로 새는 것(수백 px)이라 이 여유가 증상을 가리지 않는다.
      */
      const leaking: string[] = []
      for (let el: Element | null = section; el !== null; el = el.parentElement) {
        if (el.scrollWidth > el.clientWidth + 1) {
          leaking.push(`${el.tagName}.${el.className.toString().slice(0, 40)}`)
        }
      }

      return leaking
    })

    // 카드부터 `html` 까지 어느 것도 가로로 구를 여지가 없다
    expect(measured).toEqual([])
  })
})
