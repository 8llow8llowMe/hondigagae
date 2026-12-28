import { EmptyState } from '@/components/empty-state'
import { Canvas, SurfaceStack } from '@/components/surface'
import { PlaceListButton } from '@/features/place/place-list-button'
import { messages } from '@/lib/messages'

/**
 * 경로가 가리키는 장소가 없다 (백엔드 404).
 *
 * **중립 톤이다.** 데이터 부재에 danger 톤이나 재시도 버튼을 쓰지 않는다
 * (DESIGN.md §2, api-integration-guide.md §3) — `EmptyState` 에는 `onRetry` 슬롯
 * 자체가 없다.
 *
 * 정상 화면이 상태를 그리는 자리와 같은 폭(`content-container`) · 같은 인셋(`card`)이다 (#475 · #480).
 */
export default function PlaceDetailNotFound() {
  return (
    <Canvas as="main" id="main-content">
      <SurfaceStack className="content-container">
        <h1 className="sr-only">{messages.place.detailNotFoundTitle}</h1>

        <EmptyState
          title={messages.place.detailNotFoundTitle}
          character="sitLookup"
          description={messages.place.detailNotFoundDescription}
          inset="card"
          action={<PlaceListButton />}
        />
      </SurfaceStack>
    </Canvas>
  )
}
