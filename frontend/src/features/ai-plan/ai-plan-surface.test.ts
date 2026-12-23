/**
 * AI 일정 만들기 · 작업 상태 화면의 화면 틀 계약 — 이슈 #473 · 4차 화면.
 *
 * **소스를 문자열로 읽는다.** `AiPlanCreateView` · `AiPlanJobView` 는 `usePetList` ·
 * `useForm` · `useAiPlanJob` · `useRouter` 가 걸려 있어 node 환경에서 렌더되지 않고
 * (`testing-guide.md` §1), 두 페이지는 서버 컴포넌트다. 여기서 지키는 것은 누가 h1 ·
 * 돌아가기 · 본문 폭을 갖고, 상태마다 제목이 빠지지 않는가다.
 *
 * 렌더되는 표시 전용 컴포넌트는 각자의 테스트가 실제 마크업으로 본다.
 *
 * **주석을 걷은 사본에 대해 단언한다** — 주석에 클래스명·컴포넌트명이 그대로 등장한다.
 */
import { describe, expect, it } from 'vitest'

import { openingTags, readSourceWithoutComments as code } from '@/test/source'

const newPage = code('app/(main)/ai-plans/new/page.tsx')
const jobPage = code('app/(main)/ai-plans/jobs/[jobId]/page.tsx')
const createView = code('src/features/ai-plan/ai-plan-create-view.tsx')
const disclosure = code('src/features/ai-plan/ai-plan-details-disclosure.tsx')
const optionsSection = code('src/features/ai-plan/ai-plan-options-section.tsx')
const pickerSheet = code('src/features/ai-plan/ai-plan-place-picker-sheet.tsx')
const jobView = code('src/features/ai-plan/ai-plan-job-view.tsx')
const jobFrame = code('src/features/ai-plan/ai-plan-job-frame.tsx')

describe('/ai-plans/new — 화면 틀은 뷰가 갖는다', () => {
  it('페이지는 틀도 h1 도 그리지 않는다 — 뷰의 PageShell 이 맡는다', () => {
    expect(newPage).not.toContain('<h1')
    expect(newPage).not.toContain('<main')
    expect(newPage).not.toContain('<Canvas')
    expect(newPage).toContain('<AiPlanCreateView')
  })

  it('뷰가 좁은 PageShell 과 보이는 제목의 PageHead 를 그린다', () => {
    expect(createView).toContain('<PageShell narrow>')
    expect(createView).toMatch(
      /<PageHead\s+back=\{\{ label: messages\.plan\.backToList, href: '\/plans' \}\}\s+title=\{messages\.aiPlan\.createTitle\}\s+lead=\{messages\.aiPlan\.createDescription\}/,
    )
  })

  /* `?from` · `today` 를 서버에서 만드는 규약 */
  it('서버가 만들던 값(from · pet · today)을 그대로 내려보낸다', () => {
    expect(newPage).toContain('const { from, pet } = await searchParams')
    expect(newPage).toContain('fromJobId={singleParam(from)}')
    // `?pet=<id>` — 링크가 지목한 아이를 미리 고른다 (#1431)
    expect(newPage).toContain('requestedPetId={singleParam(pet)}')
    expect(newPage).toContain('today={today}')
  })

  /* 어느 갈래에서도 h1 과 돌아가기가 남아야 한다 (#440) */
  it('조회 중 · 오류 · 0마리 · 폼 넷이 모두 같은 껍데기를 거친다', () => {
    expect(createView.match(/<AiPlanCreateSurface>/g)).toHaveLength(4)
  })

  /* 화면 h1 바로 아래라 상태 제목은 h2 다 */
  it('상태 컴포넌트가 h2 다 — h1 아래 한 단계', () => {
    const states = openingTags(createView, /<(?:Empty|Error)State\b/g)

    expect(states).toHaveLength(2)
    for (const tag of states) expect(tag).toContain('headingLevel={2}')
  })
})

describe('접기 블록의 제목 단계 (#473)', () => {
  it('토글 제목이 h2 다 — 화면 h1 아래 한 단계', () => {
    expect(disclosure).toMatch(/<h2>\s*<button/)
    expect(disclosure).not.toContain('<h3')
  })

  it('접기 안의 꼭 넣을 장소 묶음은 보이는 이름을 가진 group 이다', () => {
    expect(optionsSection).toContain('role="group" aria-labelledby="pinned-places-label"')
    expect(optionsSection).toContain('id="pinned-places-label"')
  })

  it('자기 카드·면·테두리를 그리지 않는다', () => {
    expect(disclosure).not.toMatch(/<Surface[\s/>]/)
    expect(disclosure).not.toContain('rounded-lg')
    expect(disclosure).not.toContain('border-border')
    expect(disclosure).not.toContain('bg-bg')
  })
})

describe('피커 시트 — 2a 프리미티브의 마지막 사용처였다 (#473)', () => {
  it('SurfaceList 를 쓰고 Row · RowList 를 import 하지 않는다', () => {
    expect(pickerSheet).toContain("import { SurfaceList } from '@/components/surface'")
    expect(pickerSheet).not.toMatch(/<RowList[\s/>]/)
    expect(pickerSheet).not.toMatch(/<Row[\s/>]/)
    expect(pickerSheet).toMatch(/<SurfaceList>/)
  })

  /*
    **구분선 규약이 행에서 목록으로 옮겨 갔다.** `SurfaceList` 의 `[&>li+li]` 가 항목
    사이에만 선을 그으므로 행 수를 아는 호출자가 아니어도 목록을 그릴 수 있다 — `last`
    가 남아 있으면 옮기다 만 것이다.
  */
  it('행이 자기 구분선을 그리지 않는다 — last 가 사라졌다', () => {
    expect(pickerSheet).not.toContain('last=')
    expect(pickerSheet).not.toContain('places.length - 1')
  })

  /*
    **선택 표시는 `--row-selected` 채움이다.** `Row` 의 `selected` 가 그리던 것이 이 tint
    하나였고(높이도 테두리도 건드리지 않는다), §0 이 금지하는 것은 아이템 **테두리**라
    채움은 그대로 옮겨도 규칙에 걸리지 않는다. 테두리로 바꾸면 목록이 들썩인다.
  */
  it('선택 행은 tint 로 표시한다 — 테두리를 두르지 않는다', () => {
    expect(pickerSheet).toContain("checked && 'bg-row-selected'")
    expect(pickerSheet).not.toMatch(/checked && '[^']*border/)
  })

  /*
    **시트 안 좌우 축이 하나다.** 기준 줄 · 안내 줄 · 스켈레톤 · 상태 · 행이 따로
    `px-4 md:px-6` 을 적고 있었고, 행만 옮기면 md 에서 세로선이 어긋난다.

    **그 한 값은 `card` 가 아니라 `panel` 이다** (`lib/ui/inset.ts` JSDoc). 시트는 md 이상에서
    `md:max-w-sm`(384) **고정 폭 컨테이너**이고 `md:` 는 언제나 **뷰포트** 기준이라,
    `card` 의 `md:px-5` 는 컨테이너 자신의 폭이 아니라 **화면 폭**을 보고 붙는다 —
    `BottomSheet` 자신의 머리와 footer 는 평평한 `px-4` 라 본문만 20 으로 밀린다
    (1280 실측: 시트 폭 384 · 제목과 푸터 16 · 목록 행만 20 으로 **4px 어긋남**).
    `card` 는 3층 표면 **안쪽 전용**이고 시트는 카드가 아니다 (§3-2 · radius 16 채널).
    저장소의 다른 시트 본문(`place-add-to-plan-sheet` · `map-sheet` ·
    `place-login-prompt-sheet`)도 전부 평평한 16 이고, `inset="panel"` 을 쓰는
    `emergency-map-view` 도 같은 이유(400px 고정 폭 패널)다.

    **값이 하나로 모였다는 것만 보면 틀린 축으로 모여도 통과한다.** 이 단언이 처음에
    `card` 를 잠그고 있었던 것이 지적의 핵심이라, `card` 가 한 자리도 남지 않았음을
    함께 본다.
  */
  it('시트 안 인셋을 INSET_CLASS.panel 한 값으로 모은다 — card 가 아니다', () => {
    expect(pickerSheet).not.toContain('md:px-6')
    expect(pickerSheet).not.toContain('INSET_CLASS.card')
    expect(pickerSheet).not.toContain('inset="card"')
    /*
      **#431 로 검색 탭이 열리며 자리가 늘었다.** `INSET_CLASS.panel` 넷 → 다섯(검색 폼
      한 줄), `inset="panel"` 둘 → 넷(검색 탭의 오류 · 0건). 개수를 잠그는 이유는
      **자리가 느는 쪽으로 드리프트가 나기 때문**이다 — 새 탭에 한 줄 더 붙이며 축을
      빠뜨리면 그 줄만 시트 머리와 어긋난다.
    */
    expect(pickerSheet.match(/INSET_CLASS\.panel/g)).toHaveLength(5)
    expect(pickerSheet.match(/inset="panel"/g)).toHaveLength(4)
  })

  /* 오버레이는 카드가 아니다 (§3-2 · radius 16 채널) — 시트 골격을 건드리지 않는다 */
  it('시트를 카드로 만들지 않는다', () => {
    expect(pickerSheet).not.toMatch(/<Surface[\s/>]/)
    expect(pickerSheet).toContain('<BottomSheet')
  })
})

/*
  **`2a 프리미티브는 더 이상 쓰이지 않는다` describe 를 지웠다** (#475). 그 블록은 `Band` ·
  `Section` · `Row` · `RowList` 를 JSX 로 쓰는 파일이 없다는 것을 `src`/`app` 전체
  `readdirSync` 워크로 확인했는데, 이 이슈가 네 export 를 `surface.tsx` 에서 실제로
  지우면서 **같은 계약을 `tsc` 가 먼저 잡는다** — 없는 이름을 import 하면 타입 에러다.
  워크 비용만 남아서 걷었다.
*/

describe('/ai-plans/jobs/[jobId] — 화면 틀은 뷰가 갖는다', () => {
  it('페이지는 틀을 그리지 않고 뷰에 맡긴다', () => {
    expect(jobPage).not.toContain('<main')
    expect(jobPage).not.toContain('<Canvas')
    expect(jobPage).not.toContain('<h1')
    expect(jobPage).toContain('<AiPlanJobView')
  })

  /* 폴링 화면이라 서버 프리페치를 하지 않는다 */
  it('서버 프리페치를 하지 않는다', () => {
    expect(jobPage).not.toContain('HydrationBoundary')
    expect(jobPage).not.toContain('getServerQueryClient')
  })

  it('장면 화면의 껍데기가 돌아가기를 갖는다', () => {
    expect(jobView).toMatch(
      /function AiPlanJobShell[\s\S]*?<PageShell>\s*<PageBack back=\{\{ label: messages\.plan\.backToList, href: '\/plans' \}\}/,
    )
  })

  it('장면(진행 · 실패 · 그만둠 · 조회 오류)의 h1 은 AiPlanStage 하나가 갖는다', () => {
    expect(jobFrame.match(/<h1\b/g)).toHaveLength(1)
    expect(jobView).not.toContain('<h1')
    for (const file of ['progress', 'failed', 'canceled', 'job-error']) {
      expect(code(`src/features/ai-plan/ai-plan-${file}.tsx`)).toContain('<AiPlanStage')
    }
  })

  /*
    `AiPlanJobShell` 은 h1 을 그리지 않는다. 거기 서는 빈 · 없음 상태는 스스로 h1 이어야
    한다 — 아니면 화면에 최상위 제목이 없다.
  */
  it('껍데기 안의 EmptyState 는 전부 h1 이다', () => {
    const shells = [...jobView.matchAll(/<AiPlanJobShell>([\s\S]*?)<\/AiPlanJobShell>/g)].map(
      (match) => match[1] ?? '',
    )
    const states = shells.flatMap((shell) => openingTags(shell, /<EmptyState\b/g))

    expect(states).toHaveLength(2)
    for (const tag of states) expect(tag).toContain('headingLevel={1}')
  })

  it('초안이 있는 화면은 PageHead 가 h1 · 돌아가기를 갖는다', () => {
    expect(jobView).toMatch(/function DraftLayout[\s\S]*?<PageHead\s+back=/)
    expect(jobView.match(/<DraftLayout\b/g)).toHaveLength(3)
  })
})

describe('완료 — 일자와 담기 (#473)', () => {
  it('미리보기가 footer 를 받지 않는다 — 담기 패널은 옆 열이 갖는다', () => {
    expect(code('src/features/ai-plan/ai-plan-draft-preview.tsx')).not.toContain('footer')
    expect(jobView).not.toContain('footer=')
    expect(jobView).toMatch(/side=\{\s*<AiPlanCommitPanel/)
    expect(jobView).toMatch(/side=\{\s*<AiPlanCommittedPanel/)
  })

  it('담기 화면에 모바일 하단 바와 버리기 확인 모달이 함께 선다', () => {
    expect(jobView).toContain('bar={<AiPlanCommitBar submitting={form.isSubmitting} />}')
    expect(jobView).toContain('<ConfirmModal')
  })

  it('저장된 요청이 있을 때만 다시 만들기를 주고, 같은 조건으로 바로 만든다', () => {
    expect(jobView).toContain('useAiPlanResubmit(stored)')
    expect(jobView).toContain('onAgain={resubmit}')
    expect(code('src/features/ai-plan/use-ai-plan-resubmit.ts')).toContain(
      'resubmit: snapshot === null ? null',
    )
  })

  /*
    **이미 담은 작업 판정은 조건 판정보다 앞이다** (#1041). 담을 때 조건 보관본을 지우므로,
    순서가 뒤집히면 담은 작업을 다시 연 사람이 "조건을 다시 알려 주세요" 로 빠진다.
  */
  it('이미 담은 작업 판정이 조건 판정보다 앞이다', () => {
    const committed = jobView.indexOf('committedPlanIdOf(job)')
    const snapshotGate = jobView.indexOf('if (snapshot === null)')

    expect(committed).toBeGreaterThan(-1)
    expect(snapshotGate).toBeGreaterThan(-1)
    expect(committed).toBeLessThan(snapshotGate)
  })

  /* 담기 패널이 서지 않는 갈래에서도 초안은 보인다 — 확인 안내가 함께 있어야 한다 (#1270) */
  it('조건을 잃은 초안에도 방문 전 확인을 말한다', () => {
    const lost = jobView.slice(
      jobView.indexOf('if (snapshot === null)'),
      jobView.indexOf('<AiPlanCommitContainer'),
    )

    expect(lost).toContain('messages.aiPlan.previewVerifyNotice')
  })
})

/**
 * 작업 화면 탭 제목 — 이슈 #1381. 다른 화면은 전부 `· 혼디가개` 가 붙는데 이 화면만
 * `AI 일정 만들기` 로 떠 탭에서 서비스 이름이 사라졌다 (`ux-review-2026-10-11.md` §3-8).
 */
describe('작업 화면 탭 제목 (#1381)', () => {
  it('접미사 · 혼디가개 가 붙는다 — 만들기 화면과 같은 모양이다', () => {
    const page = code('app/(main)/ai-plans/jobs/[jobId]/page.tsx')

    expect(page).toContain('title: `${messages.aiPlan.jobTitle} · 혼디가개`')
  })
})
