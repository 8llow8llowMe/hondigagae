'use client'

import type { ReactNode } from 'react'

import { BackLink } from '@/components/back-link'
import { ChevronLeftIcon } from '@/components/icons'
import { Canvas } from '@/components/surface'
import { handleRadioGroupKeyDown, radioTabIndex } from '@/lib/ui/radio-group-keys'
import { cn } from '@/lib/utils/cn'

/** 화면 맨 아래에 붙는 행동 줄. 모바일에서는 탭바 위에 선다 */
export function ActionBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'bg-bg bottom-tabbar sticky z-10 mt-auto -mb-10 flex gap-2 px-6 pt-3 pb-3 md:-mb-10 md:px-0',
        className,
      )}
    >
      {children}
    </div>
  )
}

/**
 * 하위 화면의 공통 틀 — 병원·올레·일정·AI 일정이 같이 쓴다.
 *
 * 좌우 24 는 자식이 갖고(`px-6 md:px-0`) 768 이상의 40 은 틀이 갖는다. 홈과 같은 규칙이라
 * 전폭으로 흐르는 칩 줄이 모바일에서 화면 끝까지 갈 수 있다.
 */
export function PageShell({
  narrow = false,
  children,
  className,
  ...rest
}: {
  /** 폼 화면 — 안쪽 폭을 태블릿 480, 웹 560 으로 묶어 가운데 둔다. 뒤로 가기도 같은 왼쪽 선에 선다 */
  narrow?: boolean
  children: ReactNode
  className?: string
  'aria-busy'?: boolean | undefined
}) {
  return (
    <Canvas as="main" id="main-content" className="flex flex-col">
      <div
        {...rest}
        className={cn(
          'flex w-full flex-1 flex-col pt-1 pb-12 md:px-10 md:pt-2 md:pb-16',
          narrow ? 'mx-auto max-w-140 lg:max-w-160' : 'content-container',
          className,
        )}
      >
        {children}
      </div>
    </Canvas>
  )
}

type BackTarget = { label: string; href: string } | { label: string; onClick: () => void }

/** 제목이 가운데로 간 화면(진행 · 실패)의 머리. 뒤로 가기만 있다 */
export function PageBack({ back }: { back: BackTarget }) {
  return (
    <div className="px-6 md:px-0">
      <BackRow back={back} />
    </div>
  )
}

function BackRow({ back }: { back: BackTarget }) {
  return (
    <div className="flex h-12 items-center">
      {'href' in back ? (
        <BackLink href={back.href} label={back.label} variant="titleRow" />
      ) : (
        <BackButton label={back.label} onClick={back.onClick} />
      )}
    </div>
  )
}

/** 화면 머리 — 뒤로 가기 한 줄, 제목 한 줄, 설명 한 줄 */
export function PageHead({
  back,
  status,
  title,
  titleId,
  lead,
  trailing,
  trailingBeside = false,
  className,
}: {
  /** 화면을 떠나면 `href`, 같은 화면 안의 단계를 닫으면 `onClick` */
  back?: BackTarget | undefined
  /** 제목 위 상태 한 줄 (초안 · 확정) */
  status?: ReactNode
  title: ReactNode
  titleId?: string
  lead?: ReactNode
  /** 제목 줄 오른쪽 */
  trailing?: ReactNode
  /** 제목에 딸린 더보기 메뉴 — 모바일은 뒤로 가기 줄 오른쪽, md 이상은 제목 바로 옆 */
  trailingBeside?: boolean
  className?: string
}) {
  return (
    <div className={cn('relative px-6 md:px-0', className)}>
      {back !== undefined && <BackRow back={back} />}
      {status !== undefined && <div className="mb-1">{status}</div>}
      <div
        className={cn(
          'flex items-center justify-between gap-4',
          trailingBeside && 'md:justify-start md:gap-2',
        )}
      >
        <PageTitle id={titleId}>{title}</PageTitle>
        {trailing !== undefined && (
          <div
            className={cn(
              'shrink-0',
              // 모바일에서는 뒤로 가기 줄의 오른쪽 끝에 선다
              trailingBeside &&
                back !== undefined &&
                'absolute top-0 right-3 flex h-12 items-center md:static md:h-auto',
            )}
          >
            {trailing}
          </div>
        )}
      </div>
      {lead !== undefined && lead !== null && (
        <div className="text-body-1 text-fg-muted mt-1.5 break-keep">{lead}</div>
      )}
    </div>
  )
}

/** `BackLink` 의 titleRow 와 같은 모양의 버튼. 주소가 바뀌지 않는 단계를 닫을 때 쓴다 */
function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      data-back-bar=""
      onClick={onClick}
      className="text-body-2 text-fg-muted hover:text-fg focus-visible:ring-brand-500 -my-2 -ml-4 inline-flex h-11 cursor-pointer items-center gap-1 rounded-md px-3 font-semibold focus-visible:ring-2 focus-visible:outline-none md:my-0 md:-ml-1 md:px-0"
    >
      <ChevronLeftIcon size={24} aria-hidden className="text-fg shrink-0 md:hidden" />
      <ChevronLeftIcon size={16} aria-hidden className="hidden shrink-0 md:inline" />
      <span className="sr-only md:not-sr-only">{label}</span>
    </button>
  )
}

/** 화면 제목 — 28(모바일) · 32(태블릿) · 36(웹), `text-display` 가 폭마다 바꾼다 */
export function PageTitle({ id, children }: { id?: string | undefined; children: ReactNode }) {
  return (
    <h1
      id={id}
      className="text-display text-fg min-w-0 font-bold tracking-tight break-words break-keep"
    >
      {children}
    </h1>
  )
}

/** 글자만 있는 버튼. 누르는 높이는 44 를 지킨다 */
export const TEXT_ACTION_CLASS =
  'text-body-2 text-fg focus-visible:ring-brand-500 inline-flex min-h-11 cursor-pointer items-center rounded-md font-semibold focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50'

/**
 * 바깥으로 나가는 `<a>` 에 쓰는 테두리 버튼의 겉모양 — `Button variant="outline"` 과 같은 그림이다.
 * 새 창 링크는 `ButtonLink`(next/link)로 만들 수 없어 여기 둔다.
 */
export const OUTLINE_ACTION_CLASS =
  'border-border-strong bg-bg text-fg hover:bg-band focus-visible:ring-brand-500 inline-flex cursor-pointer items-center justify-center gap-2 rounded-md border font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50'

/** 고르는 칸 하나 — 고르면 잉크 테두리가 두꺼워진다. `radiogroup` 안에서 쓴다 */
export function OptionTile({
  selected,
  onSelect,
  children,
}: {
  selected: boolean
  onSelect: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      tabIndex={radioTabIndex(selected)}
      onKeyDown={handleRadioGroupKeyDown}
      onClick={onSelect}
      className={cn(
        'text-body-1 text-fg flex min-h-12 min-w-0 items-center rounded-md px-4 py-3 text-left font-semibold break-keep transition-colors',
        'focus-visible:ring-brand-500 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none',
        selected
          ? 'inset-ring-fg inset-ring-2'
          : 'inset-ring-border-strong hover:bg-band inset-ring',
      )}
    >
      {children}
    </button>
  )
}
