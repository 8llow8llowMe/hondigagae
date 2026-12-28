import { expect, type Page, test } from '@playwright/test'

import { messages } from '../src/lib/messages'
import { VIEWPORTS } from './helpers/layout'

/**
 * **권역 줄의 글자가 접히지 않는지 실측한다** — 이슈 #638 · #1065 · #1068.
 *
 * 한 권역이 한 줄(`이름 · 하늘과 기온과 강수 · 점수`)이고 그 아래 점수 막대가 선다. 가운데 날씨 묶음이
 * 남는 폭을 쓰므로, 좁은 폭에서 낱말이 접히거나 줄 밖으로 넘치는지는 **폰트가 정한다.** 그래서
 * 여기서 잰다.
 *
 * **390 이 가장 빡빡한 폭이다** (`VIEWPORTS.mobile`). 768 은 한 열이 넓어지는 폭에서 다시 본다.
 */

/** 칸마다 보이는 글자 노드의 줄 수와 오른쪽 끝을 잰다 — `sr-only` 는 뺀다 */
async function measureCells(page: Page) {
  // 구획 이름은 서버 답(`…이 가장 나아요`)이라 날마다 바뀐다. 목록 이름이 고정이다
  const list = page.getByRole('list', { name: messages.home.regionHeading })
  const cells = list.getByRole('listitem')
  await expect(cells.first()).toBeVisible()

  return cells.evaluateAll((items) =>
    items.flatMap((item) => {
      const cell = item.getBoundingClientRect()
      const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT)
      const problems: string[] = []

      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        const text = node.textContent?.trim() ?? ''
        if (text === '' || node.parentElement?.closest('.sr-only')) continue

        const range = document.createRange()
        range.selectNodeContents(node)
        const rects = [...range.getClientRects()].filter((rect) => rect.width > 0)
        // 한 줄이면 조각이 여럿이어도 top 이 같다 — 반올림으로 소수점 차를 흡수한다
        const lines = new Set(rects.map((rect) => Math.round(rect.top))).size
        const right = Math.max(...rects.map((rect) => rect.right))

        if (lines > 1) problems.push(`${text}: ${lines}줄`)
        // 소수점 반올림 오차 한 픽셀은 넘침이 아니다
        if (right - cell.right > 1) problems.push(`${text}: ${right} > ${cell.right}`)
      }

      return problems
    }),
  )
}

for (const [label, viewport] of [
  ['390', VIEWPORTS.mobile],
  ['768', VIEWPORTS.tablet],
] as const) {
  test.describe(`권역 줄 — ${label} 실측 (#638 · #1068)`, () => {
    test.use({ viewport })

    test('줄 안의 글자가 접히거나 줄 밖으로 넘치지 않는다', async ({ page }) => {
      await page.goto('/')

      expect(await measureCells(page)).toEqual([])
    })
  })
}
