import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { PetListSection, type PetListSectionProps } from '@/features/pet/pet-list-section'
import { PET_LIST_CLASS } from '@/features/pet/pet-row-skeleton'
import { messages } from '@/lib/messages'
import { INSET_CLASS } from '@/lib/ui/inset'
import type { Pet } from '@/types/pet'

function pet(overrides: Partial<Pet> = {}): Pet {
  return {
    petId: '123456789012000001',
    name: '몽실이',
    breed: '말티즈',
    birthYm: '2017-05',
    age: 9,
    sizeType: { code: 'SMALL', name: '소형견', description: '체중 10kg 미만' },
    weightKg: null,
    profileImageUrl: null,
    representative: false,
    heatSensitive: false,
    coldSensitive: false,
    noiseSensitive: false,
    activityLevel: {
      code: 'MEDIUM',
      name: '보통',
      description: '일반적인 산책과 관광 일정을 소화합니다.',
    },
    walkPreferred: false,
    sociality: { code: 'HIGH', name: '높음', description: '다른 개나 사람과 잘 어울립니다.' },
    ...overrides,
  }
}

/** 행 `li` 의 class — 없으면 빈 문자열 */
function rowClasses(markup: string): string[] {
  return [...markup.matchAll(/<li(?: class="([^"]*)")?[^>]*>/g)].map(([, value]) => value ?? '')
}

function render(overrides: Partial<PetListSectionProps> = {}) {
  return renderToStaticMarkup(
    createElement(PetListSection, {
      pets: [pet()],
      totalCount: 1,
      loading: false,
      errorStatus: null,
      onRetry: () => undefined,
      ...overrides,
    }),
  )
}

describe('PetListSection', () => {
  it('반려견 2마리를 렌더한다', () => {
    const markup = render({
      pets: [pet(), pet({ petId: '123456789012000002', name: '초코' })],
      totalCount: 2,
    })

    expect(markup).toContain('몽실이')
    expect(markup).toContain('초코')
  })

  it('빈 목록은 EmptyState 이고 재시도 버튼이 없다', () => {
    const markup = render({ pets: [], totalCount: 0 })

    expect(markup).toContain(messages.pet.emptyTitle)
    expect(markup).not.toContain(messages.common.retry)
  })

  it('5xx 는 ErrorState 이고 재시도 버튼이 있다', () => {
    const markup = render({ errorStatus: 500 })

    expect(markup).toContain(messages.pet.loadFailedTitle)
    expect(markup).toContain(messages.common.retry)
  })

  it('loading 이면 스켈레톤만 렌더한다', () => {
    const markup = render({ loading: true })

    expect(markup).not.toContain('몽실이')
    expect(markup).not.toContain(messages.pet.register)
  })

  it('breed 가 null 이면 품종을 렌더하지 않는다 — "정보 없음" 을 그리지 않는다', () => {
    const markup = render({ pets: [pet({ breed: null })] })

    expect(markup).not.toContain('말티즈')
    expect(markup).toContain('몽실이')
  })

  it('breed 가 빈 문자열이어도 렌더하지 않는다 — 서버가 "" 를 저장할 수 있다', () => {
    const markup = render({ pets: [pet({ breed: '' })] })

    expect(markup).toContain('몽실이')
  })

  it('birthYm / age 가 null 이면 생년월·나이를 렌더하지 않는다', () => {
    const markup = render({ pets: [pet({ birthYm: null, age: null })] })

    expect(markup).not.toContain('2017-05')
    expect(markup).not.toContain('9세')
  })

  it('boolean 4개가 전부 false 면 성향 배지가 없다', () => {
    const markup = render()

    expect(markup).not.toContain(messages.pet.labels.heatSensitive)
    expect(markup).not.toContain(messages.pet.labels.walkPreferred)
  })

  it('true 인 성향만 문장으로 말한다', () => {
    const markup = render({
      pets: [pet({ heatSensitive: true, noiseSensitive: true })],
    })

    expect(markup).toContain('더위와 소음에 민감해요')
    expect(markup).not.toContain('추위')
    expect(markup).not.toContain(messages.pet.labels.walkPreferred)
  })

  it('enum metadata 의 name 을 그대로 렌더한다 — FE 매핑 테이블이 없다', () => {
    const markup = render({
      pets: [
        pet({
          sizeType: { code: 'SMALL', name: '작은 아이', description: '' },
          activityLevel: { code: 'HIGH', name: '아주 높음', description: '' },
        }),
      ],
    })

    expect(markup).toContain('작은 아이')
    expect(markup).toContain('활동량 아주 높음')
  })

  it('상한(5마리)이면 등록 버튼이 disabled 이고 이유가 함께 있다', () => {
    const markup = render({ totalCount: 5 })

    expect(markup).toContain('disabled=""')
    expect(markup).toContain(messages.pet.limitReached)
  })

  it('4마리면 등록 버튼이 활성이고 상한 문구가 없다', () => {
    const markup = render({ totalCount: 4 })

    expect(markup).not.toContain('disabled=""')
    expect(markup).not.toContain(messages.pet.limitReached)
  })

  it('카드가 Link 로 감싸여 수정 화면을 가리킨다 — div + onClick 이 아니다', () => {
    const markup = render()

    expect(markup).toContain('href="/pets/123456789012000001"')
  })

  it('행 제목은 h3 다 — 카드 제목(h2) 아래 한 단이다', () => {
    /*
      3a 에서 목록이 카드 안으로 들어오며 카드가 `h2`(`내 반려견`)를 갖는다. 행이 같은
      레벨에 남으면 문서 구조가 평평해진다 (#464).
    */
    const markup = render()

    expect(markup).toMatch(/<h3[^>]*>몽실이<\/h3>/)
    expect(markup).toMatch(/<h2[^>]*>내 반려견<\/h2>/)
  })

  it('건수를 상한과 함께 표시한다', () => {
    const markup = render({ totalCount: 2, pets: [pet()] })

    expect(markup).toContain('2마리 등록했어요. 5마리까지 등록할 수 있어요.')
  })
})

describe('PetListSection — 3층 표면 (DESIGN.md §0, #464)', () => {
  it('카드 하나로 그린다 — Surface 를 쓰고 카드가 하나다', () => {
    /*
      L1 의 외형(radius·테두리)은 `surface.test.ts` 가 소유한다 — 여기서 다시 단언하면
      프리미티브의 클래스 순서만 바뀌어도 이 화면 테스트가 깨진다.
    */
    const markup = render()

    expect(markup).toMatch(/^<section [^>]*aria-labelledby="pet-list-heading"/)
    expect(markup.match(/<section/g)).toHaveLength(1)
  })

  it('제목은 카드 안 h2 다 — h1 은 페이지가 sr-only 로 갖는다', () => {
    const markup = render()

    expect(markup).toContain('<h2 id="pet-list-heading"')
    expect(markup).not.toContain('<h1')
  })

  it('첫 줄 위에는 선이 없다 — 두 열이 되면 둘째 행도 첫 줄이다', () => {
    const markup = render({
      pets: [pet(), pet({ petId: '2', name: '초코' }), pet({ petId: '3', name: '보리' })],
      totalCount: 3,
    })

    expect(rowClasses(markup)).toEqual([
      '',
      'border-border border-t md:border-t-0',
      'border-border border-t',
    ])
  })

  it('네 상태가 모두 같은 좌우 여백에 선다', () => {
    // 축이 갈리면 목록이 바뀌는 순간 왼쪽 선이 뛴다 (#451)
    const CARD_INSET = INSET_CLASS.card

    expect(render({ loading: true })).toContain(CARD_INSET)
    expect(render({ errorStatus: 500 })).toContain(CARD_INSET)
    expect(render({ pets: [], totalCount: 0 })).toContain(CARD_INSET)
    expect(render()).toContain(CARD_INSET)

    // 페이지 인셋(40)이 카드 안에 남아 있지 않다
    expect(render()).not.toContain('md:px-10')
  })

  it('스켈레톤도 같은 목록 규약을 쓴다 — 로딩이 끝날 때 선이 새로 생기지 않는다', () => {
    const markup = render({ loading: true })

    expect(markup).toContain(PET_LIST_CLASS)
    expect(rowClasses(markup)).toEqual(rowClasses(render({ pets: [pet(), pet({ petId: '2' })] })))
    expect(markup).toContain('aria-busy="true"')
  })
})

describe('PetListSection — 등록 버튼은 셀 수 있을 때만 머리에 (#464)', () => {
  /*
    로딩 중에는 `totalCount` 가 0 이라 상한에 닿은 사람에게도 눌리는 버튼이 서고,
    눌러 들어가면 필드 10개를 채운 뒤 `PET_002` 를 받는다 — 이 화면이 막으려던 낭비다.
  */
  it('로딩 중에는 머리에 등록 버튼을 두지 않는다', () => {
    expect(render({ loading: true })).not.toContain(messages.pet.register)
  })

  it('오류에도 두지 않는다', () => {
    expect(render({ errorStatus: 500 })).not.toContain(messages.pet.register)
  })

  it('0건에는 EmptyState 의 등록 버튼 하나만 남는다', () => {
    const markup = render({ pets: [], totalCount: 0 })
    const buttons = markup.match(new RegExp(messages.pet.register, 'g'))

    expect(buttons).toHaveLength(1)
    expect(markup).toContain(messages.pet.emptyTitle)
  })

  it('상한에 닿으면 머리 버튼이 disabled 이고 이유를 글자로 함께 낸다', () => {
    const markup = render({ totalCount: 5, pets: [pet()] })

    expect(markup).toContain('disabled')
    expect(markup).toContain(messages.pet.limitReached)
    // 상한이라고 목록을 숨기지 않는다 — 여기서 지워야 새로 등록할 수 있다
    expect(markup).toContain('몽실이')
  })
})

describe('PetListSection — 머리 안내 (#1430)', () => {
  it('반려견이 있으면 등록을 처음부터 권하지 않는다', () => {
    const markup = render({
      pets: [pet(), pet({ petId: '2' }), pet({ petId: '3' })],
      totalCount: 3,
    })

    expect(markup).not.toContain(messages.pet.listDescription)
    expect(markup).toContain('3마리 등록했어요')
  })

  it('0건이면 등록을 한 번만 권한다', () => {
    const markup = render({ pets: [], totalCount: 0 })

    expect(markup).toContain(messages.pet.emptyDescription)
    expect(markup).not.toContain(messages.pet.listDescription)
  })

  it('상한이면 더 등록하라고 말하지 않는다', () => {
    const pets = ['1', '2', '3', '4', '5'].map((petId) => pet({ petId }))
    expect(render({ pets, totalCount: 5 })).toContain(
      '5마리 등록했어요. 반려견을 누르면 정보를 고칠 수 있어요.',
    )
  })

  it('로딩 중에는 기본 문장이다 — 0 을 센 것으로 읽지 않는다', () => {
    expect(render({ loading: true, pets: [], totalCount: 0 })).toContain(
      messages.pet.listDescription,
    )
  })
})

describe('PetListSection — 등록 뒤 다음 행동 (#1430)', () => {
  it('방금 등록한 아이로 AI 일정 만들기를 권한다', () => {
    const markup = render({ registeredPetId: '123456789012000001' })

    expect(markup).toContain('href="/ai-plans/new?pet=123456789012000001"')
    expect(markup).toContain('몽실이와 여행 만들기')
    expect(markup).toContain(messages.pet.nextStepDescription)
  })

  it('받침 있는 이름에는 "과" 를 붙인다', () => {
    const markup = render({
      pets: [pet({ name: '곰' })],
      registeredPetId: '123456789012000001',
    })

    expect(markup).toContain('곰과 여행 만들기')
  })

  it('id 가 없거나 목록에 없으면 권하지 않는다', () => {
    expect(render()).not.toContain('/ai-plans/new')
    expect(render({ registeredPetId: '999' })).not.toContain('/ai-plans/new')
  })
})

describe('PetRow — 체중 (#1430)', () => {
  it('체중이 있으면 행에 보인다', () => {
    const markup = render({ pets: [pet({ weightKg: 3.5 })] })

    expect(markup).toContain('3.5kg 소형견')
  })

  it('체중을 모르면 그리지 않는다 — 0kg 로 채우지 않는다', () => {
    const markup = render({ pets: [pet({ weightKg: null })] })

    expect(markup).not.toMatch(/\dkg/)
  })

  it('나이를 몰라도 체중은 보인다', () => {
    const markup = render({ pets: [pet({ age: null, birthYm: null, weightKg: 12 })] })

    expect(markup).toContain('말티즈, 12kg 소형견')
  })
})
