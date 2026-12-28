'use client'

import { useEffect, useState } from 'react'

import { BookmarkIcon } from '@/components/icons'
import { useToast } from '@/components/toast'
import { usePlaceFavorite } from '@/features/favorite/use-place-favorite'
import { PlaceLoginPromptSheet } from '@/features/place/place-login-prompt-sheet'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'

/**
 * 목록 행의 저장 버튼. 상세의 저장과 **같은 훅**이라 한쪽에서 누르면 다른 쪽도 따라온다.
 *
 * 비로그인이면 저장 대신 로그인 안내를 연다. 실패는 토스트로 말한다 — 행 안에 오류 줄을
 * 넣으면 목록이 밀려 지금 보던 곳을 잃는다.
 */
export function PlaceBookmarkButton({
  place,
  authed,
}: {
  place: { placeId: string; title: string }
  authed: boolean
}) {
  const { saved, pending, error, toggle } = usePlaceFavorite({
    placeId: place.placeId,
    title: place.title,
    authed,
  })
  const { showToast } = useToast()
  const [askLogin, setAskLogin] = useState(false)

  useEffect(() => {
    if (error === null) return
    showToast({
      message:
        error === messages.favorite.errorDescription
          ? `${messages.favorite.errorTitle}. ${error}`
          : error,
    })
  }, [error, showToast])

  return (
    <>
      <BookmarkButtonView
        title={place.title}
        saved={saved}
        pending={pending}
        onToggle={() => {
          if (authed) toggle()
          else setAskLogin(true)
        }}
      />
      <PlaceLoginPromptSheet
        open={askLogin}
        onClose={() => setAskLogin(false)}
        intent="save"
        place={place}
      />
    </>
  )
}

export function BookmarkButtonView({
  title,
  saved,
  pending,
  disabled = false,
  onToggle,
}: {
  /** 이름을 모르는 곳(요약 조회 실패)이면 null */
  title: string | null
  saved: boolean
  pending: boolean
  disabled?: boolean
  onToggle: () => void
}) {
  const label =
    title === null
      ? saved
        ? messages.favorite.unsave
        : messages.favorite.save
      : fillTemplate(saved ? messages.favorite.unsaveLabel : messages.favorite.saveLabel, { title })

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={pending || disabled}
      aria-pressed={saved}
      aria-label={label}
      className="text-fg hover:bg-band focus-visible:ring-brand-500 flex size-11 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60"
    >
      <BookmarkIcon size={20} fill={saved ? 'currentColor' : 'none'} />
    </button>
  )
}
