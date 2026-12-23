/**
 * 라우트 상태 파일(`error.tsx` · `not-found.tsx` · `loading.tsx`)의 표면 계약 —
 * 이슈 #475 (#455 로드맵 12번).
 *
 * **소스를 문자열로 읽는다.** `error.tsx` 는 `retry` 콜백을 받는 클라이언트 경계고
 * `not-found.tsx` · `loading.tsx` 는 Next 가 세그먼트에 꽂는 규약 파일이라, node 환경에서
 * 라우트로서 렌더할 방법이 없다 (`testing-guide.md` §1). 여기서 지키려는 것도 렌더 결과가
 * 아니라 **표면 계약**이다 — 무엇이 바닥이고 무엇이 카드이며 인셋과 폭이 어느 값인가.
 * `ai-plan-surface.test.ts` · `plan-create-surface.test.ts` 와 같은 방식이다.
 *
 * **주석을 걷은 사본에 대해 단언한다.** 이 저장소의 주석은 근거를 길게 적어 클래스명·
 * 컴포넌트명이 주석 안에 그대로 등장한다 — 걷지 않으면 **주석 문자열에 속아 통과한다**
 * (#451 의 전례). `strip` 을 빼고 돌려 **실제로 확인한** 것만 적는다:
 *
 * - `md:px-10` — `mypage/error.tsx` 주석이 예전 값을 인용해 인셋 단언이 뒤집힌다.
 * - `ErrorState` · `onRetry` — `not-found.tsx` 셋의 주석이 "재시도 버튼을 쓰지 않는다" 를
 *   설명하며 두 이름을 적어, "재시도 경로가 없다" 가 뒤집힌다.
 * - **카드를 그리는 여덟의 `<Surface … title={messages.…}>`** — 여덟 파일의 주석이 정상
 *   화면의 열기 태그를 그대로 인용한다. 걷지 않으면 **카드를 지워도** 아래 "정상 화면과
 *   같은 카드를 그린다" 가 통과한다 (뮤테이션으로 확인).
 *
 * 백틱으로 감싼 `` `Surface` `` 는 `<` 가 없어 어떤 단언에도 걸리지 않고, `rail-layout` 은
 * 주석에 자주 나오지만 그 문자열을 보는 단언이 없다 — 걷지 않아도 아무것도 바뀌지 않는다.
 *
 * ### 여기서 잠그는 결정 셋
 *
 * 1. **카드 판정은 그 세그먼트의 정상 화면을 따른다.** 정상 화면이 상태(로딩·오류·빈)를
 *    카드에 담으면 라우트 경계도 담고, 담지 않으면 경계도 담지 않는다 — `loading.tsx` 가
 *    "실화면과 같은 층으로 그린다" 를 고른 것과 같은 원리다. **판정 3문의 ③("담는 항목이
 *    둘 이상인가")을 "지금 담긴 자식 수" 로 읽지 않는다**: 그렇게 읽으면 정상 화면의
 *    카드들도 전부 카드가 아니어야 한다. ③ 은 그 면이 **화면의 답을 담는 역할인가**를
 *    묻는다. 그래서 카드와 그 이름표를 **정상 화면 쪽과 쌍으로** 단언한다 — 정상 화면이
 *    카드를 걷으면 경계 단언도 같이 깨져야 한다 (#464 폭 드리프트를 잡은 방식).
 * 2. **인셋은 `card`(16/20)다.** 카드 안이므로 카드 인셋이고, 카드가 없는 넷도 정상 화면의
 *    글줄과 같은 세로선에 서야 전환이 튀지 않는다 (#443 · #447 · #451 의 페이지 머리와
 *    같은 자리). 하드코딩 문자열 금지 — `md:px-6` 은 #386 이 걷은 폐기값이다.
 *    카드 없는 넷은 정상 화면 쪽이 `inset` 기본값 `main`(40) 에 캡도 없어 갈려 있었는데,
 *    **#480 이 경계 쪽(캡 + 44)으로 맞췄다** — 이 파일이 양쪽에 같은 단언을 걸어 잠근다.
 * 3. **폭은 그 세그먼트의 정상 화면에서 온다.** 정상 화면 쪽 값까지 함께 잠근다 —
 *    #464 가 반려견 폼을 512 → 672 로 넓혔을 때 `page.tsx` 만 따라가고 상태 파일 둘이
 *    `max-w-lg` 에 남아 있었다. 한쪽만 보는 단언은 그 드리프트를 못 잡는다.
 *
 * ### 여기에 없는 것 — `Canvas` 바닥 높이 (#456③ 에서 해결됐다)
 *
 * 상태 파일은 대개 한 화면을 못 채워 L0 회색이 콘텐츠 높이에서 끊기고 그 아래로 흰
 * 페이지가 보였다. **`min-h` 를 여기서 주지 않는다**는 판단은 그대로 유효하다 —
 * 레이아웃에 한 번 거는 규칙이고, 이미 3a 인 화면들(짧은 `/pets` · 빈 `/favorites`)도
 * 같은 증상이라 이 이슈가 만든 문제가 아니었다. 상태 파일에만 달면 같은 규칙이 열두
 * 곳으로 갈린다. (#475 본문이 "겹치면 #456 을 먼저 하는 편이 나을 수 있다 — 착수 전에
 * 판단해라" 를 요구한 것에 대한 답이 이 문단이다.)
 *
 * **#456③ 이 그 규칙을 `app/(main)/layout.tsx` 한 곳에 놓았다** —
 * `src/components/main-layout-surface.test.ts` 가 잠근다. 상태 파일 중 어느 것도 높이를
 * 스스로 정하지 않으므로 이 파일은 그대로다.
 */
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { openingTags, readSource, readSourceWithoutComments as code } from '@/test/source'

const APP_DIR = fileURLToPath(new URL('../../app', import.meta.url))

function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** `<EmptyState …>` · `<ErrorState …>` 의 열기 태그 — 스캐너는 `src/test/source.ts` 가 갖는다 */
function stateTags(source: string): string[] {
  return openingTags(source, /<(?:Empty|Error)State\b/g)
}

/**
 * `<Surface … {probe} …>` 의 열기 태그를 찾는다.
 *
 * `[^>]*` 는 줄바꿈도 먹으므로 여러 줄로 쓴 열기 태그에 그대로 걸린다 — 정상 화면은
 * prop 을 줄마다 쓰고 경계 파일은 한 줄로 쓰지만 **같은 정규식이 둘 다 문다.**
 */
function surfaceTag(probe: string): RegExp {
  return new RegExp(`<Surface\\b[^>]*${escapeRegExp(probe)}`)
}

/**
 * 카드 판정 — **정상 화면이 소유한다.**
 *
 * `kind: 'card'` 는 정상 화면이 상태를 `Surface` 안에서 그리는 세그먼트다. `probes` 는
 * 그 카드의 이름표와 `lead` 여부이고, **경계 파일과 정상 화면에 똑같이 단언한다.**
 *
 * `kind: 'none'` 은 정상 화면이 상태를 L0 위에 바로 그리는 세그먼트다. 정상 화면 쪽은
 * "상태 컴포넌트를 감싸지 않고 그대로 반환한다" 로 잠근다 — 거기에 `Surface` 가 끼면
 * 이 단언이 먼저 깨지고, 그때 경계도 함께 옮긴다.
 */
type CardContract =
  | {
      kind: 'card'
      /** 열기 태그 안에 있어야 하는 조각들 — 이름표는 정상 화면과 **같은 `messages` 키** */
      probes: string[]
      /** 이름표의 출처 */
      source: string
    }
  | { kind: 'none'; source: string }

type StateFile = {
  /** 라우트 상태 파일 */
  path: string
  /** `SurfaceStack` 에 붙는 폭 클래스 (`content-container` 는 1440 캡) */
  width: string
  /** 상태 컴포넌트 — 404 는 `EmptyState`(재시도 없음), 일시 장애는 `ErrorState` */
  state: 'EmptyState' | 'ErrorState'
  /** 폭의 출처가 되는 정상 화면 소스와 거기 있어야 하는 값 */
  widthSource: { path: string; contains: string }
  /**
   * 이 경계의 `h1` 이 쓰는 `messages` 키 — **정상 화면의 `h1` 과 같아야 하는 경우에만** 준다.
   *
   * 일곱이 그렇다. 나머지 여섯 중 다섯은 정상 화면 쪽 `page.tsx` 에 `h1` 이 없어 비교
   * 대상이 없다: 상세 넷(`places/[placeId]` · `plans/[planId]`)은 경계가 **오류 전용 이름**
   * (`detailErrorTitle` · `detailNotFoundTitle`)을 쓰고, AI 작업 상태는 `h1` 을
   * 뷰 컴포넌트가 그린다. 그쪽은 화면 이름을 물려받는 계약이 아니다.
   *
   * **`pets/[petId]/not-found.tsx` 는 비교 대상이 있는데도 주지 않는다** (#980). 이 계약은
   * 화면이 살아 있다가 예외로 죽은 `error.tsx` 의 것이다(#481) — 없는 반려견에는 수정할
   * 화면이 없고, 탭은 #676 부터 상태(`notFoundTitle`)를 말한다. 그 짝은
   * `app/resource-state-title.test.ts` 가 잠근다.
   *
   * **#481 이 이 필드를 요구했다.** 마이페이지 경계 하나가 셋을 덮던 시절, 폼 화면에서
   * 예외가 뜨면 문서 최상위 제목이 `내 정보` 로 바뀌었다 — 폭보다 이쪽이 더 나쁘다.
   * 폭만 잠근 단언은 그 증상을 못 잡았다 (뮤테이션으로 확인).
   */
  heading?: string
  card: CardContract
}

/**
 * **`rail-layout` 인 세 화면은 `content-container` 를 쓴다.** 정상 화면은 좌 레일 +
 * 우 본문 2단이지만 예외 화면에는 레일이 없고, grid 를 그대로 쓰면 내용이 첫 열
 * (`/places` 는 280, 상세 둘은 400)에 갇힌다. `globals.css` 가
 * `.content-container, .rail-layout` 한 규칙으로 1440 캡과 가운데 정렬을 공유하므로,
 * grid 절반만 빼면 컨테이너는 정확히 같다 (아래 별도 단언).
 */
const STATE_FILES: StateFile[] = [
  {
    path: 'app/(main)/pets/[petId]/not-found.tsx',
    width: 'mx-auto w-full max-w-2xl',
    state: 'EmptyState',
    widthSource: { path: 'app/(main)/pets/[petId]/page.tsx', contains: 'max-w-2xl' },
    card: {
      kind: 'card',
      probes: ['aria-label={messages.pet.editTitle}'],
      source: 'src/features/pet/pet-edit-view.tsx',
    },
  },
  {
    path: 'app/(main)/places/[placeId]/not-found.tsx',
    width: 'content-container',
    state: 'EmptyState',
    widthSource: {
      path: 'src/features/place/place-detail-section.tsx',
      contains: 'content-container',
    },
    card: { kind: 'none', source: 'src/features/place/place-detail-section.tsx' },
  },
  {
    path: 'app/(main)/plans/[planId]/error.tsx',
    width: 'content-container',
    state: 'ErrorState',
    widthSource: { path: 'src/features/plan/plan-detail-view.tsx', contains: 'content-container' },
    card: { kind: 'none', source: 'src/features/plan/plan-detail-view.tsx' },
  },
  {
    path: 'app/(main)/plans/[planId]/not-found.tsx',
    width: 'content-container',
    state: 'EmptyState',
    widthSource: { path: 'src/features/plan/plan-detail-view.tsx', contains: 'content-container' },
    card: { kind: 'none', source: 'src/features/plan/plan-detail-view.tsx' },
  },
]

/**
 * **전체 오류 화면** — 정상 화면의 카드 · 폭을 따르지 않는다. 가운데에 강아지와 `다시 시도`
 * · `홈으로` 가 선다 (`ErrorState full`). 지키는 것은 랜드마크 · 문서 이름 · 재시도다.
 */
const FULL_BOUNDARIES: Array<{
  path: string
  /** 경계의 `h1` 이 쓰는 키 */
  heading: string
  /** 같은 이름을 쓰는 정상 화면. 정상 화면에 그 이름이 없으면 `null` */
  normal: { path: string; contains: string } | null
}> = [
  {
    path: 'app/(main)/ai-plans/jobs/[jobId]/error.tsx',
    heading: 'messages.aiPlan.pageErrorTitle',
    normal: null,
  },
  {
    path: 'app/(main)/ai-plans/new/error.tsx',
    heading: 'messages.aiPlan.createTitle',
    normal: {
      path: 'src/features/ai-plan/ai-plan-create-view.tsx',
      contains: 'title={messages.aiPlan.createTitle}',
    },
  },
  {
    path: 'app/(main)/favorites/error.tsx',
    heading: 'messages.favorite.listTitle',
    normal: {
      path: 'src/features/favorite/favorite-list-section.tsx',
      contains: 'title={messages.favorite.listTitle}',
    },
  },
  {
    path: 'app/(main)/mypage/error.tsx',
    heading: 'messages.member.myPageTitle',
    normal: {
      path: 'app/(main)/mypage/(root)/page.tsx',
      contains: '<h1 className="sr-only">{messages.member.myPageTitle}</h1>',
    },
  },
  /* 마이페이지 세그먼트는 경계가 둘이다 — 비밀번호 화면의 이름이 `내 정보` 로 바뀌면 안 된다 (#481) */
  {
    path: 'app/(main)/mypage/password/error.tsx',
    heading: 'messages.member.passwordTitle',
    normal: {
      path: 'app/(main)/mypage/password/page.tsx',
      contains: '<h1 className="sr-only">{messages.member.passwordTitle}</h1>',
    },
  },
  {
    path: 'app/(main)/pets/(list)/error.tsx',
    heading: 'messages.pet.listTitle',
    normal: {
      path: 'app/(main)/pets/(list)/page.tsx',
      contains: '<h1 className="sr-only">{messages.pet.listTitle}</h1>',
    },
  },
  {
    path: 'app/(main)/pets/[petId]/error.tsx',
    heading: 'messages.pet.editTitle',
    normal: { path: 'app/(main)/pets/[petId]/page.tsx', contains: '{messages.pet.editTitle}</h1>' },
  },
  {
    path: 'app/(main)/places/(list)/error.tsx',
    heading: 'messages.place.pageTitle',
    normal: {
      path: 'app/(main)/places/(list)/page.tsx',
      contains: 'title={messages.place.pageTitle}',
    },
  },
  {
    path: 'app/(main)/places/[placeId]/error.tsx',
    heading: 'messages.place.detailErrorTitle',
    normal: null,
  },
]

const CARDED = STATE_FILES.filter((file) => file.card.kind === 'card')
const UNCARDED = STATE_FILES.filter((file) => file.card.kind === 'none')

type LoadingFile = {
  path: string
  /**
   * **가로 배치는 정상 화면과 같아야 한다.** 형제 셋은 폭을 `SurfaceStack` 에 주지만
   * `/places` 는 2단이라 폭·캡이 `Canvas` 의 grid 에 있다 — 어느 쪽이든 **정상 화면과
   * 같은 클래스를 같은 자리에** 건다. 어긋나면 로딩이 끝나는 순간 카드가 옆으로 뛴다.
   */
  layout: { on: 'Canvas' | 'SurfaceStack' | 'div'; className: string }
  /** 그 배치의 출처가 되는 정상 화면 */
  layoutSource: string
}

/** 실화면의 카드를 흉내 내므로 **정상 화면과 같은 카드를 그린다** */
const LOADING_FILES: LoadingFile[] = [
  /*
    **홈 · 일정 목록 · 올레 목록 · 병원·약국 넷이 #907 로 들어왔다.** 홈은 `(home)`, 일정·올레
    목록은 `(list)` 그룹 안이다 — `loading.tsx` 는 하위 세그먼트까지 감싸므로 `notFound()`
    를 던지는 상세의 조상에 둘 수 없다 (`architecture-guide.md` §7). 홈과 병원·약국은 grid 가
    `Canvas` 가 아니라 안쪽 요소에 있어 그 요소를 짝으로 잠근다.
  */
  {
    path: 'app/(main)/(home)/loading.tsx',
    layout: {
      on: 'div',
      className:
        'content-container flex flex-col gap-11 pt-6 pb-12 md:gap-14 md:px-10 md:pt-8 md:pb-16',
    },
    layoutSource: 'src/features/home/home-view.tsx',
  },
  {
    path: 'app/(main)/pets/(list)/loading.tsx',
    layout: { on: 'SurfaceStack', className: 'content-container' },
    layoutSource: 'app/(main)/pets/(list)/page.tsx',
  },
]

describe('라우트 상태 파일이 3층 표면 위에 선다 (#475)', () => {
  it.each(STATE_FILES)('$path — Canvas 가 main 이고 바닥을 깐다', ({ path }) => {
    const source = code(path)

    expect(source).toContain("from '@/components/surface'")
    expect(source).toContain('<Canvas as="main" id="main-content">')
    /* 2a 흰 페이지의 흔적 — `<main className="mx-auto max-w-… px-4 py-6 …">` */
    expect(source).not.toMatch(/<main[\s>]/)
  })

  it.each(STATE_FILES)(
    '$path — 폭이 Canvas 가 아니라 SurfaceStack 에 붙는다',
    ({ path, width }) => {
      const source = code(path)

      expect(source).toContain(`<SurfaceStack className="${width}">`)
      /* 바닥은 전폭이어야 한다 (§0) — 폭이 `Canvas` 로 올라가면 컨테이너 바깥이 흰색으로 남는다 */
      expect(source).not.toMatch(/<Canvas[^>]*(max-w-|content-container)/)
    },
  )

  /*
    **인셋은 `main`(16/40)이 아니라 `card`(16/20)다.** `md:px-6` 은 #386 이 걷은
    폐기값이라 한 자리도 남으면 안 된다.
  */
  it.each(STATE_FILES)('$path — 상태 컴포넌트가 inset="card" 를 받는다', ({ path, state }) => {
    const source = code(path)

    expect(source).toMatch(new RegExp(`<${state}\\b[^>]*inset="card"`, 's'))
    expect(source).not.toContain('inset="main"')
    expect(source).not.toContain('md:px-6')
    expect(source).not.toContain('md:px-10')
    expect(source).not.toContain('md:py-8')
  })

  /*
    **`h1` 이 없으면 문서의 최상위 제목이 상태 컴포넌트의 `h2` 가 된다** (#451 · #473 이
    같은 이유로 `h1` 을 세웠다). 보이는 제목은 그 `h2` 가 이미 그리므로 `sr-only` 다 —
    `loading.tsx` 넷과 같은 방식이고, 같은 말이 두 번 들리는 거래는 #453 · #473 이
    이미 받아들였다.
  */
  it.each(STATE_FILES)('$path — h1 이 sr-only 로 하나 선다', ({ path }) => {
    const source = code(path)

    expect(source.match(/<h1\b/g)).toHaveLength(1)
    expect(source).toContain('<h1 className="sr-only">')
  })

  /*
    **404 에 재시도 버튼을 붙이지 않는다** (`frontend/CLAUDE.md` 절대 규칙 ·
    `api-integration-guide.md` §3). `EmptyState` 에 `onRetry` 슬롯이 없다는 것과 별개로,
    상태 파일이 `ErrorState` 를 잘못 고르면 버튼이 되살아난다.
  */
  it.each(STATE_FILES.filter((file) => file.path.endsWith('not-found.tsx')))(
    '$path — 재시도 경로가 없다',
    ({ path }) => {
      const source = code(path)

      expect(source).not.toContain('ErrorState')
      expect(source).not.toContain('onRetry')
      expect(source).not.toContain("'use client'")
    },
  )

  /*
    **재시도는 `reset` 이 아니라 `retry` 다** (#918). `reset` 은 경계의 오류 상태만 지우고
    이미 받은 RSC 응답으로 다시 그려, `page.tsx` 의 서버 조회에서 난 예외가 그대로 또
    터진다 — 버튼이 사실상 아무 일도 하지 않았다. `retry` 는 `router.refresh()` 뒤 그린다.

    이 표는 `STATE_FILES` 가 아니라 **`app/` 을 훑어** 만든다. `STATE_FILES` 는 폭·카드를
    정상 화면과 짝지을 수 있는 경계만 담아 `shared-plans/[token]` 과 #907 의 루트 경계
    셋이 빠져 있다 — 새 경계가 `reset` 으로 태어나도 거기서는 안 걸린다.
  */
  const ERROR_BOUNDARIES = (readdirSync(APP_DIR, { recursive: true }) as string[])
    // 윈도에서는 `readdirSync` 가 `\\` 로 돌려준다 — 정규식과 `STATE_FILES` 의 `/` 로 맞춘다 (#967)
    .map((entry) => entry.replaceAll('\\', '/'))
    .filter((entry) => /(?:^|\/)(?:global-)?error\.tsx$/.test(entry))
    .map((entry) => `app/${entry}`)
    .sort()

  it('오류 경계를 빠짐없이 찾았다 — 세그먼트 열하나 + 루트 셋', () => {
    expect(ERROR_BOUNDARIES).toHaveLength(14)
    for (const { path } of [...STATE_FILES, ...FULL_BOUNDARIES].filter((file) =>
      file.path.endsWith('error.tsx'),
    )) {
      expect(ERROR_BOUNDARIES).toContain(path)
    }
  })

  it.each(ERROR_BOUNDARIES)('%s — 재시도가 retry 를 부른다', (path) => {
    const source = code(path)

    expect(source).toContain("'use client'")
    /* 루트 경계는 `EmptyState` 라 재시도가 버튼의 `onClick` 이다 — 배선은 같은 `retry` 다 */
    expect(source).toContain(path === 'app/error.tsx' ? 'onClick={retry}' : 'onRetry={retry}')
    expect(source).not.toContain('reset')
  })
})

/*
  **`h1` 은 화면의 이름이다 — 경계가 그것을 바꾸면 안 된다** (#481).

  마이페이지 경계 하나가 세그먼트 셋을 덮던 시절, 비밀번호를 바꾸던 중 예외가 나면
  문서 최상위 제목이 `내 정보` 로 바뀌었다. 스크린리더에는 지금 어느 화면에서 실패했는지가
  **폭보다 먼저** 전해진다. 폭만 잠근 단언은 그 증상을 못 잡는다 — 뮤테이션으로 확인했다
  (`h1` 키를 루트 값으로 되돌려도 122개가 전부 초록이었다).

  `STATE_FILES` 중 셋만 본다. 나머지는 정상 화면 `page.tsx` 에 `h1` 이 없어 비교 대상이 없고,
  반려견 404 경계는 화면 이름이 아니라 상태를 말한다 (#980 — `heading` 필드 주석).
*/

/**
 * **카드 판정은 그 세그먼트의 정상 화면이 소유한다** (#475).
 *
 * 정상 화면이 상태를 카드에 담으면 라우트 경계도 담고, 담지 않으면 경계도 담지 않는다.
 * **그래서 양쪽에 같은 단언을 건다** — 정상 화면이 카드를 걷거나 이름표를 바꾸면 경계
 * 단언이 같이 깨져야 한다. 한쪽만 보는 단언이 #464 폭 드리프트를 놓친 방식이다.
 */
describe('카드 판정이 정상 화면과 쌍을 이룬다 (#475)', () => {
  it.each(CARDED)('$path — 정상 화면과 같은 카드를 그린다', ({ path, card }) => {
    if (card.kind !== 'card') throw new Error('unreachable')

    const boundary = code(path)
    const normal = code(card.source)

    for (const probe of card.probes) {
      expect(boundary).toMatch(surfaceTag(probe))
      /* 이름표의 출처 — 여기가 깨지면 경계가 아니라 정상 화면이 움직인 것이다 */
      expect(normal).toMatch(surfaceTag(probe))
    }
  })

  /*
    **`Surface` 가 상태 컴포넌트를 실제로 감싼다.** 열기 태그만 보면 카드를 그려 놓고
    상태를 그 밖에 둬도 통과한다.
  */
  it.each(CARDED)('$path — 상태 컴포넌트가 그 카드 안에 있다', ({ path, state }) => {
    expect(code(path)).toMatch(new RegExp(`<Surface\\b[^>]*>[\\s\\S]*<${state}\\b`))
  })

  /*
    정상 화면이 상태를 **카드에 담지 않는다** — `PlaceDetailSection` · `PlanDetailView` 는
    404 · 400 · 5xx 를 L0 위에 바로 그린다. 양쪽 다 `Surface` 가 없어야 하고, 어느 한쪽에
    끼면 그때 넷을 함께 카드로 옮긴다.

    **`Surface` 만 본다 — `SurfaceStack` 은 카드가 아니라 카드 열이다.** #480 이 화면 안
    갈래를 경계와 같은 축(`content-container` + `card` 인셋)에 세우면서 양쪽 다
    `SurfaceStack` 을 쓰게 됐다. `/<Surface[\s/>]/` 가 `<SurfaceStack` 을 물지 않는 것은
    `S` 가 `[\s/>]` 에 없기 때문이고, 그 우연에 기대지 않으려고 단어 경계로 못박는다.
  */
  it.each(UNCARDED)('$path — 정상 화면이 카드를 쓰지 않으므로 경계도 쓰지 않는다', (file) => {
    const noCard = /<Surface\b(?!Stack|List)/

    expect(code(file.path)).not.toMatch(noCard)

    /*
      **정상 화면 쪽은 파일 전체를 볼 수 없다** — 상세 화면의 성공 갈래는 카드를 여럿
      쓴다. 보는 것은 **상태 갈래**다: `DetailStateShell` 이 감싸고 그 껍데기 안에
      카드가 없어야 한다. 예전에는 `return (<EmptyState` 로 "그대로 반환한다" 를
      단언했는데, #480 이 축을 맞추려고 껍데기를 씌우면서 그 모양이 바뀌었다.
    */
    const normal = code(file.card.source)
    expect(normal).toMatch(new RegExp(`<DetailStateShell\\b[^>]*>\\s*<${file.state}\\b`))

    /* 껍데기 **함수 하나**로 자른다 — 파일 끝까지 자르면 뒤따르는 헬퍼의 카드가 섞인다 */
    const from = normal.indexOf('function DetailStateShell')
    const shell = normal.slice(from, normal.indexOf('\n}\n', from))

    expect(shell).toContain('<SurfaceStack className="content-container">')
    expect(shell).not.toMatch(noCard)
  })

  /*
    **같은 404·오류가 "누가 잡았는가" 에 따라 다른 축에 서지 않는다** (#480).

    서버가 404 를 잡으면 경계가, 화면 안 재조회가 잡으면 정상 화면의 갈래가 뜬다. 예전에는
    경계만 `content-container`(1440 캡) + `card` 인셋이고 화면 안 갈래는 **캡도 없고 인셋도
    기본값 `main`(40)** 이었다 — 1920 에서 글줄이 화면 왼쪽 끝에 붙었다.
    `error-state.tsx` 의 `inset` 주석이 막으려던 모양 그대로다.

    **양쪽에 같은 단언을 건다.** 한쪽만 보면 다시 갈린다 — 그것이 이 이슈가 생긴 방식이다.
  */
  it.each(UNCARDED)('$path — 화면 안 갈래와 같은 축에 선다 (#480)', (file) => {
    for (const source of [code(file.path), code(file.card.source)]) {
      expect(source).toContain('content-container')

      /*
        **갈래마다 본다.** 파일에 `inset="card"` 가 하나라도 있으면 통과하는 단언은
        셋 중 하나가 빠져도 못 잡는다 — 뮤테이션으로 확인했다. 이 이슈가 생긴 방식이
        정확히 그것이다: 화면 안 갈래 **다섯이** `inset` 을 안 넘겨 기본값 `main`(40)에 섰다.
      */
      const tags = stateTags(source)
      expect(tags.length).toBeGreaterThan(0)
      for (const tag of tags) {
        expect(tag).toContain('inset="card"')
      }
    }
    // 경계는 폭과 인셋을 공용 부품에서만 받는다. 정상 화면은 768 이상의 40 을 스스로 갖는다
    expect(code(file.path)).not.toContain('md:px-10')
  })

  /*
    **`h1` 이 사라지지 않는다** (#480). 화면 안 갈래는 정상 화면 트리에 닿기 전에 반환하므로
    예전에는 **문서에 `h1` 이 하나도 없었다** — 서버가 잡았을 때만 경계가 `sr-only h1` 을
    그렸다. 같은 실패인데 한쪽에서만 문서에 이름이 있었다.
  */
  it.each(UNCARDED)('$path — 화면 안 갈래도 sr-only h1 을 그린다 (#480)', (file) => {
    expect(code(file.card.source)).toMatch(/<h1 className="sr-only">/)
  })
})

/**
 * **폭은 정상 화면에서 온다.** 한쪽만 보는 단언은 드리프트를 못 잡는다 — #464 가 반려견
 * 폼을 512 → 672 로 넓혔을 때 `page.tsx` 만 따라갔고 상태 파일 둘은 `max-w-lg` 에 남았다.
 */
describe('상태 파일의 폭이 그 세그먼트의 정상 화면과 같다 (#475)', () => {
  it.each(STATE_FILES)('$path ← $widthSource.path', ({ widthSource }) => {
    expect(code(widthSource.path)).toContain(widthSource.contains)
  })

  /*
    `rail-layout` 화면 셋이 `content-container` 로 갈아타는 근거다. 두 클래스는 캡을
    **다르게 표현하지만 값이 같다** — 상태 파일은 바닥을 칠하지 않으므로 폭으로 줄이는
    `content-container` 쪽이고, `rail-layout` 은 `Canvas` 에도 붙어 전폭으로 남아야 해서
    좌우 패딩으로 같은 1440 을 만든다 (#553). 안쪽 내용 상자는 두 경로가 같다.
    이 값이 갈라지면 예외 화면의 왼쪽 기준선이 정상 화면과 어긋난다.
  */
  it('content-container 가 최대폭을 토큰으로 갖는다', () => {
    expect(readSource('app/globals.css')).toMatch(
      /\.content-container\s*\{[^}]*max-inline-size:\s*var\(--content-max\)/,
    )
  })
})

/**
 * **로딩 폴백 여덟은 실화면의 카드를 흉내 낸다.**
 *
 * `places/(list)/loading.tsx` 만 `as="main"` · `h1` · `INSET_CLASS` · 가로 배치 넷 다
 * 빠져 있었다 (#475 에서 맞췄다). 가로 배치가 어긋나면 로딩이 끝나는 순간 카드가 옆으로
 * 뛴다 — lg 에서 정상 화면의 목록은 `--rail-filter`(280) 다음부터 시작한다.
 */
describe('로딩 폴백은 실화면과 같은 층·같은 자리로 그린다 (#475)', () => {
  it.each(LOADING_FILES)('$path — main 랜드마크와 h1 이 폴백 중에도 선다', ({ path }) => {
    const source = code(path)

    expect(source).toContain('<Canvas as="main" id="main-content"')
    expect(source).toContain('<h1 className="sr-only">')
  })

  it.each(LOADING_FILES)('$path — 구획을 그리고 옛 카드 인셋을 쓰지 않는다', ({ path }) => {
    const source = code(path)

    expect(source).toMatch(/<Surface[\s/>]/)
    /* 홈 골격은 `content-container` 안이라 카드 인셋 값을 그대로 적는다 */
    expect(source).not.toContain('md:px-5"')
    expect(source).not.toContain('md:px-6')
  })

  it.each(LOADING_FILES)(
    '$path — 가로 배치가 $layoutSource 와 같다',
    ({ path, layout, layoutSource }) => {
      const opening =
        layout.on === 'Canvas'
          ? `<Canvas as="main" id="main-content" className="${layout.className}">`
          : `<${layout.on} className="${layout.className}">`

      expect(code(path)).toContain(opening)
      expect(code(layoutSource)).toContain(opening)
    },
  )
})

/**
 * 화면 틀 컴포넌트(`PageShell` · `PlacePageFrame`)를 쓰는 폴백 — 틀이 `main` 랜드마크와 폭을
 * 맡으므로 **실화면과 같은 틀**을 쓰는지를 본다. h1 은 `app/route-boundaries.test.ts` 가 렌더해 본다.
 */
const FRAMED_LOADING = [
  {
    path: 'app/(main)/places/(list)/loading.tsx',
    frame: 'PlacePageFrame',
    normal: 'app/(main)/places/(list)/page.tsx',
  },
  {
    path: 'app/(main)/emergency/loading.tsx',
    frame: 'PageShell',
    normal: 'src/features/emergency/emergency-list-view.tsx',
  },
  {
    path: 'app/(main)/favorites/loading.tsx',
    frame: 'PlacePageFrame',
    normal: 'app/(main)/favorites/page.tsx',
  },
  {
    path: 'app/(main)/olle/(list)/loading.tsx',
    frame: 'PageShell',
    normal: 'app/(main)/olle/(list)/page.tsx',
  },
  {
    path: 'app/(main)/plans/(list)/loading.tsx',
    frame: 'PageShell',
    normal: 'app/(main)/plans/(list)/page.tsx',
  },
] as const

describe('화면 틀을 쓰는 로딩 폴백', () => {
  it.each(FRAMED_LOADING)('$path — $normal 과 같은 $frame 을 쓴다', ({ path, frame, normal }) => {
    const tag = new RegExp(`<${frame}\\b`)

    expect(code(path)).toMatch(tag)
    expect(code(normal)).toMatch(tag)
  })

  it('두 틀이 main 랜드마크를 낸다', () => {
    for (const path of [
      'src/features/plan/page-shell.tsx',
      'src/features/place/place-page-frame.tsx',
    ]) {
      expect(code(path)).toContain('<Canvas as="main" id="main-content"')
    }
  })
})

/* 실화면(`MyPageSections`)과 폴백이 같은 폭 · 같은 세로선에 선다 */
describe('마이페이지 로딩 폴백', () => {
  const loading = code('app/(main)/mypage/(root)/loading.tsx')

  it('main 랜드마크 · h1 · 폭이 실화면과 같다', () => {
    const page = code('app/(main)/mypage/(root)/page.tsx')

    for (const source of [loading, page]) {
      expect(source).toContain('<Canvas as="main" id="main-content">')
      expect(source).toContain('<SurfaceStack className="content-container">')
      expect(source).toContain('<h1 className="sr-only">{messages.member.myPageTitle}</h1>')
    }
  })

  it('행 목록이 실화면과 같은 인셋에 선다', () => {
    const list = '<SurfaceList className={INSET_CLASS.card}>'

    expect(code('src/features/member/my-page-sections.tsx')).toContain(list)
    expect(loading).toContain(list)
  })
})

describe('전체 오류 화면 (`ErrorState full`)', () => {
  it.each(FULL_BOUNDARIES)('$path — Canvas 가 main 이고 1440 캡이다', ({ path }) => {
    const source = code(path)

    expect(source).toContain('<Canvas as="main" id="main-content">')
    expect(source).toContain('<SurfaceStack className="content-container">')
    expect(source).not.toMatch(/<main[\s>]/)
  })

  it.each(FULL_BOUNDARIES)('$path — h1 하나와 전체 오류 상태 하나', ({ path, heading }) => {
    const source = code(path)
    const tags = stateTags(source)

    expect(source.match(/<h1\b/g)).toHaveLength(1)
    expect(source).toContain(`<h1 className="sr-only">{${heading}}</h1>`)
    expect(tags).toHaveLength(1)
    expect(tags[0]).toMatch(/^<ErrorState\s+full\b/)
    expect(tags[0]).toContain('onRetry={retry}')
    // 화면 h1 아래라 상태 제목은 기본값 h2 다
    expect(tags[0]).not.toContain('headingLevel')
  })

  it.each(FULL_BOUNDARIES.filter((file) => file.normal !== null))(
    '$path — 정상 화면과 같은 이름을 쓴다 (#481)',
    ({ normal }) => {
      expect(code(normal?.path ?? '')).toContain(normal?.contains)
    },
  )
})
