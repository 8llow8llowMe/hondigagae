'use client'

import { ErrorState } from '@/components/error-state'
import { Canvas, SurfaceStack } from '@/components/surface'
import { messages } from '@/lib/messages'

/** 화면 전체가 실패한 자리. 강아지와 함께 `다시 시도` 와 `홈으로` 를 낸다 */
export default function FavoritesError({ retry }: { error: Error; retry: () => void }) {
  return (
    <Canvas as="main" id="main-content">
      <SurfaceStack className="content-container">
        <h1 className="sr-only">{messages.favorite.listTitle}</h1>

        <ErrorState
          full
          title={messages.favorite.loadFailedTitle}
          description={messages.favorite.loadFailedDescription}
          inset="card"
          onRetry={retry}
        />
      </SurfaceStack>
    </Canvas>
  )
}
