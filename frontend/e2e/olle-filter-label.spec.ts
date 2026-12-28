import { expect, type Page, test } from '@playwright/test'

import { messages } from '../src/lib/messages'
import { VIEWPORTS } from './helpers/layout'

/**
 * 올레 도구 줄의 라벨이 잘리지 않고 손가락이 닿는다 (#818).
 *
 * 유닛이 못 보는 결함이다. 잘린 글자는 마크업에 전문이 남아 있어 `renderToStaticMarkup`
 * 단언은 전부 통과한다. 그래서 특정 문구가 아니라 모든 칸의 폭과 높이를 브라우저에서 잰다.
 */
async function openList(page: Page, size: (typeof VIEWPORTS)[keyof typeof VIEWPORTS]) {
  await page.setViewportSize(size)
  await page.goto('/olle')
  await page.getByRole('radiogroup', { name: messages.walkCourse.activityGroupLabel }).waitFor()
}

for (const size of ['mobile', 'tablet', 'desktop'] as const) {
  test.describe(`올레 도구 줄 — ${size} (#818)`, () => {
    test('활동량 칩의 라벨이 잘리지 않고 높이가 44 이상이다', async ({ page }) => {
      await openList(page, VIEWPORTS[size])

      const chips = await page
        .getByRole('radiogroup', { name: messages.walkCourse.activityGroupLabel })
        .getByRole('radio')
        .evaluateAll((nodes) =>
          nodes.map((node) => ({
            text: (node.textContent ?? '').trim(),
            clipped: node.scrollWidth > node.clientWidth,
            height: node.getBoundingClientRect().height,
            right: node.getBoundingClientRect().right,
          })),
        )

      expect(chips.length).toBeGreaterThan(1)
      for (const chip of chips) {
        expect(chip.clipped, chip.text).toBe(false)
        expect(chip.height, chip.text).toBeGreaterThanOrEqual(44)
        expect(chip.right, chip.text).toBeLessThanOrEqual(VIEWPORTS[size].width)
      }
    })

    test('정렬은 하나이고, 골라 바꾸면 주소에 실린다', async ({ page }) => {
      await openList(page, VIEWPORTS[size])

      const sort = page.getByRole('button', { name: messages.walkCourse.sortGroupLabel })
      await expect(sort).toHaveCount(1)
      expect((await sort.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44)

      await sort.click()
      await page.getByRole('menuitem', { name: messages.walkCourse.sortDistanceAsc }).click()

      await expect(page).toHaveURL(/sort=/)
      await expect(sort).toContainText(messages.walkCourse.sortDistanceAsc)
    })
  })
}
