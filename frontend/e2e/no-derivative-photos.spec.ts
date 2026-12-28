import { expect, type Locator, type Page, test } from '@playwright/test'

import { messages } from '../src/lib/messages'

/**
 * 변경 금지 사진이 칸 안에 **전부** 그려지는지 잰다 (#1544).
 *
 * 사진은 같은 비율의 그림으로 바꿔 준다. 외부 서버 상태에 결과가 흔들리지 않게 한다.
 */
const LANDSCAPE = { id: '3066909', width: 940, height: 627 }
const PORTRAIT = { id: '3082070', width: 627, height: 940 }

/** mock 에서 첫 사진이 각각 가로 · 세로 변경 금지 사진인 곳 */
const PLACES = [
  { name: '가로', place: '212481712381923328', photo: LANDSCAPE },
  { name: '세로', place: '212481712381923333', photo: PORTRAIT },
]

/** 목록에서 대표 사진이 변경 금지인 두 곳. 하나는 세로로 바꿔 준다 (#1546) */
const LIST_LANDSCAPE = { id: '3066908', width: 940, height: 627 }
const LIST_PORTRAIT = { id: '2947286', width: 467, height: 700 }
const PHOTOS = [LANDSCAPE, PORTRAIT, LIST_LANDSCAPE, LIST_PORTRAIT]

const WIDTHS = [
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
]

type Box = { x: number; y: number; width: number; height: number }

async function servePhotos(page: Page) {
  await page.route('https://tong.visitkorea.or.kr/**', (route) => {
    const { width, height } =
      PHOTOS.find(({ id }) => route.request().url().includes(id)) ?? LANDSCAPE
    return route.fulfill({
      contentType: 'image/svg+xml',
      body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#7aa7c7" stroke="#c33" stroke-width="24"/></svg>`,
    })
  })
}

/**
 * 지도 SDK 를 빈 것으로 바꿔 준다. SDK 가 실패하면 화면이 목록 보기로 옮겨 가 미리보기가 서지 않는다.
 *
 * 키가 없는 환경에서도 돌게 브라우저 쪽 `process.env` 에 자리만 채운다. 어떤 호출이든 받아 주는
 * 객체라 지도는 그려지지 않는다. 여기서 보는 것은 미리보기의 사진뿐이다.
 */
async function serveEmptyMap(page: Page) {
  await page.addInitScript(() => {
    Object.assign(window, { process: { env: { NEXT_PUBLIC_KAKAO_JAVASCRIPT_KEY: 'e2e' } } })
  })
  await page.route('https://dapi.kakao.com/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `(() => {
        const anything = new Proxy(function () {}, {
          get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : key === 'then' ? undefined : anything),
          apply: () => anything,
          construct: () => anything,
        })
        const maps = new Proxy({}, {
          get: (_, key) => (key === 'load' ? (done) => done() : key === 'then' ? undefined : anything),
        })
        window.kakao = { maps }
      })()`,
    }),
  )
}

/** 안쪽 여백과 `object-contain` 을 반영해 사진이 실제로 칠해지는 자리 */
async function paintedBox(image: Locator): Promise<Box> {
  await expect(image).toHaveCSS('object-fit', 'contain')
  await expect
    .poll(() => image.evaluate((el) => (el as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
  return image.evaluate((el) => {
    const img = el as HTMLImageElement
    const box = img.getBoundingClientRect()
    const style = getComputedStyle(img)
    const [top, right, bottom, left] = [
      style.paddingTop,
      style.paddingRight,
      style.paddingBottom,
      style.paddingLeft,
    ].map(Number.parseFloat) as [number, number, number, number]
    const width = box.width - left - right
    const height = box.height - top - bottom
    const scale = Math.min(width / img.naturalWidth, height / img.naturalHeight)
    const painted = { width: img.naturalWidth * scale, height: img.naturalHeight * scale }
    return {
      x: box.x + left + (width - painted.width) / 2,
      y: box.y + top + (height - painted.height) / 2,
      ...painted,
    }
  })
}

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox()
  if (box === null) throw new Error('요소가 보이지 않는다')
  return box
}

for (const viewport of WIDTHS) {
  for (const { name, place, photo } of PLACES) {
    test(`${viewport.width} ${name} — 상세 대표 사진이 잘리지 않고 버튼에 덮이지 않는다`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport)
      await servePhotos(page)
      await page.goto(`/places/${place}`)

      const image = page.locator(`article img[src*="${photo.id}"]`).first()
      const painted = await paintedBox(image)
      expect(painted.width / painted.height).toBeCloseTo(photo.width / photo.height, 1)

      const share = page.getByRole('button', { name: messages.map.previewShare }).first()
      expect(overlaps(painted, await boxOf(share))).toBe(false)
    })
  }

  test(`${viewport.width} — 지도 미리보기에서 출처와 장수가 사진을 덮지 않는다`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await servePhotos(page)
    await serveEmptyMap(page)
    await page.goto(`/places?place=${PLACES[1]?.place}`)

    const preview = page.getByRole('region', { name: messages.map.previewLabel })
    // 고른 장소는 작은 카드로 먼저 서고, 누르면 사진까지 펼쳐진다
    await preview.getByRole('button', { name: messages.map.pickedExpand }).click()
    const painted = await paintedBox(preview.locator(`img[src*="${PORTRAIT.id}"]`).first())
    expect(
      overlaps(painted, await boxOf(preview.getByText(messages.place.photoSource).first())),
    ).toBe(false)
    expect(overlaps(painted, await boxOf(preview.getByText('1/4', { exact: true })))).toBe(false)
  })
}

/** 사진 칸은 `overflow-hidden` 이라, 칠해진 자리가 칸 안에 들면 잘린 곳이 없다 */
async function expectWhole(image: Locator, photo: { width: number; height: number }) {
  await image.scrollIntoViewIfNeeded()
  const painted = await paintedBox(image)
  const frame = await boxOf(image.locator('..'))
  expect(painted.width / painted.height).toBeCloseTo(photo.width / photo.height, 1)
  expect(painted.x).toBeGreaterThanOrEqual(frame.x)
  expect(painted.y).toBeGreaterThanOrEqual(frame.y)
  expect(painted.x + painted.width).toBeLessThanOrEqual(frame.x + frame.width)
  expect(painted.y + painted.height).toBeLessThanOrEqual(frame.y + frame.height)
}

for (const viewport of WIDTHS) {
  test(`${viewport.width} — 목록 · 홈 추천의 변경 금지 사진이 잘리지 않는다 (#1546)`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await servePhotos(page)

    await page.goto('/places?view=list&petAllowanceType=ALL')
    for (const photo of [LIST_LANDSCAPE, LIST_PORTRAIT]) {
      await expectWhole(page.locator(`#place-list img[src*="${photo.id}"]`).first(), photo)
    }

    await page.goto('/')
    const card = page.locator(`main img[src*="${LIST_LANDSCAPE.id}"]`).first()
    await expectWhole(card, LIST_LANDSCAPE)
  })
}
