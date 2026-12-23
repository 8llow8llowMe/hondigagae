import { expect, test } from '@playwright/test'

import { messages } from '../src/lib/messages'
import { VIEWPORTS } from './helpers/layout'

/**
 * **첫 방문자의 첫 화면에 답이 선다** (이슈 #636 · `홈-첫방문-판정-세부명세.md` D7).
 *
 * vitest 로는 못 재는 것이 둘이라 여기 둔다.
 *
 * 1. **스토리지가 빈 컨텍스트.** 이 회귀는 `localStorage` 가 비어 있을 때만 난다 —
 *    개발 브라우저에는 `hdg_recent_place` 가 이미 들어 있어 손으로는 재현되지 않는다.
 *    심사용 브라우저 · 시크릿 모드 · 새 기기가 전부 이 상태다.
 * 2. **실제 가시성.** 문자열 단언은 화면 밖이거나 가려진 줄도 "있다" 고 답한다.
 *
 * 첫 화면의 답은 큰 문장과 하루 띠다. 등급 · 대표 지점 캡션 같은 근거는 아래
 * `왜 이렇게 봤나요` 에 펼쳐져 있다.
 */
test.describe('홈 첫 방문 (390)', () => {
  // 미로그인 · 스토리지 없음. `storageState` 는 쿠키와 origin 저장소를 함께 비운다
  test.use({ storageState: { cookies: [], origins: [] }, viewport: VIEWPORTS.mobile })

  test('첫 화면에 언제 나갈지 말하는 문장과 하루 띠가 보인다', async ({ page }) => {
    await page.goto('/')

    const hero = page
      .getByRole('main')
      .getByRole('region', { name: messages.home.walkTodayLabel, exact: true })
    const heading = hero.getByRole('heading', { level: 1 })

    await expect(heading).toBeInViewport()
    // 예보를 못 받았을 때의 문장이 아니다
    await expect(heading).not.toContainText(messages.home.headlineUnknown[1])

    await expect(
      hero.getByText(
        messages.home.dayLineBasis
          .replace('{name}', messages.home.dayLineAnyone)
          .replace('{place}', messages.home.jejuCity),
      ),
    ).toBeInViewport()

    // 스크롤 없이 보였다
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
  })

  test('근거에 오늘 산책 등급과 대표 지점 캡션이 펼쳐져 있다', async ({ page }) => {
    await page.goto('/')

    const why = page.getByRole('main').getByRole('region', { name: messages.home.whyHeading })

    /*
      등급어는 서버 `walkSafetyLevel.name` 이라 FE 가 값을 알지 못한다 — 라벨 옆에 비어 있지
      않은 등급어가 섰는지를 본다.
    */
    await expect(why.getByText(messages.home.basisDefaultNote)).toBeVisible()
    await expect(
      why.getByText(new RegExp(`^${messages.home.walkTodayLabel}\\s+\\S+`)).first(),
    ).toBeVisible()
  })

  test('반려견 등록 링크가 보인다', async ({ page }) => {
    await page.goto('/')

    const register = page.getByRole('main').getByRole('link', { name: messages.home.registerPet })

    await expect(register).toBeVisible()
    await expect(register).toHaveAttribute('href', '/pets/new')
  })
})

/*
  **서비스 소개로 가는 길은 폭마다 하나다.** 768 미만에는 푸터가 없어 홈의 `바로 가기` 줄이 유일한
  통로다. 개수 1 은 사본이 생기는 회귀를 잡는다.
*/
for (const viewport of [
  VIEWPORTS.mobile,
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
]) {
  test.describe(`홈 첫 방문 — 서비스 소개 (${viewport.width}×${viewport.height})`, () => {
    test.use({ storageState: { cookies: [], origins: [] }, viewport })

    test('본문의 소개 링크가 하나만 보인다', async ({ page }) => {
      await page.goto('/')

      const about = page
        .getByRole('main')
        .getByRole('link', { name: new RegExp(messages.about.title) })

      await expect(about).toHaveCount(1)
      await expect(about).toHaveAttribute('href', '/about')
      await expect(about).toBeVisible()
    })
  })
}
