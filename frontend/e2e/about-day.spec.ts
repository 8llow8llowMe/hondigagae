import { expect, test } from '@playwright/test'

import { messages } from '@/lib/messages'

/** 소개 화면의 하루 — 스크롤 위치가 시각과 장면을 정한다 */
const { day } = messages.about

test.use({ storageState: { cookies: [], origins: [] } })

test.describe('소개 화면', () => {
  test('끝까지 내려가면 시계가 밤에 닿고 되돌리면 아침이다', async ({ page }) => {
    await page.goto('/about')
    const clock = page.locator('[data-about="clock"]')
    await expect(clock).toHaveText('07:00')

    await page.locator('#about-places-heading').scrollIntoViewIfNeeded()
    await expect(clock).toHaveText('23:00')

    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    await expect(clock).toHaveText('07:00')
  })

  test('겹쳐 선 장면의 링크에 초점이 가면 그 장면이 보인다', async ({ page }) => {
    await page.goto('/about')
    await expect(page.locator('[data-about-scene="morning"]')).toHaveAttribute(
      'data-current',
      'true',
    )

    await page.getByRole('link', { name: day.night.link }).focus()
    await expect(page.locator('[data-about-scene="night"]')).toHaveAttribute('data-current', 'true')
    await expect(page.locator('[data-about="clock"]')).toHaveText('23:00')
  })

  test('감속 모션이면 네 장면이 늘어서고 가로로 넘치지 않는다', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/about')

    await expect(page.locator('[data-about="walker"]')).toBeHidden()
    for (const scene of [day.morning, day.park, day.rain, day.night]) {
      const heading = page.getByRole('heading', { name: scene.heading })
      await heading.scrollIntoViewIfNeeded()
      await expect(heading).toBeInViewport()
      await expect(page.getByText(scene.lead)).toBeVisible()
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0)
  })
})
