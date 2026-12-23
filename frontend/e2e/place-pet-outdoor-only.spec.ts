import { expect, test } from '@playwright/test'

import { messages } from '../src/lib/messages'
import { hasHorizontalOverflow } from './helpers/layout'

/** 실내 시설인데 반려견은 야외만 되는 곳 (#1513). mock 의 제주항일기념관이다 */
const OUTDOOR_ONLY = '/places/130308'
/** 원래 야외인 곳. mock 의 가세오름이다 */
const OREUM = '/places/212481712381923329'

const WIDTHS = [
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
]

for (const viewport of WIDTHS) {
  test(`${viewport.width} — 시설이 야외라고 하지 않고 제한사항 원문을 보여 준다`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await page.goto(OUTDOOR_ONLY)

    const facts = page.getByRole('list', { name: messages.place.factsLabel })
    await expect(facts).toContainText(`관광지, ${messages.place.petOutdoorOnly}`)
    await expect(facts).not.toContainText(`관광지, ${messages.place.rowOutdoor}`)
    await expect(page.getByRole('region', { name: messages.place.detailSectionPet })).toContainText(
      '야외만 반려동물 동반 가능',
    )
    expect(await hasHorizontalOverflow(page)).toBe(false)
  })
}

test('오름은 야외 그대로다', async ({ page }) => {
  await page.goto(OREUM)

  const facts = page.getByRole('list', { name: messages.place.factsLabel })
  await expect(facts).toContainText(`관광지, ${messages.place.rowOutdoor}`)
  await expect(facts).not.toContainText(messages.place.petOutdoorOnly)
})
