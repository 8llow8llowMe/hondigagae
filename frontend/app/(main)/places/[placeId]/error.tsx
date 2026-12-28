'use client'

import { ErrorState } from '@/components/error-state'
import { Canvas, SurfaceStack } from '@/components/surface'
import { messages } from '@/lib/messages'

/** 화면 전체가 실패한 자리. 강아지와 함께 `다시 시도` 와 `홈으로` 를 낸다 */
export default function PlaceDetailError({ retry }: { error: Error; retry: () => void }) {
  return (
    <Canvas as="main" id="main-content">
      <SurfaceStack className="content-container">
        <h1 className="sr-only">{messages.place.detailErrorTitle}</h1>

        <ErrorState
          full
          title={messages.place.detailErrorTitle}
          description={messages.common.temporaryErrorDescription}
          inset="card"
          onRetry={retry}
        />
      </SurfaceStack>
    </Canvas>
  )
}
