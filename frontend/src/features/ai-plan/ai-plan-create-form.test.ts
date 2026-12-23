import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { describe, expect, it } from 'vitest'

import {
  AiPlanCreateForm,
  type AiPlanCreateFormProps,
} from '@/features/ai-plan/ai-plan-create-form'
import { SIGUNGU_LABEL } from '@/features/place/filter-labels'
import { NO_FORM_ERRORS } from '@/lib/form/field-errors'
import { messages } from '@/lib/messages'
import { EMPTY_AI_PLAN_FORM_VALUES } from '@/types/ai-plan'
import type { Pet } from '@/types/pet'

/*
  `SIGUNGU_LABEL` 의 키는 시군구 코드 `'3'`(서귀포시) · `'4'`(제주시) 다 — 지역코드가
  아니다. `noUncheckedIndexedAccess` 때문에 인덱스 접근이 `string | undefined` 라
  여기서 한 번만 좁혀 쓴다.
*/
const JEJU_SI = SIGUNGU_LABEL['4'] ?? ''
const SEOGWIPO_SI = SIGUNGU_LABEL['3'] ?? ''

/*
  「더 자세히 정할게요」 안의 컨트롤은 **펼쳐졌을 때만 마운트된다.** 열림은 마운트 시
  1회 판정이라(`hasAnyDetail`) 검사하려는 축과 **다른 축**의 값으로 열어야 한다 —
  지역 칩을 보려면 예산으로, 예산 칩을 보려면 지역으로 연다.
*/
const OPEN_BY_BUDGET = { budgetManwon: '30' } as const
const OPEN_BY_REGION = { sigunguCode: '4' } as const
// 접힌 줄 요약 span — `AiPlanDetailsDisclosure` 가 접혔을 때만 낸다
const SUMMARY_LINE = /<span class="[^"]*ms-auto [^"]*truncate[^"]*">([^<]*)<\/span>/

function pet(petId: string, name: string): Pet {
  return {
    petId,
    name,
    breed: '말티즈',
    birthYm: '2022-04',
    age: 4,
    sizeType: { code: 'SMALL', name: '소형견' },
    weightKg: null,
    profileImageUrl: null,
    representative: false,
    heatSensitive: true,
    coldSensitive: false,
    noiseSensitive: false,
    activityLevel: { code: 'MEDIUM', name: '보통' },
    walkPreferred: true,
    sociality: { code: 'HIGH', name: '높음' },
  }
}

function render(overrides: Partial<AiPlanCreateFormProps> = {}) {
  const props: AiPlanCreateFormProps = {
    values: EMPTY_AI_PLAN_FORM_VALUES,
    errors: NO_FORM_ERRORS,
    pets: [pet('1', '몽실이'), pet('2', '초코')],
    totalDays: null,
    submitting: false,
    submitCount: 0,
    favoriteCount: 0,
    today: '2026-09-02',
    onOpenPlacePicker: () => undefined,
    onValueChange: () => undefined,
    onSubmit: () => undefined,
    ...overrides,
  }

  return renderToStaticMarkup(createElement(AiPlanCreateForm, props))
}

describe('AiPlanCreateForm — 자유 입력은 선택이다 (아트보드 01)', () => {
  it('자유 입력 칸을 낸다', () => {
    const html = render()

    expect(html).toContain(messages.aiPlan.fieldNote)
    expect(html).toContain('<textarea')
  })

  it('예시 문구를 함께 둔다 — "뭘 써야 하지" 에서 막히지 않게', () => {
    expect(render()).toContain('예) “차 없이 다닐 수 있게”, “숙소는 서귀포 근처”')
  })

  it('500자로 상한을 건다 (AIPLAN_107)', () => {
    expect(render()).toContain('maxLength="500"')
  })
})

describe('AiPlanCreateForm — 지역 좁히기 (#251)', () => {
  /*
    계약에 `sigunguCode` 가 없던 동안에는 이 칩들을 빼고 "제주 전체에서 찾아요." 한 줄로
    대신하고 있었다. [PR #246](https://github.com/8llow8llowMe/hondigagae/pull/246) 이
    필드를 열면서 아트보드 01 대로 돌아왔다.
  */
  it('아트보드 01 의 세 갈래를 낸다', () => {
    const html = render({ values: { ...EMPTY_AI_PLAN_FORM_VALUES, ...OPEN_BY_BUDGET } })

    expect(html).toContain(messages.aiPlan.fieldRegion)
    expect(html).toContain(messages.aiPlan.fieldRegionAll)
    expect(html).toContain('제주시')
    expect(html).toContain('서귀포시')
  })

  /** 장소 찾기와 같은 표를 쓴다 — 같은 코드에 두 이름이 생기면 화면마다 다른 말을 한다 */
  it('선택지 이름을 장소 찾기와 같은 표에서 가져온다', () => {
    const html = render({ values: { ...EMPTY_AI_PLAN_FORM_VALUES, ...OPEN_BY_BUDGET } })

    expect(html).toContain(JEJU_SI)
    expect(html).toContain(SEOGWIPO_SI)
  })

  it('기본은 제주 전체가 골라져 있다 — 좁히는 것은 사용자가 고르는 일이다', () => {
    const html = render({
      values: { ...EMPTY_AI_PLAN_FORM_VALUES, ...OPEN_BY_BUDGET, sigunguCode: null },
    })

    // 배타 칩은 `aria-checked` 로 선택을 말한다
    expect(html).toContain('aria-checked="true"')
  })

  /** 좁히면 못 만들 수 있다는 것을 **고르기 전에** 말한다 — 서버가 전체로 넓혀 주지 않는다 */
  it('좁히기의 결과를 한 줄로 밝힌다', () => {
    expect(render({ values: { ...EMPTY_AI_PLAN_FORM_VALUES, ...OPEN_BY_BUDGET } })).toContain(
      messages.aiPlan.fieldRegionHint,
    )
  })
})

describe('AiPlanCreateForm — 반려견은 체크박스 여러 마리 (#128)', () => {
  it('반려견마다 이름과 설명을 낸다', () => {
    const html = render()

    expect(html).toContain('몽실이')
    expect(html).toContain('초코')
  })

  /*
    아트보드 01 은 "반려견은 라디오 — 한 마리" 였다. 담기 직전에 판정 기준을 명시적으로
    고르게 해서 그 이탈 근거인 "판정 기준이 모호해진다" 를 없앴다 (다견선택-세부명세 D1).
  */
  it('반려견을 체크박스로 고른다 — 라디오가 아니다', () => {
    const html = render()

    expect(html).toContain('type="checkbox"')
    expect(html).not.toContain('type="radio"')
  })

  /*
    **체크박스의 이름은 반려견 이름이다** (#1431). 값(`value`)은 Snowflake 숫자 id 라, 이름이 그것으로
    읽히면 스크린리더가 `765037894317510656 체크박스` 를 듣는다. 크기 · 민감도 설명은 이름이 아니라
    설명(`aria-describedby`)이다.
  */
  it('체크박스 이름은 반려견 이름을 가리키고, 설명은 따로 잇는다', () => {
    const html = render()
    const box = /<input type="checkbox" id="petIds-1"[^>]*>/.exec(html)?.[0] ?? ''

    expect(box).toContain('aria-labelledby="petIds-1-label"')
    expect(box).toContain('aria-describedby="petIds-1-description"')
    expect(html).toMatch(/<span id="petIds-1-label"[^>]*>몽실이<\/span>/)
  })

  it('여러 마리가 동시에 선택된 상태로 렌더된다', () => {
    const html = render({ values: { ...EMPTY_AI_PLAN_FORM_VALUES, petIds: ['1', '2'] } })

    expect(html.split('checked=""').length - 1).toBeGreaterThanOrEqual(2)
  })

  /*
    선택 근거는 한 줄이 늘 보이고, 어디에 쓰는지는 버튼으로 연 다이얼로그에 있다. 닫힌 첫
    렌더에는 자세한 설명이 서지 않는다.
  */
  it('선택 근거 한 줄과 44px 다이얼로그 버튼을 낸다', () => {
    const html = render()
    const button =
      new RegExp(`<button[^>]*>${messages.aiPlan.fieldPetHintLabel}`).exec(html)?.[0] ?? ''

    expect(html).toContain(messages.aiPlan.fieldPetHint)
    expect(button).toContain('aria-haspopup="dialog"')
    expect(button).toContain('min-h-11')
    expect(html).not.toContain(messages.aiPlan.fieldPetUsage)
  })
})

describe('AiPlanCreateForm — 예산은 칩 + 직접 입력', () => {
  it('어림값 칩 세 개와 상관없음을 준다', () => {
    const html = render({ values: { ...EMPTY_AI_PLAN_FORM_VALUES, ...OPEN_BY_REGION } })

    expect(html).toContain('20만원')
    expect(html).toContain('30만원')
    expect(html).toContain('50만원')
    expect(html).toContain(messages.aiPlan.budgetAny)
  })

  it('빈 값이면 상관없음이 골라져 있다 — 0 이 아니라 생략이 "안 정했다" 다', () => {
    const html = render({
      values: { ...EMPTY_AI_PLAN_FORM_VALUES, ...OPEN_BY_REGION, budgetManwon: '' },
    })
    // exclusive 칩은 role="radio" + aria-checked 다
    expect(html).toContain('aria-checked="true"')
  })

  /*
    **칩 · 입력칸 · 접힌 줄 요약이 한 값(`budgetManwon`)에서 나온다** (#1431). `30만원` 을 눌렀는데 칸은
    30 이고 `상관없음` 이 골라진 채였다는 재현이 있었다 — 셋이 같은 값을 읽는 한 그 조합은 그릴 수
    없다. 칸만 값과 갈라지는 길(하이드레이션 전에 친 값을 React 가 덮지 않고 남겨 두는 것)은 #1381
    의 하이드레이션 게이트가 닫았다. 여기서는 세 표시가 같은 값을 말하는 것을 잠근다.
  */
  it.each(['20', '30', '50'])(
    '%s만원을 고르면 그 칩만 골라지고 칸 · 요약도 같은 값이다',
    (preset) => {
      const html = render({
        values: { ...EMPTY_AI_PLAN_FORM_VALUES, ...OPEN_BY_REGION, budgetManwon: preset },
      })
      const checked = [...html.matchAll(/aria-checked="true"[^>]*>([^<]*)</g)].map((m) => m[1])

      expect(checked).toContain(`${preset}${messages.aiPlan.fieldBudgetUnit}`)
      expect(checked).not.toContain(messages.aiPlan.budgetAny)
      expect(html).toMatch(new RegExp(`id="budgetManwon"[^>]*value="${preset}"`))
    },
  )

  /*
    **접힌 줄 요약은 접혔을 때만 선다** (`AiPlanDetailsDisclosure`). 칩은 펼친 패널 안에 있어 둘이 한
    렌더에 함께 서는 일이 없다 — 예전 단언 `toContain('30만원')` 은 칩 글자만으로 늘 맞았다.
    그래서 요약이 말하는 값은 여기서 요소를 좁혀 잠근다. 예산이 있으면 펼쳐 열리므로 요약 줄이
    없어야 하고(칩이 말하는 값과 갈라질 자리 자체가 없다), 요약 문구의 조합은 `details.test.ts` 가 맡는다.
  */
  it.each(['20', '30', '50'])('%s만원이면 펼쳐 열려 접힌 줄 요약이 서지 않는다', (preset) => {
    const html = render({
      values: { ...EMPTY_AI_PLAN_FORM_VALUES, budgetManwon: preset },
    })

    expect(html).toContain('aria-expanded="true"')
    expect(html).not.toMatch(SUMMARY_LINE)
  })

  it('예산이 비어 접혀 있으면 접힌 줄 요약이 상관없음을 말한다', () => {
    const html = render({ values: EMPTY_AI_PLAN_FORM_VALUES })

    expect(html.match(SUMMARY_LINE)?.[1]).toContain(messages.aiPlan.detailsBudgetAny)
  })

  it('칸을 비우면 상관없음만 골라진다', () => {
    const html = render({
      values: { ...EMPTY_AI_PLAN_FORM_VALUES, ...OPEN_BY_REGION, budgetManwon: '' },
    })
    const checked = [...html.matchAll(/aria-checked="true"[^>]*>([^<]*)</g)].map((m) => m[1])

    expect(checked).toContain(messages.aiPlan.budgetAny)
    expect(checked.filter((label) => label?.endsWith(messages.aiPlan.fieldBudgetUnit))).toEqual([])
  })

  it('만원 단위임을 라벨로 밝힌다', () => {
    expect(render({ values: { ...EMPTY_AI_PLAN_FORM_VALUES, ...OPEN_BY_REGION } })).toContain(
      messages.aiPlan.fieldBudgetUnit,
    )
  })

  it('예산 칸은 number 가 아니다 — 휠 스크롤로 값이 바뀌면 안 된다', () => {
    expect(render({ values: { ...EMPTY_AI_PLAN_FORM_VALUES, ...OPEN_BY_REGION } })).toContain(
      'inputMode="numeric"',
    )
  })

  // 이슈 #986 — 만원 단위라 쉼표가 붙는 일은 드물지만 일정 예산과 같은 입력칸을 쓴다
  /*
    **라벨 → 칩 → 입력이 한 묶음이다** (#1178). 칩이 라벨보다 위에 서서 바로 위 `지역` 묶음의 일부처럼
    읽혔다(2026-10-06 사용성 점검 2회차).
  */
  it('예산 라벨이 칩보다 먼저이고 칩이 입력칸보다 먼저다', () => {
    const html = render({ values: { ...EMPTY_AI_PLAN_FORM_VALUES, ...OPEN_BY_REGION } })
    const label = html.search(/<label[^>]*for="budgetManwon"/)
    const chips = html.indexOf('20만원')
    const input = html.indexOf('id="budgetManwon"')

    expect(label).toBeGreaterThan(0)
    expect(label).toBeLessThan(chips)
    expect(chips).toBeLessThan(input)
  })

  it('칩 묶음의 이름이 보이는 라벨과 같다 — 화면에 없는 이름을 쓰지 않는다', () => {
    const html = render({ values: { ...EMPTY_AI_PLAN_FORM_VALUES, ...OPEN_BY_REGION } })

    expect(html).toContain(`aria-label="${messages.aiPlan.fieldBudget}"`)
    expect(html).not.toContain('예산 고르기')
  })

  it('예산 칸도 천 단위 쉼표로 보인다', () => {
    expect(
      render({ values: { ...EMPTY_AI_PLAN_FORM_VALUES, ...OPEN_BY_REGION, budgetManwon: '1500' } }),
    ).toContain('value="1,500"')
  })
})

describe('AiPlanCreateForm — 기대를 미리 맞춘다', () => {
  it('소요 시간과 저장 시점을 버튼 아래에 말한다', () => {
    expect(render()).toContain(messages.aiPlan.createSubmitHint)
  })

  /* `3일 일정이에요` 는 숙박이 몇 번인지 다시 세게 했다 (#1431) */
  it('기간을 다 고르면 N박 M일로 말한다', () => {
    expect(render({ totalDays: 3 })).toContain('2박 3일이에요.')
  })

  it('하루면 당일치기라고 말한다', () => {
    expect(render({ totalDays: 1 })).toContain('당일치기예요.')
  })

  it('기간이 덜 채워졌으면 기간을 말하지 않는다', () => {
    const html = render({ totalDays: null })
    expect(html).not.toContain('일이에요.')
    expect(html).not.toContain('당일치기')
  })

  it('제출 중에는 버튼을 잠근다', () => {
    expect(render({ submitting: true })).toContain('aria-busy="true"')
  })
})

describe('AiPlanCreateForm — 오류 표시', () => {
  it('폼 전체 오류를 role="alert" 로 낸다', () => {
    const html = render({ errors: { fields: {}, form: '요청 값이 올바르지 않습니다.' } })

    expect(html).toContain('role="alert"')
    expect(html).toContain('요청 값이 올바르지 않습니다.')
  })

  /*
    예산 칸은 접기 안에 있다. **오류를 낸 값을 함께 넘긴다** — 실제 화면에서도 오류는
    값에서 나오므로 접기가 펼쳐진 채로 열린다. (제출 시점에 펼치는 effect 는
    `renderToStaticMarkup` 이 effect 를 돌리지 않아 여기서 검사할 수 없다.)
  */
  it('필드 오류를 그 필드에 붙인다', () => {
    const html = render({
      values: { ...EMPTY_AI_PLAN_FORM_VALUES, budgetManwon: '3.5' },
      errors: { fields: { budgetManwon: messages.aiPlan.errorBudgetPositive }, form: null },
    })

    expect(html).toContain(messages.aiPlan.errorBudgetPositive)
    expect(html).toContain('aria-invalid="true"')
  })

  /*
    포커스 이동 effect 는 오류 키 전부를 `[id="…"], [name="…"]` 한 선택자로 묶어 대상을
    찾는다 (`focus-first-error.ts` · `docs/form-guide.md` §8). **effect 자체는 node 환경에서 돌지 않지만
    그 셀렉터가 무엇을 찾는지는 마크업으로 검사할 수 있다** — 오류 키와 `id`/`name` 이
    어긋나면 제출 실패 시 포커스가 조용히 아무 데도 안 간다. 체크박스 그룹만 `name` 으로
    잡힌다 (`CheckboxGroup` 은 `id` 를 각 체크박스의 `name` 으로 쓴다).

    **`sigunguCode` 와 `pinnedPlaces` 는 일부러 뺐다** — 가능한 오류 키 일곱 중 이 둘만
    §8 이 성립하지 않는다. 지역은 칩 그룹이고 담긴 곳은 목록이라 그 키를 `id`/`name` 으로
    다는 요소가 아예 없고, 그래서 포커스는 옮겨지지 않는다. 이 둘에서 오류가 났을 때 실제로
    일하는 것은 접기를 펼치는 effect 다 (`ai-plan-create-form.tsx` 의 `COLLAPSED_FIELDS`).
    **여기 넣으면 통과할 수 없으니, 넣기 전에 그 키를 실제로 다는 요소를 먼저 만들어야
    한다.**
  */
  it('id/name 을 가진 오류 키 다섯을 포커스 셀렉터가 찾는다', () => {
    const html = render({ values: { ...EMPTY_AI_PLAN_FORM_VALUES, ...OPEN_BY_REGION } })

    expect(html).toContain('id="startDate"')
    expect(html).toContain('id="endDate"')
    expect(html).toContain('id="requestNote"')
    expect(html).toContain('id="budgetManwon"')
    expect(html).toContain('name="petIds"')
  })
})

/*
  **네이티브 날짜 입력으로 되돌아가는 것을 막는 회귀 감시** (#162). `DateField` 는
  브라우저마다 다른 조작과 "여행 기간처럼 두 날짜의 관계를 보여줄 자리가 없다" 는 문제
  때문에 도입했다 (`date-field.tsx`). 새 날짜 입력이 `<input type="date">` 로 들어오면
  그 판단이 조용히 깨진다 — 같은 감시가 `plan-create-form.test.ts` 에도 있다.
*/
describe('AiPlanCreateForm — 날짜 입력이 네이티브로 돌아가지 않는다', () => {
  it('type="date" 를 쓰지 않는다', () => {
    expect(render()).not.toContain('type="date"')
  })
})

describe('AiPlanCreateForm — 선택 항목을 접는다', () => {
  it('아무것도 안 정했으면 지역 칩을 접어 둔다', () => {
    const html = render()

    expect(html).toContain(messages.aiPlan.detailsToggle)
    expect(html).not.toContain(JEJU_SI)
  })

  it('접힌 줄이 기본값을 읽어 준다', () => {
    expect(render()).toContain(
      `${messages.aiPlan.fieldRegionAll}, ${messages.aiPlan.detailsBudgetAny}`,
    )
  })

  it('예산이 이미 있으면 펼친 채로 연다 — 조건 바꾸기로 돌아온 경우다', () => {
    const html = render({
      values: { ...EMPTY_AI_PLAN_FORM_VALUES, budgetManwon: '30' },
    })

    expect(html).toContain(JEJU_SI)
  })

  it('필수 항목은 접지 않는다', () => {
    const html = render()

    expect(html).toContain(messages.aiPlan.fieldStartDate)
    expect(html).toContain(messages.aiPlan.fieldPet)
  })

  it('자유 요청은 접기 밖에 남는다 — AI 품질에 가장 크게 기여하는 입력이다', () => {
    expect(render()).toContain(messages.aiPlan.fieldNote)
  })
})

/** 메모의 권역 낱말 → 지역 칩 제안 — 이슈 #1381 */
describe('AiPlanCreateForm — 메모의 권역으로 지역을 제안한다 (#1381)', () => {
  const suggest = messages.aiPlan.regionSuggest.replace('{region}', '서귀포시')

  it('메모가 서귀포를 말하고 지역이 전체면 서귀포시로 좁힐지 묻는다', () => {
    const html = render({
      values: { ...EMPTY_AI_PLAN_FORM_VALUES, requestNote: '서귀포 위주로 이동은 짧게' },
    })

    expect(html).toContain(suggest)
    expect(html).toContain(messages.aiPlan.regionSuggestApply.replace('{region}', '서귀포시'))
    expect(html).toContain(messages.aiPlan.regionSuggestDismiss)
  })

  it('이미 그 지역이면 묻지 않는다', () => {
    const html = render({
      values: {
        ...EMPTY_AI_PLAN_FORM_VALUES,
        requestNote: '서귀포 위주로',
        sigunguCode: '3',
      },
    })

    expect(html).not.toContain(suggest)
  })

  it('다른 지역을 골라 뒀으면 메모 쪽으로 바꿀지 묻는다 — 바꾸지는 않는다', () => {
    const html = render({
      values: { ...EMPTY_AI_PLAN_FORM_VALUES, requestNote: '중문 근처', sigunguCode: '4' },
    })

    expect(html).toContain(suggest)
  })

  it('권역 낱말이 없으면 묻지 않는다', () => {
    expect(render()).not.toContain(messages.aiPlan.regionSuggestDismiss)
  })
})
