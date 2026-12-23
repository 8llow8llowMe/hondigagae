import { MyPageRow } from '@/features/member/my-page-row'
import { messages } from '@/lib/messages'
import type { Pet } from '@/types/pet'

/**
 * 내 반려견으로 가는 행 — 둘째 줄이 아이들 이름이다. 몇 마리인지는 이름을 세면 보이고
 * 상한(5마리)은 목록 화면이 말한다.
 *
 * 0마리여도 행을 남기고 문구만 바꾼다 — 조회 실패(부르는 쪽이 행을 뺀다)와 다르다.
 */
export function MyPetsRow({ pets }: { pets: Pet[] }) {
  return (
    <MyPageRow
      href="/pets"
      label={messages.member.myPets}
      detail={
        pets.length === 0 ? messages.member.petsEmpty : pets.map((pet) => pet.name).join(', ')
      }
      heading
    />
  )
}
