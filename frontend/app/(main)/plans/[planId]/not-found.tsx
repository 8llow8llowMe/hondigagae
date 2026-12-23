import { ButtonLink } from '@/components/button'
import { EmptyState } from '@/components/empty-state'
import { Canvas, SurfaceStack } from '@/components/surface'
import { messages } from '@/lib/messages'

/**
 * 경로가 가리키는 일정이 없다 (백엔드 404).
 *
 * **"없는 일정" 과 "남의 일정" 을 구분하지 않는다** — 백엔드가 본인 소유가 아니면
 * 404 로 응답한다(컨트롤러 설명 명시). 화면도 존재 여부를 흘리지 않는다.
 *
 * **중립 톤이다.** 데이터 부재에 danger 톤이나 재시도 버튼을 쓰지 않는다 —
 * `EmptyState` 에는 `onRetry` 슬롯 자체가 없다 (`component-guide.md` §10).
 *
 * 정상 화면이 상태를 그리는 자리와 같은 폭(`content-container`) · 같은 인셋(`card`)이다 (#475 · #480).
 */
export default function PlanDetailNotFound() {
  return (
    <Canvas as="main" id="main-content">
      <SurfaceStack className="content-container">
        <h1 className="sr-only">{messages.plan.detailNotFoundTitle}</h1>

        <EmptyState
          title={messages.plan.detailNotFoundTitle}
          character="sitLookup"
          description={messages.plan.detailNotFoundDescription}
          inset="card"
          action={
            <ButtonLink href="/plans" variant="secondary">
              {messages.plan.backToList}
            </ButtonLink>
          }
        />
      </SurfaceStack>
    </Canvas>
  )
}
