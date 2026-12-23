import type { Metadata } from 'next'

import { AiPlanCreateView } from '@/features/ai-plan/ai-plan-create-view'
import { serviceTodayDay } from '@/lib/date/day'
import { messages } from '@/lib/messages'

export const metadata: Metadata = {
  title: `${messages.aiPlan.createTitle} · 혼디가개`,
  description: messages.aiPlan.createDescription,
}

/**
 * AI 일정 조건 입력 — `/ai-plans/new`.
 *
 * **서버 프리페치를 하지 않는다.** 이 화면의 초기 데이터는 반려견 목록뿐이고 폼 상태가
 * 화면의 본체다 (architecture-guide.md §9 결정 트리). 보호 경로는 루트 `proxy.ts` 의
 * `PROTECTED_PATHS` 가 `'/ai-plans'` 로 이미 덮는다.
 *
 * 한 컬럼이다. 아트보드 04 는 좌측에 조건을 남긴 2단이지만 그것은 **결과를 보면서 조건을
 * 고치는 화면**이라 미리보기가 함께 있을 때만 성립한다 — 여기서는 조건만 있다.
 *
 * **3층 표면이다** (`DESIGN.md §0`, 이슈 #473). 폼 화면 규약(#453 일정 만들기 · #464
 * 반려견 등록)을 그대로 따른다 — `Canvas` 가 전폭 바닥을 깔고 `SurfaceStack` 이 폭과
 * 간격을 맡으며, 보이는 제목은 뷰가 그리는 카드 하나가 갖는다.
 */
export default async function AiPlanNewPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[]; pet?: string | string[] }>
}) {
  /*
    `?from={jobId}` — 실패 화면의 `조건 바꾸기` 가 조건을 되살리기 위해 붙인다.
    **조건 자체를 URL 에 담지 않는다** (명세 S8 미결 2) — `jobId` 만 넘기고 값은
    `sessionStorage` 에서 읽는다.
  */
  const { from, pet } = await searchParams

  /*
    **`today` 를 서버에서 만들어 내려보낸다.** 달력이 "오늘" 을 표시하는데, 클라이언트가
    따로 `new Date()` 를 부르면 자정 근처에서 서버 렌더와 하이드레이션이 하루 갈린다
    (일정 상세와 같은 결정).

    **`toISOString()` 으로 자르지 않는다** (#1396). 그것은 UTC 날짜라 KST 오전 9시 전에는 어제였고,
    달력의 `min` 으로 들어가 어제가 열렸다. 다른 화면과 같은 `serviceTodayDay`(서울의 칸 —
    프로세스 시간대와 무관하다, #1507)를 쓴다. 백엔드의 오늘(`Asia/Seoul` 고정 `Clock`)도 서울이다.
  */
  const today = serviceTodayDay(new Date())

  return (
    <AiPlanCreateView
      fromJobId={singleParam(from)}
      requestedPetId={singleParam(pet)}
      today={today}
    />
  )
}

/** 검색 파라미터 하나 — 빈 값 · 여러 번 붙은 키는 없는 것으로 읽는다 */
function singleParam(value: string | string[] | undefined): string | null {
  return typeof value === 'string' && value !== '' ? value : null
}
