import { expect, type Page, test } from '@playwright/test'

import { messages } from '../src/lib/messages'
import { denyGeolocation } from './helpers/geolocation'
import { leftMapView, mapFailedToList } from './helpers/map-fallback'

/**
 * 병원·약국 이름·주소 검색 — 이슈 #584.
 *
 * ### 왜 e2e 인가
 *
 * 검색은 **입력 → 제출 → URL → 목록**이 한 줄로 이어져야 뜻이 있다. 그 사슬의 어느
 * 고리도 node 환경 렌더 테스트로는 볼 수 없다 — 폼 제출도, `router.replace` 도, 바뀐
 * `searchParams` 로 다시 좁혀지는 목록도 실제 브라우저에서만 일어난다.
 * `place-search.spec.ts`(#431)와 같은 이유이고 같은 모양이다.
 *
 * **다른 점 하나: 이 화면은 서버로 검색어를 보내지 않는다.** 반경 안 전량을 받아 화면에서
 * 좁힌다(`facility-filters.ts`). 그래서 여기서 재는 것은 "요청이 나갔는가" 가 아니라
 * **"목록이 실제로 줄었는가"** 다.
 *
 * 목 데이터(`src/lib/api/mock/emergency-data.ts`)는 네 곳이다 — 제주24시동물병원 ·
 * 한라동물병원 · 서귀포동물병원 · 가까운약국.
 */
const SEARCH = messages.emergency.searchLabel

/**
 * 지금 보이는 시설 전부. 맨 앞 한 곳은 큰 칸(`FacilityFeature`)에, 나머지는 목록 행에 선다.
 *
 * `data-facility` 로 센다. 로딩 골격에는 이 표식이 없어 아직 조회 중일 때 "목록이 찼다" 로
 * 풀리지 않는다. `li` 로 세면 골격의 자리표시 행이 걸려 하이드레이션 전에 제출하게 된다.
 */
function rows(page: Page) {
  return page.locator('#emergency-list [data-facility]')
}

/** 지역 칩으로 시트를 열어 고르고 적용한다. `current` 는 칩에 지금 적힌 말이다 */
async function pickRegion(page: Page, current: string, next: string) {
  await page.getByRole('button', { name: current, exact: true }).click()
  await page.getByRole('radio', { name: next, exact: true }).click()
  await page.getByRole('button', { name: messages.place.filterApply, exact: true }).click()
}

const SEOGWIPO = messages.emergency.regionLabel.SEOGWIPO

/** 이름에만 있는 말 — 한라동물병원 한 곳 */
const BY_NAME = '한라'
/** 주소에만 있는 말 — 서귀포시의 한 곳 */
const BY_ADDR = '서귀포시'
const NO_MATCH = '존재하지않는시설ZZZ'

/**
 * **표본이 필요한 검색 케이스는 기본 필터를 열고 잰다** (#654 E-3).
 *
 * `openNowOnly` 가 기본 ON 이 되면서 목 네 곳 중 **둘이 감춰진다** — `서귀포동물병원`
 * (`openNow: null`, 진료시간 미등록)과 `가까운약국`(`openNow: false`). 주소 검색과
 * 유형 필터 조합이 그 둘을 표본으로 쓰고 있어 실제로 깨졌다.
 *
 * **여기서 재는 것은 검색 사슬이지 기본 필터값이 아니다.** 기본값이 바뀔 때마다 무관한
 * 테스트가 깨지면, 고치는 사람이 "검색이 깨졌나" 를 먼저 의심하느라 시간을 버린다.
 * 그래서 표본이 필요한 케이스는 **필터를 명시적으로 열고** 센다.
 *
 * **기본값 자체는 아래 `기본 «지금 진료 중» ON` describe 가 따로 잠근다** — 그쪽을 두지
 * 않고 이 파라미터만 더하면, 기본값이 통째로 되돌아가도 e2e 는 초록이다.
 *
 * 표본을 세지 않는 케이스(입력 값 되돌리기 · 0건 안내 · 모바일 노출)에는 붙이지 않는다 —
 * 필요 없는 파라미터가 붙으면 그 테스트가 무엇에 기대는지 읽는 사람이 헷갈린다.
 */
const OPEN_FILTER = 'openNowOnly=false'

/**
 * **목록이 실제로 찬 뒤에 잰다.** `/emergency` 는 서버 프리페치가 없고 좌표를 먼저 물어
 * (`getCurrentPosition`) 로딩 구간이 길다 — 골격만 있는 동안 센 0 은 검색 결과가 아니다.
 */
async function settled(page: Page): Promise<number> {
  await expect(rows(page).first()).toBeVisible()
  return rows(page).count()
}

test.describe('병원·약국 검색 (#584)', () => {
  test('엔터로 제출하면 URL 에 keyword 가 실리고 목록이 좁혀진다', async ({ page }) => {
    await page.goto(`/emergency?view=list&${OPEN_FILTER}`)

    const before = await settled(page)
    expect(before).toBeGreaterThan(1)

    await page.getByRole('searchbox', { name: SEARCH }).fill(BY_NAME)
    await page.getByRole('searchbox', { name: SEARCH }).press('Enter')

    await expect(page).toHaveURL(new RegExp(`keyword=${encodeURIComponent(BY_NAME)}`))
    await expect(rows(page)).toHaveCount(1)
  })

  test('검색 버튼으로도 같은 일이 일어난다', async ({ page }) => {
    await page.goto(`/emergency?view=list&${OPEN_FILTER}`)
    await settled(page)

    await page.getByRole('searchbox', { name: SEARCH }).fill(BY_NAME)
    await page.getByRole('button', { name: messages.emergency.searchAction, exact: true }).click()

    await expect(page).toHaveURL(new RegExp(`keyword=${encodeURIComponent(BY_NAME)}`))
    await expect(rows(page)).toHaveCount(1)
  })

  /* 이름과 주소를 한 건초더미로 본다 — 주소만으로도 찾혀야 한다 */
  test('주소의 말로도 찾는다', async ({ page }) => {
    await page.goto(`/emergency?view=list&${OPEN_FILTER}&keyword=${encodeURIComponent(BY_ADDR)}`)

    await expect(rows(page)).toHaveCount(1)
    await expect(rows(page).first()).toContainText('서귀포')
  })

  /*
    **검색어와 칩이 함께 걸린다.** 둘 중 하나만 적용되면 사용자는 자기가 건 조건이 조용히
    무시되는 화면을 본다.
  */
  test('검색어와 유형 필터가 함께 적용된다', async ({ page }) => {
    await page.goto(`/emergency?view=list&${OPEN_FILTER}&type=ANIMAL_PHARMACY`)

    const pharmacies = await settled(page)

    await page.getByRole('searchbox', { name: SEARCH }).fill(BY_NAME)
    await page.getByRole('searchbox', { name: SEARCH }).press('Enter')

    /* 약국 중에 "한라" 는 없다 — 0건 안내로 떨어진다 */
    expect(pharmacies).toBeGreaterThan(0)
    await expect(rows(page)).toHaveCount(0)
    await expect(page.getByRole('main')).toContainText(BY_NAME)
  })

  /*
    **입력은 URL 을 따라간다.** 뒤로가기·초기화가 `keyword` 를 바꿨는데 입력이 제 값을
    들고 있으면 화면에 보이는 검색어와 실제 조건이 갈린다.
  */
  test('주소로 직접 들어오면 입력에 검색어가 채워져 있다', async ({ page }) => {
    await page.goto(`/emergency?view=list&keyword=${encodeURIComponent(BY_NAME)}`)

    await expect(page.getByRole('searchbox', { name: SEARCH })).toHaveValue(BY_NAME)
  })

  /*
    **초기화가 검색어도 지운다.** 초기화는 `DEFAULT_FACILITY_FILTERS` 로 가고 그 안에서
    `keyword` 는 `null` 이다 — 검색어만 따로 남으면 "초기화했는데 결과가 그대로" 가 된다.
  */
  test('필터 초기화가 검색어까지 지운다', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`/emergency?view=list&keyword=${encodeURIComponent(BY_NAME)}&open24Only=true`)

    await page.getByRole('button', { name: messages.place.resetFilters }).first().click()

    await expect(page).not.toHaveURL(/keyword=/)
    await expect(page.getByRole('searchbox', { name: SEARCH })).toHaveValue('')
  })

  /*
    **지도로 넘어가도 조건이 남는다.** 지도 갈래에는 검색 입력을 두지 않았고(`/places` 와
    같은 판단) 조건은 URL 에 남는다. 그 전제가 깨지면 목록에서 좁혀 둔 검색이 지도로
    넘어갈 때 조용히 풀린다.
  */
  test('지도로 넘어가도 keyword 가 남는다', async ({ page }) => {
    await page.goto(`/emergency?view=list&keyword=${encodeURIComponent(BY_NAME)}`)

    await page.getByRole('link', { name: messages.emergency.viewMap }).click()

    await expect(page).toHaveURL(new RegExp(`keyword=${encodeURIComponent(BY_NAME)}`))
  })

  /*
    **375 에서도 검색이 보여야 한다** — 카드 머리에 둔 **유일한 근거**가 그것이다
    (필터 레일은 `hidden lg:block` 이라 거기 두면 1024 미만에서 사라진다). 나머지 케이스는
    전부 기본(데스크톱) 뷰포트라, 이 단언이 없으면 레일로 옮기는 변경이 조용히 통과한다.
  */
  test('모바일 폭에서도 목록 갈래에 검색이 보인다', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('/emergency?view=list')

    await expect(page.getByRole('searchbox', { name: SEARCH })).toBeVisible()
  })

  /* 0건이면 무엇으로 찾았는지 되돌려 주고, 지우는 길을 함께 준다 */
  test('0건이면 검색어를 되돌려 주고 지우는 버튼을 준다', async ({ page }) => {
    await page.goto(`/emergency?view=list&keyword=${encodeURIComponent(NO_MATCH)}`)

    await expect(page.getByRole('main')).toContainText(NO_MATCH)
    /* `reliefKeyword` 는 `{n}` 치환이라 앞부분으로 찾는다 */
    await expect(page.getByRole('button', { name: /검색어 지우면/ })).toBeVisible()
  })
})

/**
 * 지도 갈래의 검색 — 이슈 #584.
 *
 * `/places`(#431)가 "지도 갈래에는 두지 않는다" 로 접었던 결정을 뒤집은 자리다. 뒤집은
 * 이유는 **지도에서 검색어가 걸린 것을 알 방법이 없었다**는 것이라, 잴 것도 그것이다:
 * `?keyword=` 를 달고 들어오면 화면이 그 글자를 되돌려 주는가.
 *
 * **`?view=map` 을 명시한다** (#639). 기본 보기가 목록이 되면서 `/emergency` 만으로는
 * 지도 갈래에 닿지 않는다 — 생략하면 이 describe 가 통째로 목록 갈래를 재게 된다.
 *
 * **`MOCK_API=true` 라 카카오 SDK 는 뜨지 않는다** — #1289 부터 SDK 가 실패하면 **목록 보기로
 * 옮겨진다**(`helpers/map-fallback.ts`). 그래서 이 절이 재는 것은 **지도 갈래로 들어온 검색 · 필터
 * 조건이 옮겨진 목록까지 따라오고, 거기서 검색이 도는가** 다. 실제 SDK 위 오버레이 자리는 소스 단언이
 * 잠근다(`emergency-list-view.test.ts` — 지도 갈래는 검색을 두 자리에 둔다).
 */
test.describe('지도 갈래 검색 (#584)', () => {
  test('지도 갈래에도 검색이 있고 URL 의 검색어를 들고 있다', async ({ page }) => {
    await page.goto(`/emergency?view=map&keyword=${encodeURIComponent(BY_NAME)}`)

    await expect(page.getByRole('searchbox', { name: SEARCH }).first()).toHaveValue(BY_NAME)
  })

  /*
    **옮겨진 뒤에 친다.** 옮기기 전 지도 갈래의 입력에 채우면 그 값은 새 입력에 덮이고 엔터는 떨어져 나간
    노드로 간다(`helpers/map-fallback.ts`). 개수는 옮긴 목록(`#emergency-list`)에서 센다 — 위 목록 갈래
    절과 같은 `rows`.
  */
  test('지도를 못 띄우면 목록으로 옮겨지고, 필터가 따라오며 거기서 검색이 좁힌다', async ({
    page,
  }) => {
    await page.goto(`/emergency?view=map&${OPEN_FILTER}`)
    await mapFailedToList(page, leftMapView)

    await expect(page).toHaveURL(new RegExp(OPEN_FILTER))

    const list = rows(page)
    await expect(list.first()).toBeVisible()
    expect(await list.count()).toBeGreaterThan(1)

    const box = page.getByRole('searchbox', { name: SEARCH })
    await box.fill(BY_NAME)
    await box.press('Enter')

    await expect(page).toHaveURL(new RegExp(`keyword=${encodeURIComponent(BY_NAME)}`))
    await expect(list).toHaveCount(1)
  })

  /*
    **옮겨도 검색어가 따라와야 한다** — 잃으면 지도에서 건 검색이 목록으로 튕기는 순간 사라진다. 따라온
    검색어를 비우고 제출하면 풀린다(`normalizeKeyword` 가 빈 값을 `null` 로).
  */
  test('옮겨진 목록이 검색어를 들고 있고, 비우고 제출하면 풀린다', async ({ page }) => {
    await page.goto(`/emergency?view=map&keyword=${encodeURIComponent(BY_NAME)}`)
    await mapFailedToList(page, leftMapView)

    const box = page.getByRole('searchbox', { name: SEARCH })
    await expect(box).toHaveValue(BY_NAME)

    await box.fill('')
    await box.press('Enter')

    await expect(page).not.toHaveURL(/keyword=/)
  })
})

/**
 * 기본 «지금 진료 중» ON — 이슈 #654 (UI/UX 감사 E-3).
 *
 * ### 왜 e2e 인가
 *
 * 기본값 자체는 단위 테스트가 잰다(`emergency-section.test.ts` · `emergency-filters.test.ts`).
 * **여기서만 볼 수 있는 것은 «URL 파라미터 없이 들어왔을 때 실제로 무엇이 사라지는가»** 다 —
 * 기본값 상수 · URL 파서 · `applyFilters` · 렌더가 한 줄로 이어져야 성립하고, 그 사슬은
 * node 환경 렌더 테스트로 볼 수 없다.
 *
 * **이 describe 가 없으면 회귀를 못 막는다.** 위 검색 케이스들은 표본이 필요해
 * `openNowOnly=false` 를 싣고 있어서, 기본값이 통째로 `false` 로 되돌아가도 전부 초록이다.
 *
 * ### 감춰지는 것이 둘이고 이유가 다르다
 *
 * | 시설 | `openNow` | 왜 감춰지나 |
 * | --- | --- | --- |
 * | `가까운약국` | `false` | 지금 닫혀 있다 |
 * | `서귀포동물병원` | `null` | **판정할 수 없다** — 진료시간이 등록돼 있지 않다 |
 *
 * `null` 까지 감추는 것은 설계된 대가다 (세부명세 D11-4) — "지금 진료 중" 은 **확인된 곳만**
 * 보겠다는 뜻이라, 판정 못 한 곳을 넣으면 그 토글이 약속을 지키지 못한다. 둘을 함께 재는
 * 것은 그 판단이 조용히 뒤집히지 않게 하려는 것이다.
 */
test.describe('기본 «지금 진료 중» ON (#654 E-3)', () => {
  /** 서버가 진료중이라고 한 곳 */
  const OPEN = ['제주24시동물병원', '한라동물병원']
  /** `openNow` 가 `false`(닫힘) · `null`(판정 불가)인 곳 */
  const HIDDEN = ['가까운약국', '서귀포동물병원']

  /* 파라미터를 하나도 싣지 않는다 — 그것이 이 describe 의 전제다 */
  test('파라미터 없이 열면 진료중이 아닌 곳이 목록에 없다', async ({ page }) => {
    await page.goto('/emergency?view=list')

    // 문 연 곳이 적으면 그 아래에 다른 묶음(`data-later`)이 서므로 지금 문 연 곳만 본다 (#1547)
    const openRows = page.locator(
      '#emergency-list [data-facility]:not([data-later] [data-facility])',
    )
    await expect(openRows).toHaveCount(OPEN.length)
    for (const name of OPEN) await expect(openRows.filter({ hasText: name })).toHaveCount(1)
  })

  /* 진료시간을 모르는 곳은 문 연 곳과 섞지 않고 제목을 따로 단 묶음에 세운다 (#1547) */
  test('문 연 곳이 적으면 진료시간을 모르는 곳을 아래 묶음에 보여 준다', async ({ page }) => {
    await page.goto('/emergency?view=list')

    const later = page.locator('#emergency-list [data-later]')
    await expect(later).toContainText('서귀포동물병원')
    // 병원 탭이라 약국은 섞이지 않는다
    await expect(later).not.toContainText('가까운약국')
  })

  /* 끄면 돌아온다 — 감추는 것이지 버리는 것이 아니다 */
  test('openNowOnly=false 를 실으면 감춰졌던 곳이 나타난다', async ({ page }) => {
    // 유형 기본값이 동물병원이라 약국까지 보려면 전체로 연다
    await page.goto(`/emergency?view=list&${OPEN_FILTER}&type=ALL`)

    const list = page.locator('#emergency-list')
    await expect(rows(page).first()).toBeVisible()

    for (const name of [...OPEN, ...HIDDEN]) await expect(list).toContainText(name)
  })

  /*
    **기본값은 URL 에서 생략한다** (architecture-guide.md §10 · 세부명세 D11-5).

    `openNowOnly` 는 기본이 `true` 라 **꺼짐이 실리고 켜짐이 빠진다** — 방향이 다른 축들과
    반대다. `if (filters.openNowOnly)` 로 두면 끈 것이 URL 에 남지 않아 새로고침·공유에서
    도로 켜지고, 반대로 켜짐을 실으면 "빈 URL = 기본 상태" 규약이 깨진다.

    **토글을 실제로 왕복시켜 잰다.** 파서만 보면 단위 테스트와 같은 것을 두 번 재는 것이고,
    깨지는 자리는 칩/레일이 만든 URL 이다.
  */
  test('기본 상태에서는 URL 에 openNowOnly 키가 실리지 않는다', async ({ page }) => {
    await page.goto('/emergency?view=list')
    await expect(rows(page).first()).toBeVisible()
    await expect(page).not.toHaveURL(/openNowOnly/)

    const toggle = page
      .getByRole('group', { name: messages.emergency.narrowGroupLabel })
      .getByRole('button', { name: new RegExp(messages.emergency.openNow) })
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')

    await toggle.click()
    await expect(page).toHaveURL(/openNowOnly=false/)

    await toggle.click()
    await expect(page).not.toHaveURL(/openNowOnly/)
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  })
})

/**
 * 목록 우선 · 위치 폴백 머리 — 이슈 #639 (UI/UX 감사 E-1 · E-2).
 *
 * ### 왜 e2e 인가
 *
 * 재는 것이 전부 **실제 뷰포트 안의 자리와 크기**다 — 첫 화면에 무엇이 서는가, 버튼이
 * 스크롤 없이 보이는가, 44px 인가, 권역을 누르면 기준 줄이 실제로 바뀌는가. node 환경
 * 렌더 테스트는 문자열만 보므로 이 중 어느 것도 볼 수 없다.
 *
 * **위치 권한은 거부로 고정한다** (`denyGeolocation`). 폴백 머리는 권한이 없을 때만
 * 서는 블록이라, 권한 상태가 실행마다 흔들리면 스펙이 무엇을 재는지가 흔들린다.
 */
test.describe('긴급 시설 목록 우선 (#639)', () => {
  /** 세부명세 D1 이 첫 화면 계산에 쓴 실측 폭·높이 */
  const PHONE = { width: 390, height: 844 }

  test.beforeEach(async ({ page }) => {
    await denyGeolocation(page)
    await page.setViewportSize(PHONE)
  })

  /*
    **기본 보기가 목록이다.** 예전에는 `/emergency` 가 지도로 열려 첫 화면이 클러스터
    알약이 겹친 캔버스였다 — 읽을 수 있는 것이 하나도 없었다.
  */
  test('첫 화면에 지도 캔버스가 없고 카드 제목이 보인다', async ({ page }) => {
    await page.goto('/emergency')

    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(rows(page).first()).toBeVisible()
    await expect(page.locator('.map-canvas-height')).toHaveCount(0)
  })

  /*
    **가장 급한 행동이 가장 높은 위계다** (E-2). 예전에는 목록 위에 얹힌 secondary
    버튼이라 스크롤을 내리면 사라졌다.
  */
  test('내 위치 버튼이 스크롤 없이 보이고 44px 다', async ({ page }) => {
    await page.goto('/emergency')

    const locate = page.getByRole('button', { name: messages.emergency.locateCta })
    await expect(locate).toBeVisible()

    expect(await page.evaluate(() => window.scrollY)).toBe(0)

    const box = await locate.boundingBox()
    expect(box).not.toBeNull()
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
    // 첫 화면 안에 통째로 들어와야 "스크롤 없이 보인다" 가 참이다
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(PHONE.height)
  })

  /*
    **권역을 고르면 기준점이 옮겨 가고 거리가 되살아난다.** 제주 중심 폴백은 사용자가
    고르지 않은 자리라 거리를 감추지만, 권역은 직접 고른 자리다.
  */
  test('권역을 고르면 기준 줄이 바뀌고 거리가 되살아난다', async ({ page }) => {
    await page.goto('/emergency')

    const main = page.getByRole('main')
    await expect(main).toContainText(messages.emergency.basisJeju)

    await pickRegion(page, messages.emergency.regionNone, SEOGWIPO)

    await expect(main).toContainText('서귀포 기준')
    await expect(rows(page).first()).toContainText(/\d+(\.\d+)?km|\d+m/)
  })

  /*
    **폴백 머리가 서도 첫 화면에 행이 남는다** (D1 — 위치 블록 약 140px). 머리가 화면을
    다 먹으면 "목록 우선" 이 이름뿐이 된다.

    **시각을 진료시간 안으로 고정한다.** 목 병원은 늘 `openNow: true` 인데 진료시간은 19시까지라,
    저녁에 돌리면 둘이 어긋난다는 안내가 붙어 행이 80px 길어진다.
  */
  test('첫 화면 안에 시설 행이 둘 이상 보인다', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-23T10:00:00+09:00'))
    await page.goto('/emergency')
    await expect(rows(page).first()).toBeVisible()

    const boxes = await rows(page).evaluateAll((nodes) =>
      nodes.map((node) => {
        const rect = node.getBoundingClientRect()
        return rect.top + rect.height
      }),
    )

    expect(boxes.filter((bottom) => bottom <= PHONE.height).length).toBeGreaterThanOrEqual(2)
  })
})

/**
 * 권역의 URL 직렬화 — 이슈 #674 (세부명세 D3-3).
 *
 * ### 왜 e2e 인가
 *
 * 이전에는 `regionCode` 가 컴포넌트 state 라 **새로고침 한 번에 고른 기준이 말없이
 * 사라졌다.** 그 사슬(클릭 → URL → 새로고침 → 다시 읽기)은 실제 내비게이션이 있어야
 * 재현되므로 node 환경 렌더 테스트로는 볼 수 없다 — `emergency-filters.test.ts` 가
 * 파싱·직렬화 자체는 이미 잠갔고, 여기서 재는 것은 **그 값이 실제로 화면을 되돌리는가**다.
 *
 * **위치 권한은 거부로 고정한다** — 권역 세그먼트가 서는 전제다.
 *
 * **지도 재검색이 `regionCode` 를 함께 지우는 갈래는 여기에 없다.** `MOCK_API=true` 인
 * e2e 환경에서 `/emergency` 의 지도 갈래는 항상 카카오 SDK 폴백으로 떨어져(위 "지도 갈래
 * 검색 (#584)" 주석) 실제 지도 `bounds`·"이 지역에서 재검색" 버튼에 닿지 못한다 — 그
 * 버튼은 `emergency-map-view.tsx` 의 진짜 지도 렌더 분기에만 있다. 그 갈래는
 * `use-emergency-board.ts` 의 `researchAt` 코드로만 고정돼 있다(코드 리뷰 근거 — 이 훅은
 * `docs/testing-guide.md` §1 규칙대로 순수 함수로 뽑혀 있지 않아 node 환경에서도 잴 수
 * 없다). 후속으로 `researchAt`/`researchAtRegion` 을 순수 판단 함수로 뽑아내면 그때
 * node 테스트로 옮길 수 있다.
 */
test.describe('권역의 URL 직렬화 (#674)', () => {
  test.beforeEach(async ({ page }) => {
    await denyGeolocation(page)
  })

  test('`?region=SEOGWIPO` 로 직접 들어오면 그 권역으로 열린다', async ({ page }) => {
    await page.goto('/emergency?region=SEOGWIPO')

    await expect(page.getByRole('main')).toContainText('서귀포 기준')
    await expect(page.getByRole('button', { name: SEOGWIPO, exact: true })).toBeVisible()
  })

  /** 화이트리스트 폴백 — 잘못된 값은 미선택으로 떨어진다. 첫 권역으로 떨어지지 않는다 */
  test('잘못된 권역 값은 미선택으로 열린다', async ({ page }) => {
    await page.goto('/emergency?region=zzz')

    const main = page.getByRole('main')
    await expect(main).toContainText(messages.emergency.basisJeju)
    await expect(
      page.getByRole('button', { name: messages.emergency.regionNone, exact: true }),
    ).toBeVisible()
  })

  test('권역 칩을 누르면 URL 에 `region` 이 실린다', async ({ page }) => {
    await page.goto('/emergency')

    await pickRegion(page, messages.emergency.regionNone, SEOGWIPO)

    await expect(page).toHaveURL(/region=SEOGWIPO/)
  })

  /*
    **이 이슈의 본 갈래다.** #674 재현 표 2행("새로고침 → 권역 소실")을 그대로 뒤집는다 —
    클릭 → 새로고침까지 실제 내비게이션을 거친 뒤에도 기준 줄이 같은 문구를 말해야 한다.
  */
  test('권역을 고르고 새로고침해도 기준 줄이 그대로다', async ({ page }) => {
    await page.goto('/emergency')

    await pickRegion(page, messages.emergency.regionNone, SEOGWIPO)
    await expect(page).toHaveURL(/region=SEOGWIPO/)

    await page.reload()

    await expect(page.getByRole('main')).toContainText('서귀포 기준')
    await expect(page.getByRole('button', { name: SEOGWIPO, exact: true })).toBeVisible()
  })

  /** 되돌리는 길은 시트의 첫 칸이다 */
  test('지역 시트에서 제주 중심을 고르면 해제되고 URL 에서 `region` 이 빠진다', async ({
    page,
  }) => {
    await page.goto('/emergency?region=SEOGWIPO')

    await pickRegion(page, SEOGWIPO, messages.emergency.regionNone)

    await expect(page).not.toHaveURL(/region=/)
    await expect(page.getByRole('main')).toContainText(messages.emergency.basisJeju)
  })
})
