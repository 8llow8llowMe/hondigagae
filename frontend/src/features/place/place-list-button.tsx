'use client'

import { useEffect, useState } from 'react'

import { ButtonLink } from '@/components/button'
import { messages } from '@/lib/messages'
import { PLACES_PATH, readPlacesHref } from '@/lib/place/places-return'

/**
 * 장소를 찾지 못했을 때 나가는 길. 마지막으로 보던 목록 조건을 그대로 들고 돌아간다.
 *
 * 저장된 주소는 브라우저에만 있어 첫 렌더는 `/places` 다.
 */
export function PlaceListButton() {
  const [href, setHref] = useState(PLACES_PATH)
  useEffect(() => {
    setHref(readPlacesHref())
  }, [])
  return (
    <ButtonLink href={href} size="lg">
      {messages.place.toList}
    </ButtonLink>
  )
}
