import type { ReactNode } from 'react'

import { BackLink } from '@/components/back-link'
import { Canvas } from '@/components/surface'

/**
 * 장소 찾기 · 저장한 장소 · 검색 랜딩의 바깥 틀. 왼쪽 선과 제목 크기를 세 화면이 함께 쓴다.
 *
 * **보이는 제목이 `h1` 이다.** 예전에는 `sr-only` 사본을 따로 두고 카드 제목을 `h2` 로
 * 그려 같은 이름이 두 번 읽혔다.
 */
export function PlacePageFrame({ children }: { children: ReactNode }) {
  return (
    <Canvas as="main" id="main-content">
      <div className="content-container pt-4 pb-14 md:px-10 md:pt-5 md:pb-16">{children}</div>
    </Canvas>
  )
}

export function PlacePageTitle({
  title,
  lead,
  trailing,
}: {
  title: string
  lead?: ReactNode
  trailing?: ReactNode
}) {
  return (
    <div className="px-6 md:px-0">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-display text-fg min-w-0 font-bold tracking-tight break-keep">
          {title}
        </h1>
        {trailing !== undefined && <div className="shrink-0">{trailing}</div>}
      </div>
      {lead !== undefined && (
        <div className="text-body-1 text-fg-muted mt-1 font-normal break-keep">{lead}</div>
      )}
    </div>
  )
}

/**
 * 제목 위 뒤로 가기. 일정 · 병원 화면의 `PageHead` 와 같은 줄이다.
 *
 * 틀의 위 여백은 뒤로 가기가 없는 장소 찾기에 맞춘 값이라 `-mt-3` 으로 그 차이를 걷는다.
 */
export function PlacePageBack({ href, label }: { href: string; label: string }) {
  return (
    <div className="-mt-3 flex h-12 items-center px-6 md:px-0">
      <BackLink href={href} label={label} variant="titleRow" />
    </div>
  )
}

/** 본문 아래로 이어지는 구획. 카드 없이 간격만으로 나눈다 */
export function PlacePageSection({
  title,
  titleId,
  children,
}: {
  title: string
  titleId: string
  children: ReactNode
}) {
  return (
    <section aria-labelledby={titleId} className="pt-11 md:pt-14">
      <h2
        id={titleId}
        className="text-title-2 text-fg md:text-title-1 scroll-mt-20 px-6 pb-2 font-bold break-keep md:px-0"
      >
        {title}
      </h2>
      {children}
    </section>
  )
}

export function PlacePageNote({ children }: { children: ReactNode }) {
  return <p className="bg-band text-body-2 text-fg rounded-md px-4 py-4 break-keep">{children}</p>
}
