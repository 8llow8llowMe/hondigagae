import Link from 'next/link'

import { Badge } from '@/components/badge'
import { ChevronRightIcon } from '@/components/icons'
import { PetPhoto } from '@/features/pet/pet-photo'
import { messages } from '@/lib/messages'
import { petSummaryText, petTraitSentence } from '@/lib/pet/describe'
import { cn } from '@/lib/utils/cn'
import type { Pet } from '@/types/pet'

/**
 * 반려견 목록 항목의 구분선 — `md` 부터 두 열이라 **둘째 항목 위에는 선이 없다**(첫 줄이다).
 * 항목 사이에만 긋는다. 스켈레톤이 같은 값을 써서 로딩이 끝날 때 선이 새로 생기지 않는다.
 */
export function petItemDivider(index: number): string {
  return cn(index > 0 && 'border-border border-t', index === 1 && 'md:border-t-0')
}

/**
 * 반려견 한 항목 — 얼굴, 이름, 한 줄 소개, 성향 문장.
 *
 * **라벨-값 나열도 배지 묶음도 아니다.** 여러 아이를 훑을 때 필요한 것은 누구이고 무엇이
 * 다른지라, 이름을 가장 크게 두고 나머지는 사람이 말하듯 두 줄로 잇는다. 조립은
 * `lib/pet/describe.ts` 의 순수 함수가 맡는다. `null` 인 값은 자리째 뺀다 — "정보 없음" 을
 * 그리지 않는다 (목록-세부명세 D5).
 *
 * **행 전체가 `Link` 다.** `div` + `onClick` 은 키보드로 도달할 수 없다 (목록-세부명세 D6).
 * 행 안에 별도 링크·버튼을 두지 않는다 — 중첩 링크가 된다. 수정·삭제는 이동한 화면에서 한다.
 */
export function PetRow({ pet, index = 0 }: { pet: Pet; index?: number }) {
  const trait = petTraitSentence(pet)

  return (
    <li className={petItemDivider(index)}>
      <Link
        href={`/pets/${pet.petId}`}
        className="focus-visible:ring-brand-500 flex items-center gap-4 rounded-md py-5 focus-visible:ring-2 focus-visible:outline-none"
      >
        <PetPhoto url={pet.profileImageUrl} second={index % 2 === 1} />

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center gap-2">
            {/* 화면 제목(`내 반려견`)이 h2 라 항목은 한 단 아래다 */}
            <h3 className="text-title-2 text-fg truncate font-bold">{pet.name}</h3>
            {/* **대표는 하나뿐이라 신호로 산다.** 모든 행에 붙는 표시가 아니다 */}
            {pet.representative && (
              <Badge tone="brand" className="shrink-0">
                {messages.pet.representativeBadge}
              </Badge>
            )}
          </div>
          <p className="text-body-2 text-fg-muted break-keep tabular-nums">{petSummaryText(pet)}</p>
          {trait !== null && <p className="text-body-2 text-fg break-keep">{trait}</p>}
        </div>

        <ChevronRightIcon size={20} className="text-fg shrink-0" />
      </Link>
    </li>
  )
}
