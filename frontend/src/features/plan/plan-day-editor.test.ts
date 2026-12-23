import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import { PlanDayEditor } from '@/features/plan/plan-day-editor'
import { PlanDaySection } from '@/features/plan/plan-day-section'
import { PlanEditableItemRow } from '@/features/plan/plan-editable-item-row'
import { messages } from '@/lib/messages'
import { toEditItems, toggleRemoved } from '@/lib/plan/day-items'
import {
  planAlternative,
  planDayAdd,
  planDayItemTime,
  planDayVisit,
  planDayWalkSafety,
  planDetail,
  planVerdict,
} from '@/test/fixtures/plan'
import { readSourceWithoutComments } from '@/test/source'
import type { PlaceDetail } from '@/types/place'

const ITEMS = toEditItems(planDetail.items)

function render(overrides: Record<string, unknown> = {}) {
  return renderToStaticMarkup(
    createElement(PlanDayEditor, {
      day: 1,
      items: ITEMS,
      dirty: true,
      saving: false,
      error: null,
      announcement: '',
      focusTarget: null,
      onClearFocus: () => undefined,
      onMove: () => undefined,
      onToggleRemoved: () => undefined,
      onSave: () => undefined,
      onCancel: () => undefined,
      onSaveWithTimes: () => undefined,
      ...overrides,
    }),
  )
}

/** 위아래 버튼은 손잡이를 눌러야 열린다 — 정적 렌더에서는 행을 펼친 채로 그린다 */
function renderOpenRows(): string {
  return ITEMS.map((entry, index) =>
    renderToStaticMarkup(
      createElement(PlanEditableItemRow, {
        entry,
        index,
        total: ITEMS.length,
        missing: false,
        upRef: () => undefined,
        downRef: () => undefined,
        onMove: () => undefined,
        onToggleRemoved: () => undefined,
        defaultOpen: true,
      }),
    ),
  ).join('')
}

describe('PlanDayEditor — 편집 중 화면', () => {
  it('저장 전에는 아무것도 바뀌지 않는다고 말한다 — 낙관적 업데이트를 하지 않는다', () => {
    expect(render()).toContain(messages.plan.editHint)
  })

  it('거리 숫자 대신 안내 문장이 온다 — 순서를 옮길 때마다 숫자가 흔들리면 안 된다', () => {
    const markup = render()

    expect(markup).toContain(messages.plan.editDistanceNote)
    expect(markup).not.toContain('직선')
  })

  it('순서가 뜻을 갖는 목록이라 ol 이다', () => {
    expect(render()).toContain('<ol')
  })

  it('이동 버튼 이름이 어느 장소의 버튼인지 말한다 (#1427)', () => {
    const markup = render() + renderOpenRows()

    for (const entry of ITEMS) {
      const title = entry.item.title
      expect(markup).toContain(`aria-label="${messages.plan.editMoveUp.replace('{title}', title)}"`)
      expect(markup).toContain(
        `aria-label="${messages.plan.editMoveDown.replace('{title}', title)}"`,
      )
      expect(markup).toContain(
        `aria-label="${messages.plan.editRemoveLabel.replace('{title}', title)}"`,
      )
    }
    // 템플릿 자리표시자가 화면에 새지 않는다
    expect(markup).not.toContain('{title}')
  })

  it('삭제 표시한 행은 복구 이름도 장소명을 단다 — 보이는 글자는 그대로다', () => {
    const markup = render({ items: toggleRemoved(ITEMS, 0) })
    const title = ITEMS[0]!.item.title

    expect(markup).toContain(
      `aria-label="${messages.plan.editRestoreLabel.replace('{title}', title)}"`,
    )
    expect(markup).toContain(`>${messages.plan.editRestore}<`)
  })

  it('이동 버튼은 높이 44 다 — 글자 버튼이라 가로도 터치 타깃 하한을 채운다 (#1427 · DESIGN.md §7)', () => {
    const markup = renderOpenRows()
    const moveButtons = [...markup.matchAll(/<button[^>]*aria-label="[^"]*로 이동"[^>]*>/g)].map(
      (match) => match[0],
    )

    expect(moveButtons).toHaveLength(ITEMS.length * 2)
    for (const button of moveButtons) {
      // 글자가 든 버튼이라 가로는 글자와 좌우 여백이 정한다
      expect(button).toContain('h-11')
      expect(button).toContain('px-4')
      expect(button).not.toContain('h-8')
    }
  })

  it('삭제 · 복구 버튼도 높이 44 다 — 같은 행의 이동 버튼과 같은 하한 (#1470 · DESIGN.md §7)', () => {
    const removeButtons = (markup: string) =>
      [...markup.matchAll(/<button[^>]*aria-label="[^"]*(삭제|복구)[^"]*"[^>]*>/g)].map(
        (match) => match[0],
      )

    const normal = removeButtons(render())
    const restored = removeButtons(render({ items: toggleRemoved(ITEMS, 0) }))

    expect(normal).toHaveLength(ITEMS.length)
    expect(restored).toHaveLength(ITEMS.length)
    for (const button of [...normal, ...restored]) {
      expect(button).toContain('h-11')
      expect(button).not.toContain('h-8')
    }
  })

  it('진입하면 포커스를 받을 수 있는 제목 영역이 맨 앞에 선다 (#1427)', () => {
    const markup = render()

    expect(markup).toMatch(/^<div[^>]*><div tabindex="-1"/)
    expect(markup.indexOf('<h1')).toBeLessThan(markup.indexOf('<ol'))
  })

  it('손잡이는 접혀 있다고 알리고 펼치기 전에는 위아래 버튼이 없다', () => {
    const markup = render()
    const handles = [...markup.matchAll(/<button[^>]*data-drag-handle[^>]*>/g)].map((m) => m[0])

    expect(handles).toHaveLength(ITEMS.length)
    for (const handle of handles) {
      expect(handle).toContain('aria-expanded="false"')
      expect(handle).toContain('size-11')
    }
    expect(markup).not.toContain(messages.plan.editMoveUpShort)
  })

  it('맨 위의 위로 이동과 맨 아래의 아래로 이동은 잠긴다', () => {
    // 2개짜리 목록이라 disabled 가 정확히 2개(첫 행 위 / 마지막 행 아래)여야 한다
    const markup = renderOpenRows()
    const disabledCount = markup.split('disabled=""').length - 1

    expect(ITEMS).toHaveLength(2)
    expect(disabledCount).toBe(2)
  })

  it('삭제 표시는 취소선과 문구로 이중 전달한다 — 색·선만으로 알리지 않는다', () => {
    const markup = render({ items: toggleRemoved(ITEMS, 0) })

    expect(markup).toContain('line-through')
    expect(markup).toContain(messages.plan.editRemoveMark)
    expect(markup).toContain(messages.plan.editRestore)
  })

  it('삭제해도 목록에서 빼지 않는다 — 복구가 자리를 잃지 않게', () => {
    const markup = render({ items: toggleRemoved(ITEMS, 0) })

    expect(markup).toContain(planDetail.items[0]?.title as string)
  })

  it('조회되지 않는 항목을 편집 진입 시 미리 짚는다 (PLAN_004 후보)', () => {
    // 장소를 가리키는데 `place` 가 비었다 — delisting 이거나 tour-service 장애다 (#115)
    const markup = render({ items: toEditItems([{ ...planDetail.items[0]!, place: null }]) })

    expect(markup).toContain(messages.plan.editMissingPlaceMark)
  })

  it('요약이 온 항목에는 붙이지 않는다 — 멀쩡한 행을 문제처럼 보이게 하지 않는다', () => {
    expect(render()).not.toContain(messages.plan.editMissingPlaceMark)
  })

  it('WALK 는 place 가 비어도 짚지 않는다 — 애초에 물어볼 장소가 없다', () => {
    const walk = {
      ...planDetail.items[0]!,
      itemType: { code: 'WALK', name: '산책', description: null },
      place: null,
    }

    expect(render({ items: toEditItems([walk]) })).not.toContain(messages.plan.editMissingPlaceMark)
  })

  it('변경이 없으면 저장을 잠그고 그 이유를 aria-describedby 로 준다', () => {
    const markup = render({ dirty: false })

    expect(markup).toContain('aria-describedby="plan-edit-no-changes"')
    expect(markup).toContain(messages.plan.editNoChanges)
  })

  it('변경이 있으면 이유 문구를 내지 않는다', () => {
    expect(render()).not.toContain(messages.plan.editNoChanges)
  })

  it('이동·삭제를 aria-live 로 알린다', () => {
    const markup = render({ announcement: '2번째로 이동했어요' })

    expect(markup).toContain('aria-live="polite"')
    expect(markup).toContain('2번째로 이동했어요')
  })
})

/**
 * **순서 편집에는 시각 입력이 없다** (#1028 · 명세 G0). 시각은 일정 목록의 칩이 고친다 —
 * 편집 저장이 시각을 지우지 않는다는 것은 `day-items.test.ts` 의 `planDayItemsPayload` 가 잰다.
 */
describe('PlanDayEditor — 시각 입력이 없다 (#1028)', () => {
  it('시각 입력 · 안내 문구가 없다 — 시각이 있는 항목이어도 그렇다', () => {
    const withTime = { ...planDetail.items[0]!, startTime: '10:30:00' }
    const markup = render({ items: toEditItems([withTime, planDetail.items[1]!]) })

    expect(markup).not.toContain('type="time"')
    expect(markup).not.toContain('시작 시각은 선택이에요')
    expect(markup).not.toContain('시작 시각 지우기')
  })
})

/**
 * **카드 전체가 손잡이다** (#1029 · 명세 E4). 누름을 끌기로 바꾸는 판정은
 * `lib/plan/drag-gesture.test.ts` 가, 실제 끌기·스크롤은 `e2e/plan-edit-drag.spec.ts` 가 잰다.
 * 여기서는 그 판정이 기대는 마크업만 본다.
 */
describe('PlanDayEditor — 카드 끌기 (#1029)', () => {
  function cards(markup: string): string[] {
    return markup.match(/<li class="[^"]*"/g) ?? []
  }

  it('안내 문구가 카드를 끈다고 말한다 — 번호만 잡던 때의 문구가 아니다', () => {
    const markup = render()

    expect(markup).toContain(messages.plan.editHint)
    expect(messages.plan.editHint).toContain('카드를 끌거나 화살표')
    expect(markup).not.toContain('번호를 끌어')
  })

  it('끌기 전 카드는 세로 스크롤을 브라우저에 넘긴다 — 목록 위에서도 화면이 올라가야 한다', () => {
    const [first] = cards(render())

    expect(first).toContain('touch-pan-y')
    // 두 손가락 확대를 막지 않는다 — 카드가 화면 대부분을 덮는다 (#1029 검토)
    expect(first).toContain('touch-pinch-zoom')
    expect(first).not.toContain('touch-none')
    expect(first).toContain('cursor-grab')
  })

  it('길게 누르는 동안 글자 선택 · iOS 콜아웃이 뜨지 않게 한다', () => {
    const [first] = cards(render())

    expect(first).toContain('select-none')
    expect(first).toContain('[-webkit-touch-callout:none]')
  })

  it('끌기 전에는 들린 모양이 아니다 — 그림자·z 는 끄는 카드에만', () => {
    for (const card of cards(render())) {
      expect(card).not.toContain('shadow-md')
      expect(card).not.toContain('z-10')
    }
  })

  it('카드에 역할 · tabIndex 를 더하지 않는다 — 키보드 경로는 이동 버튼이다', () => {
    const markup = render()

    expect(markup).not.toMatch(/<li[^>]*(role|tabindex)=/)
  })

  it('번호 손잡이의 title 이 사라졌다 — 카드 전체가 손잡이다', () => {
    expect(render()).not.toContain('끌어서 순서 바꾸기')
  })
})

describe('PlanDayEditor — 저장 실패', () => {
  it('5xx 는 다시 시도할 수 있다고 말하고 편집 내용이 남아 있음을 알린다', () => {
    const markup = render({
      error: { message: messages.plan.editSaveErrorDescription, retriable: true },
    })

    expect(markup).toContain(messages.plan.editSaveErrorTitle)
    expect(markup).toContain('편집한 내용은 그대로 있어요')
    // 저장 버튼이 살아 있어야 다시 시도할 수 있다
    expect(markup).toContain(messages.plan.editSave)
  })

  it('PLAN_004 는 재시도를 권하지 않는다 — 같은 본문이 같은 400 을 받는다', () => {
    const markup = render({
      error: { message: messages.plan.editMissingPlaceError, retriable: false },
    })

    expect(markup).toContain('목록에서 빼면 저장할 수 있어요')
    expect(markup).not.toContain(messages.plan.editSaveErrorTitle)
  })

  it('실패해도 편집 목록이 그대로 남는다', () => {
    const markup = render({
      error: { message: messages.plan.editMissingPlaceError, retriable: false },
    })

    expect(markup).toContain(planDetail.items[0]?.title as string)
    expect(markup).toContain(planDetail.items[1]?.title as string)
  })
})

describe('PlanDaySection — 편집 진입', () => {
  function renderSection(overrides: Record<string, unknown> = {}) {
    return renderToStaticMarkup(
      createElement(PlanDaySection, {
        day: 1,
        date: '2026-09-12',
        rows: [{ item: planDetail.items[0]!, distanceMeters: 4100, distanceKind: 'previous' }],
        places: new Map<string, PlaceDetail>(),
        verdict: {
          ...planVerdict,
          indoorAlternatives: [planAlternative({ placeId: '212481712381923330', title: '오설록' })],
        },
        petConditionApplied: true,
        basisPetName: null,
        verdictFailed: false,
        onRetryVerdict: () => undefined,
        onStartEdit: () => undefined,
        add: planDayAdd,
        visit: planDayVisit,
        walkSafety: planDayWalkSafety,
        itemTime: planDayItemTime,
        regenerateHref: '/plans/1/days/1/regenerate',
        ...overrides,
      }),
    )
  }

  it('항목이 있으면 순서 편집 버튼을 낸다', () => {
    expect(renderSection()).toContain(messages.plan.editDayAction)
  })

  it('항목이 0개면 순서 편집을 내지 않는다 — 바꿀 순서가 없다', () => {
    expect(renderSection({ rows: [] })).not.toContain(messages.plan.editDayAction)
  })

  /* 편집 중에는 편집기가 상세를 통째로 대신한다 — 순서 편집 버튼 · 거리 · 실내 대안이 함께 빠진다 */
  it('편집 중에는 일자 섹션 대신 편집기가 선다', () => {
    const source = readSourceWithoutComments('src/features/plan/plan-detail-section.tsx')

    expect(source).toMatch(
      /\{editingDay !== null \? \([\s\S]*?<PlanDayEditor(?:(?!<PlanDaySection)[\s\S])*?\) : \([\s\S]*?<PlanDaySection/,
    )
  })

  it('편집기에는 실내 대안 블록이 없다 — 다른 조작을 섞지 않는다', () => {
    expect(renderSection()).toContain(messages.plan.indoorAlternativesTitle)
    expect(render()).not.toContain(messages.plan.indoorAlternativesTitle)
  })
})

describe('PlanDayEditor — 시각 역행 확인 (#1424)', () => {
  it('묻지 않을 때는 저장 버튼 하나다 — 확인 문구가 없다', () => {
    const markup = render()

    expect(markup).not.toContain(messages.plan.editTimeRealignTitle)
    expect(markup).toContain(messages.plan.editSave)
  })

  it('물을 때는 저장 자리에 확인과 두 답이 서고, 거꾸로 흐르는 시각 줄을 보여 준다', () => {
    const markup = render({ timeRealign: '10:00 → 15:00 → 12:30' })

    expect(markup).toContain(messages.plan.editTimeRealignTitle)
    expect(markup).toContain('10:00 → 15:00 → 12:30')
    expect(markup).toContain(messages.plan.editTimeRealignAction)
    expect(markup).toContain(messages.plan.editTimeKeepAction)
    // 그만둘 길은 남는다
    expect(markup).toContain(messages.plan.editCancel)
  })

  it('확인은 이름을 가진 묶음이다 — 스크린리더가 무엇을 묻는지 읽는다', () => {
    const markup = render({ timeRealign: '10:00 → 09:00' })

    expect(markup).toContain('role="group"')
    expect(markup).toContain('aria-labelledby="plan-edit-time-realign-title"')
  })
})
