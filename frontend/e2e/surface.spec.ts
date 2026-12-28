import { expect, test } from '@playwright/test'

import { messages } from '../src/lib/messages'
import {
  CONTENT_MAX,
  hasHorizontalOverflow,
  headingOutline,
  leftEdge,
  token,
  VIEWPORTS,
} from './helpers/layout'

/**
 * **흰 바닥(`DESIGN.md §0`) 불변식.** 화면별 디자인이 아니라 규약만 본다. 바닥은 `--bg` 이고
 * 전폭이며 구획에 그림자와 좌우 테두리가 없다. 화면 고유의 배치는 각 화면 렌더 테스트의 몫이다.
 */
/**
 * `/places` 는 목록으로 연다. 지도 갈래는 전폭 미디어라 이 규약 밖이다. `/ai-plans/new` 는 폼 화면,
 * `/privacy` 는 미로그인으로도 열리는 읽는 글의 대표다. AI 작업 상태는 살아 있는 `jobId` 가 있어야
 * 열려서 넣지 않는다.
 */
const SCREENS = [
  '/mypage',
  '/pets',
  '/favorites',
  '/places?view=list',
  '/plans',
  '/ai-plans/new',
  '/privacy',
] as const

test.describe('흰 바닥', () => {
  for (const path of SCREENS) {
    test.describe(path, () => {
      test('바닥은 --bg 이고 전폭이다', async ({ page }) => {
        await page.goto(path)
        const main = page.getByRole('main')
        const floor = await token(page, '--bg')

        // 토큰 문자열과 계산된 rgb 를 직접 비교할 수 없다 — 같은 값을 다시 칠해 비교한다
        const floorRgb = await page.evaluate((value) => {
          const probe = document.createElement('div')
          probe.style.backgroundColor = value
          document.body.append(probe)
          const computed = getComputedStyle(probe).backgroundColor
          probe.remove()
          return computed
        }, floor)

        /*
          **`main.evaluate()` 로 읽지 않는다** (이슈 #581). `loading.tsx` 가 있는 라우트는
          Suspense 가 풀리며 서브트리를 통째로 교체하고, 그때 먼저 해소해 둔 `main` 이
          떨어져 나가 `getComputedStyle` 이 빈 문자열을 냈다. `toHaveCSS` 는 재시도마다
          로케이터를 **다시 해소**하므로 그 경합이 구조적으로 사라진다.
        */
        await expect(main).toHaveCSS('background-color', floorRgb)
      })

      /*
        배경색만 보면 바닥이 내용 폭으로 쪼그라든 것을 못 잡는다 (#520). `Canvas` 가 `flex` 열
        안에 있어 클래스 하나로 폭이 무너질 수 있으므로 실제 폭을 잰다. 좌우 패딩으로 폭을 막는
        화면은 바깥 상자가 전폭이고 안쪽 내용 상자가 상한이다 (#553).
      */
      for (const [name, size] of Object.entries(VIEWPORTS)) {
        test(`${name} 에서 바닥이 전폭이고 내용은 1440 에서 멈춘다`, async ({ page }) => {
          await page.setViewportSize(size)
          await page.goto(path)
          await expect(page.getByRole('main')).toBeVisible()

          const floor = await page.evaluate(() => {
            const main = document.querySelector('main') as HTMLElement
            const box = main.getBoundingClientRect()
            const style = getComputedStyle(main)
            const cap = style.maxInlineSize
            const padding =
              Number.parseFloat(style.paddingInlineStart) +
              Number.parseFloat(style.paddingInlineEnd)
            return {
              width: Math.round(box.width),
              left: Math.round(box.left),
              content: Math.round(box.width - padding),
              padStart: Math.round(Number.parseFloat(style.paddingInlineStart)),
              padEnd: Math.round(Number.parseFloat(style.paddingInlineEnd)),
              viewport: window.innerWidth,
              cap: cap === 'none' ? null : Math.round(Number.parseFloat(cap)),
            }
          })

          const cap = floor.cap ?? Number.POSITIVE_INFINITY
          const expected = Math.min(floor.viewport, cap)

          expect(floor.width).toBe(expected)
          /*
            캡보다 좁은 뷰포트면 왼쪽 끝(0), 넓으면 `margin-inline: auto` 가 가운데로 보낸다.
            **둘을 함께 본다** — 폭만 보면 캡이 깨져 전폭이 돼도 통과한다.
          */
          expect(floor.left).toBe(Math.round((floor.viewport - expected) / 2))

          // 폭을 막는 자리는 화면마다 다르다. `main` 이 막는 화면만 여기서 상한을 본다
          if (floor.cap !== null) {
            expect(floor.cap).toBe(CONTENT_MAX)
          } else if (floor.padStart > 0) {
            // 패딩으로 캡하는 쪽 — 안쪽 내용 상자가 1440 이고 좌우가 같아야 가운데다
            expect(floor.content).toBe(CONTENT_MAX)
            expect(floor.padStart).toBe(floor.padEnd)
          }
        })
      }

      test('구획에 그림자와 좌우 테두리가 없다', async ({ page }) => {
        for (const size of [VIEWPORTS.mobile, VIEWPORTS.desktop]) {
          await page.setViewportSize(size)
          await page.goto(path)
          const main = page.getByRole('main')
          await expect(main.getByRole('heading', { level: 1 })).toBeVisible()

          const framed = await main.locator('section, article, li').evaluateAll((nodes) =>
            nodes
              .filter((node) => {
                const style = getComputedStyle(node)
                return style.boxShadow !== 'none' || style.borderLeftWidth !== '0px'
              })
              .map((node) => node.outerHTML.slice(0, 120)),
          )
          expect(framed).toEqual([])
        }
      })

      for (const [name, size] of Object.entries(VIEWPORTS)) {
        test(`${name} 에서 가로로 넘치지 않는다`, async ({ page }) => {
          await page.setViewportSize(size)
          await page.goto(path)

          expect(await hasHorizontalOverflow(page)).toBe(false)
        })
      }

      /**
       * **`h1` 은 하나, 내려갈 때는 한 단씩.** 3a 가 목록 항목을 `h3` 로 내린(#464 · #466)
       * 축이 유지되는지 본다 — 카드가 `h2` 인데 항목이 `h2` 면 구조가 평평해진다.
       *
       * 첫 제목도 `h1` 이다 (#472).
       */
      test('h1 이 하나이고 제목 레벨이 한 단씩만 내려간다', async ({ page }) => {
        await page.goto(path)
        // 본문이 서기 전에 재면 Suspense 전환 중의 두 트리를 함께 본다
        await expect(
          page.getByRole('main').locator('section, form, li:not([aria-hidden]) h2').first(),
        ).toBeVisible()

        const outline = await headingOutline(page)

        expect(outline.filter((entry) => entry.startsWith('H1:'))).toHaveLength(1)

        expect(outline[0]?.startsWith('H1:')).toBe(true)

        let previous = Number(outline[0]?.[1] ?? 1)
        for (const entry of outline) {
          const level = Number(entry[1])
          // 내려갈 때 한 단씩만 — 올라가는 것(h3 → h2)은 다음 묶음이라 제한하지 않는다
          expect(level).toBeLessThanOrEqual(previous + 1)
          previous = level
        }
      })
    })
  }
})

/**
 * **빈 결과의 제목은 화면 제목 바로 아래 단이다** (#456① · #469). 위 검사는 레벨을 건너뛰는 것만
 * 봐서 형제 `h2` 가 둘이 되는 것은 통과시킨다. 0건은 실재하지 않는 `keyword` 로 만든다.
 */
test.describe('빈 결과의 제목 단계 — #456①', () => {
  test('/places 빈 결과에서 화면 제목 아래 상태가 h2 하나로 선다', async ({ page }) => {
    await page.goto('/places?view=list&keyword=존재하지않는장소이름ZZZ')

    const stateHeading = page.getByRole('main').getByRole('heading', { level: 2 })
    await expect(stateHeading).toHaveCount(1)
    await expect(stateHeading).toBeVisible()

    const outline = await headingOutline(page)
    expect(outline.filter((entry) => entry.startsWith('H1:'))).toHaveLength(1)
    expect(outline[0]?.startsWith('H1:')).toBe(true)
  })
})

/**
 * **로그아웃의 글자는 위 이동 행과 같은 세로선에 선다** (#944). 버튼이 누름 여백(8)을 갖고 있어
 * 그만큼 되밀지 않으면 계단이 생긴다. 회원탈퇴는 같은 줄에서 그 오른쪽에 선다.
 */
test.describe('계정 구획 동작 행의 세로 기준선 — /mypage', () => {
  for (const [name, size] of Object.entries(VIEWPORTS)) {
    test(`${name}`, async ({ page }) => {
      await page.setViewportSize(size)
      await page.goto('/mypage')

      const card = page.locator('section[aria-labelledby="account-heading"]')
      const moveRow = card.getByText('비밀번호 변경', { exact: true })
      const logout = card.getByRole('button', { name: '로그아웃', exact: true })
      const withdraw = card.getByRole('button', { name: '회원탈퇴', exact: true })

      await expect(moveRow).toBeVisible()
      await expect(logout).toBeVisible()
      await expect(withdraw).toBeVisible()

      const padding = await logout.evaluate((node) =>
        Number.parseFloat(getComputedStyle(node).paddingInlineStart),
      )
      expect((await leftEdge(logout)) + padding).toBe(await leftEdge(moveRow))

      const [logoutBox, withdrawBox] = [await logout.boundingBox(), await withdraw.boundingBox()]
      if (logoutBox === null || withdrawBox === null) throw new Error('버튼을 찾지 못했다')
      expect(withdrawBox.y).toBe(logoutBox.y)
      expect(withdrawBox.x).toBeGreaterThanOrEqual(logoutBox.x + logoutBox.width)
      // 누름 영역 44
      expect(withdrawBox.height).toBeGreaterThanOrEqual(44)
    })
  }
})

/**
 * **예외 화면도 흰 바닥 위에 선다** (#475 — 로드맵 #455 의 12번).
 *
 * #467 이 이 스펙을 미뤄 둔 이유가 *"이 파일들이 아직 2a 라 12번에서 옮긴 뒤에 쓰는 것이
 * 맞다"* 였고, 이 이슈가 그 전제를 해소했다.
 *
 * **`not-found` 만 넣는다.** 없는 id 로 라우팅하면 실제로 띄울 수 있다 — `page.tsx` 가
 * 404 를 받아 `notFound()` 를 던진다. **`error.tsx` 는 넣지 않았다**: 띄우려면 렌더
 * 중에 실제로 예외가 나야 하는데, 목 저장소는 형식이 맞는 응답만 돌려주고 실패를 주입할
 * 경로가 없다. 억지로 만들면(빌드 타임 플래그·주입 라우트) 프로덕션에 없는 경로가 생겨
 * **검증 대상이 아닌 것을 검증하게 된다.** 같은 계약은 `route-state-surface.test.ts` 가
 * 소스 문자열로 잠근다 — 두 파일은 표면 코드가 한 글자도 다르지 않다.
 *
 * **로그인 상태 둘을 함께 고른다** — `/places` 는 공개, `/plans` 는 보호 경로다.
 */
/**
 * **제목을 `level: 2` 로 집는다.** `h1` 은 `sr-only` 이고 상태 컴포넌트의 `h2` 와 같은
 * 말을 쓴다 — 보이는 제목을 `h2` 가 이미 그리기 때문이다 (#453 · #473 이 받아들인 거래).
 * 레벨을 안 주면 strict mode 가 둘을 다 잡아 실패한다.
 */
const NOT_FOUND_SCREENS = [
  { path: '/places/99999999', title: '장소를 찾을 수 없어요' },
  { path: '/plans/99999999', title: '찾을 수 없는 일정이에요' },
] as const

test.describe('흰 바닥 — not-found', () => {
  for (const { path, title } of NOT_FOUND_SCREENS) {
    test.describe(path, () => {
      test('바닥은 --bg 이고 전폭이다', async ({ page }) => {
        await page.goto(path)
        await expect(page.getByRole('heading', { name: title, level: 2 })).toBeVisible()

        const main = page.getByRole('main')
        const floor = await token(page, '--bg')

        const floorRgb = await page.evaluate((value) => {
          const probe = document.createElement('div')
          probe.style.backgroundColor = value
          document.body.append(probe)
          const computed = getComputedStyle(probe).backgroundColor
          probe.remove()
          return computed
        }, floor)

        // 위 §흰 바닥과 같은 이유로 자동 재시도 단언을 쓴다 (#581)
        await expect(main).toHaveCSS('background-color', floorRgb)
      })

      test('구획을 따로 그리지 않는다 — 상태가 바닥 위에 직접 선다', async ({ page }) => {
        await page.goto(path)
        await expect(page.getByRole('heading', { name: title, level: 2 })).toBeVisible()

        await expect(page.getByRole('main').locator('section')).toHaveCount(0)
      })

      /*
        **404 에 재시도 버튼을 달지 않는다** (`frontend/CLAUDE.md` 절대 규칙). 소스
        단언은 `ErrorState` 를 쓰지 않는다는 것까지만 보고, 실제로 버튼이 한 개도 그려지지
        않는지는 여기서 본다.
      */
      test('재시도 버튼이 없다 — 404 는 데이터 부재다', async ({ page }) => {
        await page.goto(path)
        await expect(page.getByRole('heading', { name: title, level: 2 })).toBeVisible()

        await expect(page.getByRole('button', { name: '다시 시도' })).toHaveCount(0)
      })

      test('h1 이 하나이고 제목 레벨이 한 단씩만 내려간다', async ({ page }) => {
        await page.goto(path)
        await expect(page.getByRole('heading', { name: title, level: 2 })).toBeVisible()

        const outline = await headingOutline(page)

        expect(outline.filter((entry) => entry.startsWith('H1:'))).toHaveLength(1)

        let previous = Number(outline[0]?.[1] ?? 1)
        for (const entry of outline) {
          const level = Number(entry[1])
          expect(level).toBeLessThanOrEqual(previous + 1)
          previous = level
        }
      })

      for (const [name, size] of Object.entries(VIEWPORTS)) {
        // 상태 화면은 그림 · 제목 · 버튼이 화면 가운데 한 축에 선다
        test(`${name} 에서 제목이 가운데 선다`, async ({ page }) => {
          await page.setViewportSize(size)
          await page.goto(path)

          const heading = page.getByRole('heading', { name: title, level: 2 })
          await expect(heading).toBeVisible()
          const box = await heading.boundingBox()
          if (box === null) throw new Error('제목의 상자를 못 쟀다')

          const viewport = await page.evaluate(() => document.documentElement.clientWidth)
          expect(Math.abs(box.x + box.width / 2 - viewport / 2)).toBeLessThanOrEqual(1)
        })

        test(`${name} 에서 가로로 넘치지 않는다`, async ({ page }) => {
          await page.setViewportSize(size)
          await page.goto(path)
          await expect(page.getByRole('heading', { name: title, level: 2 })).toBeVisible()

          expect(await hasHorizontalOverflow(page)).toBe(false)
        })

        /*
          **바닥이 뷰포트에서 끊기지 않는다** (#456③).

          상태 화면은 내용이 짧아 이 드리프트가 가장 잘 드러나는 자리다 — 고치기 전
          1280×900 실측에서 회색이 274 에서 끝나고 푸터 아래 **366px 가 맨 흰색**이었다.
          `DESIGN.md §0` 의 "흰색은 바닥이 아니라 섹션의 색" 이 거기서 뒤집힌다.

          **소스 단언(`main-layout-surface.test.ts`)이 못 보는 것을 여기서 본다.** 그쪽은
          클래스 문자열이 제자리에 있는지만 알고, 그 조합이 실제로 높이를 만들어 내는지는
          모른다 — `flex-1` 을 받을 부모가 `flex` 를 잃는 식의 회귀는 브라우저에서만 잡힌다.

          **푸터 자리까지 함께 본다.** 회색만 보면 바닥이 뷰포트를 넘겨 자라는 갈래도
          통과한다 — 문서 높이가 정확히 **뷰포트 + 푸터**인지를 같이 단언해야 갈린다.

          **#553 이 "스크롤이 생기지 않는다" 를 "푸터 몫만 생긴다" 로 바꿨다.** 예전에는
          바닥이 `flex-1` 로 `100dvh - 헤더 - 푸터` 까지만 자라 푸터가 접힘 위에 앉았는데,
          그러면 `.rail-layout` 세 화면(`100dvh - 헤더`)과 회색이 끝나는 자리가 260px
          달랐다. 이제 `Canvas` 가 `.page-canvas` 로 같은 값을 갖고, 남는 스크롤은 푸터 몫
          하나뿐이다 — **그 양을 재는 것이 "없던 스크롤이 생기지 않는다" 의 새 형태다.**

          **768 미만에서는 다시 "스크롤이 아예 없다" 로 돌아간다** (#611). 거기엔 하단
          탭바가 있어 푸터가 빠지므로 굴릴 몫 자체가 없다. **두 축을 한 테스트에 두는
          이유**는 재는 것이 같기 때문이다 — 회색이 접힘까지 이어지는가, 그리고 그 아래로
          **예상한 만큼만** 굴러가는가. 예상값만 폭에 따라 갈린다.

          **모바일에서 "푸터가 없다" 까지 여기서 잰다.** 소스 단언(`site-footer.test.ts`)은
          `@media` 규칙이 파일에 적혀 있는지만 알고, 그 규칙이 실제로 이 화면에 걸리는지는
          모른다 — 다른 선택자가 `display` 를 되살리는 식의 회귀는 브라우저에서만 잡힌다.
        */
        test(`${name} 에서 바닥이 접힘까지 이어지고 스크롤은 푸터 몫뿐이다`, async ({ page }) => {
          await page.setViewportSize(size)
          await page.goto(path)
          await expect(page.getByRole('heading', { name: title, level: 2 })).toBeVisible()

          const geometry = await page.evaluate(() => {
            const round = (value: number) => Math.round(value)
            const footerNode = document.querySelector('.site-footer')
            const footer = footerNode?.getBoundingClientRect()
            const canvas = document.querySelector('main')?.getBoundingClientRect()
            return {
              viewport: window.innerHeight,
              doc: document.documentElement.scrollHeight,
              canvasBottom: round(canvas?.bottom ?? -1),
              footerTop: round(footer?.top ?? -1),
              footerHeight: round(footer?.height ?? -1),
              footerShown: footerNode !== null && getComputedStyle(footerNode).display !== 'none',
            }
          })

          // 탭바가 있는 폭에는 푸터를 두지 않는다 — 내비게이션이 두 겹으로 읽힌다
          expect(geometry.footerShown).toBe(size.width >= 768)

          // 바닥이 접힘(뷰포트 바닥)에서 끝난다 — 짧아도 길어도 아니다
          expect(geometry.canvasBottom).toBe(geometry.viewport)

          if (geometry.footerShown) {
            // 회색이 푸터 바로 위까지 온다 — 둘 사이에 흰 띠가 없다
            expect(geometry.canvasBottom).toBe(geometry.footerTop)
            // 굴릴 것은 푸터뿐이다
            expect(geometry.doc - geometry.viewport).toBe(geometry.footerHeight)
          } else {
            // 푸터가 빠진 폭에는 굴릴 몫이 없다 — 탭바는 `fixed` 라 문서를 늘리지 않는다
            expect(geometry.doc - geometry.viewport).toBe(0)
          }
        })
      }
    })
  }
})

/**
 * **담기 목록은 도구를 건너뛸 수 있다** (#472). 검색과 칩을 지나야 목록이라 키보드로는 멀다.
 */
test.describe('담기 목록으로 건너뛰기 — #472', () => {
  test('건너뛰기 링크가 도구를 지나 목록으로 보낸다', async ({ page }) => {
    await page.setViewportSize(VIEWPORTS.desktop)
    await page.goto('/plans/223456789012000001/days/1/add?view=list')

    // 목록이 찬 뒤에 누른다. 골격만 있으면 목적지 안에 포커스를 받을 것이 없다
    await expect(page.locator('#plan-add-place-list').getByRole('button').first()).toBeVisible()

    await page.getByRole('link', { name: messages.common.skipToList }).press('Enter')
    await page.keyboard.press('Tab')

    expect(
      await page.evaluate(() => {
        const target = document.getElementById('plan-add-place-list')
        return target?.contains(document.activeElement) ?? false
      }),
    ).toBe(true)
  })
})

/**
 * **제목이 필터보다 먼저다** (#546 · #472). 제목 탐색이 페이지 이름을 먼저 주고, 눈으로 보는
 * 순서도 같아야 한다.
 */
test.describe('병원·약국 제목이 필터보다 먼저다 — #546', () => {
  for (const name of ['mobile', 'desktop'] as const) {
    test(`${name} — h1 이 본문의 첫 제목이고 칩 위에 선다`, async ({ page }) => {
      await page.setViewportSize(VIEWPORTS[name])
      await page.goto('/emergency?view=list')

      const title = page.getByRole('heading', { level: 1 })
      await expect(title).toBeVisible()
      expect(
        await page.evaluate(() => document.querySelector('main :is(h1, h2, h3)')?.tagName),
      ).toBe('H1')

      const chips = page.getByRole('radiogroup', { name: messages.emergency.typeGroupLabel })
      const titleBox = await title.boundingBox()
      const chipsBox = await chips.boundingBox()
      expect(titleBox).not.toBeNull()
      expect(chipsBox).not.toBeNull()
      expect((titleBox as { y: number }).y).toBeLessThan((chipsBox as { y: number }).y)
    })
  }
})

/**
 * **필터 칩의 첫 글줄은 화면 제목과 같은 세로선에 선다** (#457). 1px 까지는 봐준다.
 */
test.describe('모바일 필터 칩의 세로선 — #457', () => {
  // `strip` 은 칩 줄을 집는 선택자다. 화면마다 줄의 모양이 달라 따로 준다
  const CHIP_SCREENS = [
    { path: '/places?view=list', label: '장소 찾기', strip: '.scroll-rail' },
    { path: '/plans', label: '일정', strip: `[aria-label="${messages.plan.statusGroupLabel}"]` },
  ] as const

  for (const { path, label, strip: stripSelector } of CHIP_SCREENS) {
    for (const name of ['mobile', 'tablet'] as const) {
      test(`${label} ${name} — 칩 글줄이 본문 글줄과 1px 안에 선다`, async ({ page }) => {
        await page.setViewportSize(VIEWPORTS[name])
        await page.goto(path)

        const main = page.getByRole('main')
        // 화면 제목이 기준선이다
        const anchor = main.getByRole('heading', { level: 1 })
        await expect(anchor).toBeVisible()
        // 제목은 로딩 골격에도 있다. 칩이 실제로 선 뒤에 잰다
        await expect(
          main.locator(stripSelector).locator('button:visible, a:visible').first(),
        ).toBeVisible()

        /*
          칩 스트립 = 화면별 `strip` 선택자에 걸리는 것 중 **보이는** 첫 번째.

          **폭 0 을 거르는 것이 핵심이다.** 숨은 갈래는 이 폭에서
          `display:none` 인데 `getComputedStyle` 은 그때도 값을 돌려준다. 그러면
          `getBoundingClientRect` 가 0 을 내고 이 검사는 **틀린 값으로 통과**한다.
        */
        const chipLeft = await page.evaluate((selector) => {
          const root = document.querySelector('main') as HTMLElement
          const strip = [...root.querySelectorAll(selector)].find(
            (d) => d.getBoundingClientRect().width > 0,
          )
          const first = strip?.querySelector('button, a, span')
          return first === undefined || first === null
            ? null
            : Math.round(first.getBoundingClientRect().left)
        }, stripSelector)

        expect(chipLeft).not.toBeNull()
        const titleLeft = await leftEdge(anchor)

        expect(Math.abs((chipLeft as number) - titleLeft)).toBeLessThanOrEqual(1)
      })
    }
  }
})

/**
 * **내 정보의 `나와 아이들` 두 행이 한 세로선에서 출발한다** (#468). 행 앞에 그림이 없어 글자가
 * 첫 요소이고, 마릿수와 상관없다는 것은 유닛이 본다. 여기서는 실제 좌표를 잰다.
 */
test.describe('내 정보 두 진입 행의 시작선 — #468', () => {
  for (const name of ['mobile', 'tablet', 'desktop'] as const) {
    test(`${name} — 반려견·저장한 장소 글줄이 같은 세로선에 선다`, async ({ page }) => {
      await page.setViewportSize(VIEWPORTS[name])
      await page.goto('/mypage')

      const card = page.locator('section[aria-labelledby="my-things-heading"]')
      await expect(card).toBeVisible()

      const headings = card.getByRole('heading', { level: 3 })
      const pets = headings.filter({ hasText: messages.member.myPets })
      const favorites = headings.filter({ hasText: messages.favorite.entryLabel })
      await expect(pets).toBeVisible()
      await expect(favorites).toBeVisible()

      expect(await leftEdge(pets)).toBe(await leftEdge(favorites))
    })
  }
})

test.describe('목록 자리 상태의 세로선 — #485', () => {
  for (const name of ['mobile', 'desktop'] as const) {
    test(`/plans 필터 0건 ${name} — 상태 글줄이 화면 제목과 같은 세로선에 선다`, async ({
      page,
    }) => {
      await page.setViewportSize(VIEWPORTS[name])

      // 없는 반려견으로 걸러 0건을 만든다. 목 저장소에는 일정이 있어 필터 없이는 비지 않는다
      await page.goto('/plans?petId=000000000000000000')

      const main = page.getByRole('main')
      const state = main.getByRole('heading', { name: messages.plan.filteredEmptyTitle })
      await expect(state).toBeVisible()

      expect(await leftEdge(state)).toBe(await leftEdge(main.getByRole('heading', { level: 1 })))
    })
  }
})

/**
 * **잘못된 `placeId` 에서 요청이 나가지 않는다 — #496.**
 *
 * `/places/abc` 는 상세·적합도·산책 안전 **세 요청이 모두 나가 400 이 3건** 났다. 백엔드
 * 상세 컨트롤러가 `@PathVariable long` 이라 숫자가 아니면 답이 400 으로 정해져 있는데도
 * 물어본 것이다. 적합도·산책 안전은 **반려견 조건까지 쿼리에 실어** 보내므로, 실패가
 * 확정된 요청에 개인 조건이 실려 나가기도 했다.
 *
 * **vitest 로는 확인할 수 없는 갈래다** — 지키려는 것이 마크업이 아니라 **나간 요청의
 * 개수**다. 화면은 고치기 전에도 올바른 오류를 그렸으므로 렌더 단언으로는 회귀를 못 잡는다.
 */
/**
 * **적합도 요청에 사회성이 실린다** — 이슈 #430 (BE #425).
 *
 * 사회성 `LOW` 인 아이는 혼잡 `HIGH` 인 날 감점이 커지고 근거 문장이 함께 내려온다.
 * **FE 가 파라미터를 넘겨야 그 축이 켜진다** — 넘기지 않아도 응답은 200 이라 화면만
 * 봐서는 빠진 것을 모른다. 그래서 나가는 요청을 직접 본다.
 *
 * dev Swagger 실측(2026-09-13): `petSociality` 를 선언하는 경로는
 * `/places/{placeId}/suitability` 하나뿐이고 enum 은 `LOW` · `MEDIUM` · `HIGH` 다.
 */
test.describe('적합도 요청의 사회성 — #430', () => {
  /** 목 저장소의 첫 장소 (`place-data.ts` 의 `ID_BASE`) */
  const PLACE = '/places/212481712381923329'

  test('반려견을 고른 상태면 petSociality 가 실린다', async ({ page }) => {
    const suitability: string[] = []
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.pathname.includes('/suitability')) suitability.push(url.search)
    })

    await page.goto(PLACE)
    await expect(page.getByRole('main')).toBeVisible()
    // 기준 반려견은 클라이언트 localStorage 가 정한다 — 훅이 켜질 여지를 준다
    await page.waitForTimeout(1000)

    expect(suitability.length).toBeGreaterThan(0)
    /*
      **다른 조건과 함께 실려야 한다.** 사회성만 보면 조건 조립이 통째로 빠진 경우를
      놓친다 — `toInsightQuery` 가 한 곳에서 넷을 다 만든다.
    */
    for (const search of suitability) {
      expect(search).toMatch(/petSociality=(LOW|MEDIUM|HIGH)/)
      expect(search).toContain('petSizeType=')
    }
  })
})

test.describe('잘못된 placeId — 요청을 보내지 않는다 (#496)', () => {
  const BAD = '/places/abc'
  /** 목 저장소의 첫 장소 (`place-data.ts` 의 `ID_BASE`). 18자리 Snowflake 다 */
  const FIRST_MOCK_PLACE_ID = '212481712381923329'

  /*
    **전역 헤더의 내 정보 조회는 세지 않는다** (#944). 헤더 `내 정보` 버튼이 프로필 사진을 싣느라
    로그인 상태면 **어느 화면에서나** `/members/me` 를 한 번 부른다 — 이 화면의 placeId 와
    무관하다. 이 테스트가 막는 것은 잘못된 id 로 장소 · 판정 요청이 나가는 것이라, 그 한
    경로만 정확히 뺀다(접두사가 아니다 — `/members/me/pets` 등이 새면 여전히 잡힌다).
  */
  const GLOBAL_HEADER_CALL = '/api/bff/members/me'

  test('BFF 로 나가는 요청이 0건이다', async ({ page }) => {
    const calls: string[] = []
    page.on('request', (request) => {
      const { pathname } = new URL(request.url())
      if (pathname.startsWith('/api/bff/') && pathname !== GLOBAL_HEADER_CALL) {
        calls.push(pathname)
      }
    })

    await page.goto(BAD)
    await expect(page.getByRole('main')).toBeVisible()
    // 클라이언트 훅이 늦게 켜질 여지를 준다 — 마운트 직후 0건인 것만으로는 부족하다
    await page.waitForTimeout(1000)

    expect(calls).toEqual([])
  })

  /*
    **문구를 바꾸는 이슈가 아니다.** 요청만 없애고 화면은 그대로여야 한다 — 서버가 400 을
    답해 화면 안에서 잡았을 때와 **같은 말을 해야** 하고(#480 의 축), 주소가 잘못된 것이라
    재시도 버튼을 붙이지 않는다.
  */
  test('오류 화면은 그대로다 — 재시도 버튼은 없다', async ({ page }) => {
    await page.goto(BAD)

    const main = page.getByRole('main')
    await expect(main).toContainText('요청 조건이 올바르지 않아요')
    await expect(main).toContainText('주소가 잘못되었거나 삭제된 장소예요')
    await expect(main.getByRole('link', { name: '장소 목록으로' })).toBeVisible()
    await expect(main.getByRole('button', { name: '다시 시도' })).toHaveCount(0)
  })

  /*
    **세던 것이 셋에서 하나로 줄었다** (#563). 이 문서 자체가 이제 400 으로 나간다 —
    `@PathVariable long` 이라 답이 400 으로 정해져 있는데 응답은 200 이었던 것을
    `proxy.ts` 가 고쳤다 (`docs/architecture-guide.md` §7). 브라우저는 4xx 문서에
    **자기 상태를 한 줄 찍는다**: 없앨 수 없고, 없애려면 상태 코드를 다시 틀리게 해야 한다.

    그래서 "0건" 이 아니라 **"문서 자신의 한 줄뿐"** 을 센다. #496 이 지키려던 것은
    `/places/abc` 하나에 상세·적합도·산책 안전 **API 400 이 3건** 나서 진짜 오류를 덮던
    일이고, 그 셋이 다시 나가면 같은 문장이 4줄이 되어 여기서 걸린다.
  */
  const DOCUMENT_400 = /status of 400/

  test('콘솔 오류가 문서 자신의 400 한 줄뿐이다 — API 400 셋이 진짜 오류를 덮었다', async ({
    page,
  }) => {
    const errors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })

    await page.goto(BAD)
    await expect(page.getByRole('main')).toBeVisible()
    await page.waitForTimeout(1000)

    // 400 과 무관한 오류는 한 줄도 없어야 한다
    expect(errors.filter((text) => !DOCUMENT_400.test(text))).toEqual([])
    // 400 줄은 문서 응답 하나뿐이다. 훅이 되살아나 API 400 이 나가면 여기가 늘어난다
    expect(errors.filter((text) => DOCUMENT_400.test(text))).toHaveLength(1)
  })

  /*
    **가드가 정상 주소까지 막으면 화면이 통째로 빈다.** 목 저장소의 첫 장소 id 를 쓴다
    (`place-data.ts` 의 `ID_BASE`) — Snowflake 18자리라 **`Number()` 로 바꾸면 정밀도를
    잃는 길이**이기도 하다. 판정을 문자열 패턴으로 둔 이유가 여기서 함께 지켜진다.

    상세는 서버가 프리페치해 브라우저 요청이 없을 수 있으므로, **적합도·산책 안전·기간
    혼잡도가 실제로 나가는지**를 본다 — 셋 다 클라이언트 전용이라 가드가 잘못 걸리면
    사라진다. 기간 혼잡도는 #430 에서 같은 가드를 복사해 왔다.
  */
  test('올바른 id 는 판정 조회가 그대로 나간다', async ({ page }) => {
    const calls: string[] = []
    page.on('request', (request) => {
      const { pathname } = new URL(request.url())
      if (/^\/api\/bff\/places\/\d+\/(suitability|walk-safety|congestions)$/.test(pathname)) {
        calls.push(pathname)
      }
    })

    await page.goto(`/places/${FIRST_MOCK_PLACE_ID}`)
    await expect(page.getByRole('main')).toBeVisible()
    await page.waitForTimeout(1000)

    expect(calls.length).toBeGreaterThan(0)
  })
})
