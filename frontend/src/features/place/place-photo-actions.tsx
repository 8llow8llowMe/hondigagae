'use client'

import { type ReactNode, useEffect, useState } from 'react'
import Link from 'next/link'

import { FormAlert } from '@/components/form-alert'
import { ChevronLeftIcon, ShareIcon } from '@/components/icons'
import { useToast } from '@/components/toast'
import { messages } from '@/lib/messages'
import { PLACES_PATH, readPlacesHref } from '@/lib/place/places-return'
import { placeShareUrl, sharePlace } from '@/lib/place/share'

const ROUND_BUTTON =
  'bg-bg text-fg hover:bg-band focus-visible:ring-brand-500 flex size-11 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none'

/**
 * 사진 위 두 버튼 — 왼쪽 뒤로, 오른쪽 공유.
 *
 * 뒤로는 브라우저 기록이 아니라 **마지막으로 보던 장소 목록**으로 간다. 공유 링크로 바로
 * 들어온 사람에게는 돌아갈 기록이 없다. 서버 렌더와 첫 렌더는 `/places` 고 마운트 뒤에
 * 저장된 조건으로 바뀐다.
 */
export function PlacePhotoActions({ placeId, title }: { placeId: string; title: string }) {
  const { showToast } = useToast()
  const [backHref, setBackHref] = useState(PLACES_PATH)
  // 공유 시트도 복사도 안 되면 주소를 글자로 보여 준다. 직접 골라 복사할 수 있어야 한다
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  useEffect(() => {
    setBackHref(readPlacesHref())
  }, [])

  async function share() {
    const url = placeShareUrl(window.location.origin, placeId)
    const outcome = await sharePlace(navigator, { title, url })
    setFailedUrl(outcome === 'failed' ? url : null)
    if (outcome === 'copied') showToast({ message: messages.map.previewShareCopied })
  }

  return (
    <PhotoActionsView
      backHref={backHref}
      onShare={() => void share()}
      notice={
        failedUrl === null ? null : (
          <FormAlert message={`${messages.map.previewShareFailed} ${failedUrl}`} />
        )
      }
    />
  )
}

export function PhotoActionsView({
  backHref,
  onShare,
  notice,
}: {
  backHref: string
  onShare: () => void
  notice: ReactNode
}) {
  return (
    <div className="pointer-events-none absolute inset-x-4 top-4 flex flex-col gap-3 *:pointer-events-auto md:inset-x-6 lg:inset-x-4">
      <div className="flex justify-between">
        {/* 표식이 있으면 모바일에서 전역 헤더가 물러난다 (`app/globals.css`) */}
        <Link
          href={backHref}
          data-back-bar=""
          aria-label={messages.place.backToList}
          className={ROUND_BUTTON}
        >
          <ChevronLeftIcon size={20} />
        </Link>
        <button
          type="button"
          onClick={onShare}
          aria-label={messages.map.previewShare}
          className={ROUND_BUTTON}
        >
          <ShareIcon size={20} />
        </button>
      </div>
      {notice !== null && <div className="bg-bg rounded-md">{notice}</div>}
    </div>
  )
}
