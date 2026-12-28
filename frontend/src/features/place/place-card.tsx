import Link from 'next/link'

import type { ReactNode } from 'react'

import { Skeleton } from '@/components/skeleton'
import { PlacePhoto } from '@/features/place/place-photo'
import { cn } from '@/lib/utils/cn'

/**
 * 장소 목록. **좁은 화면은 한 줄에 하나, 태블릿은 둘, 웹은 사진 카드 셋이다.**
 *
 * 장소 찾기 · 저장한 장소 · 검색 랜딩이 같은 목록을 쓴다. 행 사이 선은 카드가 되는
 * 웹에서 사라지므로 목록이 아니라 칸이 갖는다.
 */
export function PlaceCardList({
  children,
  ...aria
}: {
  children: ReactNode
  'aria-busy'?: boolean | undefined
  'aria-label'?: string
}) {
  return (
    <ul
      {...aria}
      className="grid grid-cols-1 px-6 md:grid-cols-2 md:gap-x-10 md:px-0 lg:grid-cols-3 lg:gap-x-6 lg:gap-y-8"
    >
      {children}
    </ul>
  )
}

const ITEM_CLASS =
  'border-border min-w-0 border-t first:border-t-0 md:nth-2:border-t-0 lg:border-t-0'

export function PlaceCard({
  href,
  title,
  meta,
  metaWrap = false,
  status,
  photo,
  action,
  notice,
  priority = false,
  headingLevel = 3,
}: {
  href: string
  title: string
  meta: string | null
  /** 메타 자리에 문장이 올 때. 한 줄로 자르지 않는다 */
  metaWrap?: boolean
  status?: ReactNode
  photo: {
    src: string | null
    cpyrhtDivCd: string | null | undefined
    illustration?: string | null
    typeName?: string | null
    emptyLabel: string
  }
  /** 오른쪽 버튼(저장). 링크 안에 넣지 않는다 — 버튼과 링크가 겹치면 둘 다 못 누른다 */
  action?: ReactNode
  /** 행 아래 오류 한 줄 */
  notice?: ReactNode
  priority?: boolean
  /** 위에 선 제목 바로 아래 단. 화면 제목(`h1`) 밑에 곧장 오면 2 다 */
  headingLevel?: 2 | 3
}) {
  const Heading = `h${headingLevel}` as const

  return (
    <li className={ITEM_CLASS}>
      <div className="relative flex items-center gap-2 py-4 lg:py-0">
        <Link
          href={href}
          className="focus-visible:ring-brand-500 flex min-w-0 flex-1 items-center gap-4 rounded-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none lg:flex-col lg:items-stretch"
        >
          <PlacePhoto {...photo} size="card" priority={priority} />
          <div className={cn('min-w-0 flex-1', action !== undefined && 'lg:pr-11')}>
            <Heading className="text-title-2 text-fg line-clamp-2 font-bold break-words">
              {title}
            </Heading>
            {meta !== null && (
              <p
                className={cn(
                  'text-body-2 text-fg-muted tabular-nums',
                  metaWrap ? 'break-keep' : 'line-clamp-1',
                )}
              >
                {meta}
              </p>
            )}
            {status !== undefined && <div className="mt-1 flex">{status}</div>}
          </div>
        </Link>
        {action !== undefined && (
          <div className="-mr-3 shrink-0 lg:absolute lg:top-60 lg:right-0">{action}</div>
        )}
      </div>
      {notice}
    </li>
  )
}

export function PlaceCardSkeleton() {
  return (
    <li className={ITEM_CLASS}>
      <div className="flex items-center gap-4 py-4 lg:flex-col lg:items-stretch lg:py-0">
        <Skeleton
          variant="thumbnail"
          className="size-23 shrink-0 rounded-sm md:size-28 lg:h-57.5 lg:w-full"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Skeleton className="h-5 w-3/5" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-2/5" />
        </div>
      </div>
    </li>
  )
}

export const PLACE_CARD_SKELETON_COUNT = 6
