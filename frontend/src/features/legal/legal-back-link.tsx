'use client'

import { useRouter } from 'next/navigation'

import { ChevronLeftIcon } from '@/components/icons'
import { messages } from '@/lib/messages'

/**
 * 읽던 화면으로 돌아간다. 약관은 가입 · 푸터 · 내 정보 · 소개 네 곳에서 들어와 갈 곳을 주소로
 * 정할 수 없다 — 기록이 있으면 한 걸음 뒤로, 새 창이나 주소로 바로 열었으면 홈으로 간다.
 *
 * 이동 대상이 정해져 있지 않으므로 `a` 가 아니라 `button` 이다.
 */
export function LegalBackLink() {
  const router = useRouter()

  return (
    <button
      data-back-bar=""
      type="button"
      onClick={() => {
        if (window.history.length > 1) router.back()
        else router.push('/')
      }}
      className="text-body-2 text-fg-muted hover:text-fg focus-visible:ring-brand-500 -ms-3 inline-flex h-11 items-center gap-1 rounded-md px-3 font-semibold focus-visible:ring-2 focus-visible:outline-none md:-ms-1 md:px-0"
    >
      <ChevronLeftIcon
        size={24}
        aria-hidden
        className="text-fg shrink-0 md:size-4 md:text-inherit"
      />
      <span className="sr-only md:not-sr-only">{messages.legal.backToPrevious}</span>
    </button>
  )
}
