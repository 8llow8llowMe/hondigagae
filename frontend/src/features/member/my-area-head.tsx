import type { ReactNode } from 'react'

import { BackLink } from '@/components/back-link'
import { cn } from '@/lib/utils/cn'

/**
 * 내 정보 아래 화면들(반려견 · 비밀번호 · 약관 · 소개)의 머리 — 뒤로 가기 한 줄, 큰 제목, 안내 한 줄.
 *
 * **제목이 화면에서 가장 크다**(`text-display` 28 · 32 · 36). 무엇을 하는 화면인지가 먼저 읽히고
 * 버튼은 제목과 같은 줄 오른쪽에 하나만 선다.
 *
 * `titleAs` 의 기본은 `h2` 다 — 페이지가 화면 이름을 `sr-only` `h1` 로 이미 갖는 화면
 * (목록 · 수정 · 내 정보)이 많다. 페이지가 제목을 직접 그리면 `h1` 을 넘긴다.
 */
export function MyAreaHead({
  back,
  title,
  titleId,
  titleAs: Title = 'h2',
  description,
  trailing,
  className,
}: {
  /** 없으면 뒤로 가기 줄을 그리지 않는다 — 탭 첫 화면(내 정보)이 그렇다 */
  back?: { href: string; label: string } | undefined
  /** 없으면 뒤로 가기만 남는다 — 제목이 응답에서 오는 화면의 로딩 · 오류가 그렇다 */
  title?: ReactNode
  titleId?: string | undefined
  titleAs?: 'h1' | 'h2' | undefined
  description?: ReactNode
  /** 제목 줄 오른쪽의 버튼 하나 */
  trailing?: ReactNode
  className?: string | undefined
}) {
  return (
    <div className={cn('px-6 md:px-0', className)}>
      {back !== undefined && (
        <div className="flex h-12 items-center">
          <BackLink href={back.href} label={back.label} variant="titleRow" />
        </div>
      )}

      {title !== undefined && (
        <div
          className={cn(
            'flex items-start justify-between gap-4',
            back === undefined && 'pt-6 md:pt-3',
          )}
        >
          <Title
            id={titleId}
            className="text-display text-fg min-w-0 font-bold tracking-tight break-words break-keep"
          >
            {title}
          </Title>
          {trailing !== undefined && <div className="shrink-0">{trailing}</div>}
        </div>
      )}

      {description !== undefined && (
        <div className="text-body-1 text-fg-muted mt-2 break-keep">{description}</div>
      )}
    </div>
  )
}

/**
 * 폼 화면의 가운데 칸 — 태블릿 480, 웹 560. 뒤로 가기부터 저장 버튼까지 한 왼쪽 선에 선다.
 * 바깥 여백은 `SurfaceStack` 이 준다.
 */
export function FormColumn({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex w-full flex-col md:max-w-120 lg:max-w-140">{children}</div>
}
