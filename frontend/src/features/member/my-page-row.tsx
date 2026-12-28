import Link from 'next/link'

import type { ReactNode } from 'react'

import { ChevronRightIcon } from '@/components/icons'

/**
 * 내 정보의 이동 행 — 이름 한 줄, 있으면 지금 상태 한 줄, 오른쪽 꺾쇠.
 *
 * **아이콘도 아바타도 앞세우지 않는다.** 항목이 여섯뿐이고 이름이 곧 내용이라, 앞에 그림을
 * 세우면 글자보다 그림이 먼저 읽힌다. 줄 전체가 링크라 어디를 눌러도 된다. 좌우 여백은 목록이
 * 갖는다 — 행이 가지면 행 사이 선이 화면 끝까지 간다.
 */
export function MyPageRow({
  href,
  label,
  detail,
  heading = false,
}: {
  href: string
  label: string
  /** 지금 상태(아이들 이름 · 몇 곳). 모르면 넘기지 않는다 — 빈 줄을 남기지 않는다 */
  detail?: ReactNode
  /** 이름을 `h3` 로 — 제목 훑기로 찾아갈 곳에만 준다 */
  heading?: boolean
}) {
  const Label = heading ? 'h3' : 'span'

  return (
    <li>
      <Link
        href={href}
        className="focus-visible:ring-brand-500 flex min-h-14 items-center gap-3 rounded-md py-4 focus-visible:ring-2 focus-visible:-outline-offset-2 focus-visible:outline-none"
      >
        <span className="min-w-0 flex-1">
          <Label className="text-title-2 text-fg block font-semibold">{label}</Label>
          {detail !== undefined && detail !== null && (
            <span className="text-body-2 text-fg-muted block truncate tabular-nums">{detail}</span>
          )}
        </span>
        <ChevronRightIcon size={20} className="text-fg shrink-0" />
      </Link>
    </li>
  )
}
