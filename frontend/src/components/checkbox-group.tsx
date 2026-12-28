import type { ReactNode } from 'react'

import { fieldErrorId } from '@/components/field'
import { messages } from '@/lib/messages'
import { cn } from '@/lib/utils/cn'

export type CheckboxOption = {
  value: string
  label: string
  /** 선택의 근거가 되는 보조 설명. 있으면 함께 노출한다 */
  description?: string | null
}

export type CheckboxGroupProps = {
  /** 오류 요소 id 의 근거이자 checkbox 들의 name 이다 */
  id: string
  label: string
  options: readonly CheckboxOption[]
  values: readonly string[]
  onValuesChange: (values: string[]) => void
  error?: string | undefined
  required?: boolean
  /**
   * 라벨 뒤에 붙는 보조 요소 — `InfoTip` 같은 것 (#1066). 없으면 아무것도 그리지 않는다.
   *
   * **있을 때는 그룹 이름을 라벨 글자로 좁힌다** (`aria-labelledby`). `<legend>` 안의 내용이
   * 통째로 fieldset 의 이름이 되는데, 거기에 버튼 이름("… 기준")까지 섞이면 체크박스로
   * 들어갈 때마다 그룹 이름이 보조 설명 버튼과 함께 읽힌다. 없을 때는 지금처럼 legend 가
   * 이름을 맡는다 — 기존 사용처의 마크업이 바뀌지 않는다 (component-guide.md §9).
   */
  trailing?: ReactNode
  className?: string
}

/**
 * 다중 선택 그룹 — 아트보드 01 의 반려견 선택 (#128).
 *
 * **`RadioGroup` 을 그대로 본떴다.** `<fieldset>` + `<legend>` · `fieldErrorId()` 공유 ·
 * 행 높이 44 · 선택 틴트 · `aria-invalid` 를 fieldset 에만 두는 것까지 같다
 * (component-guide.md §7). 같은 폼 안에서 두 그룹의 오류 표현이 갈리면 안 된다.
 *
 * **`PetCheckboxGroup` 에서 승격했다** (#622 · 명세 D13-8). AI 조건 폼 하나뿐이던
 * 사용처에 일정 수정 모달이 더해져 §9 의 "2곳 이상이면 `src/components/` 로 올리고
 * 도메인 용어(`pet`)를 이름에서 뗀다" 에 걸렸다. **동작은 그대로다** — 이동 · 이름
 * 변경뿐이고 새 prop(대표 배지 등)을 함께 얹지 않았다.
 *
 * **`Checkbox`(단일)와 합치지 않는다.** 그룹 시맨틱(`fieldset`/`legend`/그룹 오류)이
 * 없는 컴포넌트다.
 *
 * **`RadioGroup` 을 확장하지 않은 이유**: 단일/다중은 `value: T` ↔ `values: T[]` 로 타입이
 * 갈리고 `name` 공유·키보드 이동 규칙이 다르다. optional prop 하나로 겸하게 만들면
 * §9 의 "기본 동작을 바꾸는 변경" 이 된다.
 *
 * controlled 전용이다 (component-guide.md §5).
 */
export function CheckboxGroup({
  id,
  label,
  options,
  values,
  onValuesChange,
  error,
  required = false,
  trailing,
  className,
}: CheckboxGroupProps) {
  const invalid = error !== undefined
  const labelId = trailing === undefined ? undefined : `${id}-label`

  function toggle(value: string): void {
    onValuesChange(
      values.includes(value) ? values.filter((item) => item !== value) : [...values, value],
    )
  }

  return (
    <fieldset
      className={cn('flex flex-col gap-1', className)}
      aria-invalid={invalid ? true : undefined}
      aria-describedby={invalid ? fieldErrorId(id) : undefined}
      aria-labelledby={labelId}
    >
      <legend className="text-body-2 text-fg mb-1 font-semibold">
        {labelId === undefined ? label : <span id={labelId}>{label}</span>}
        {required && (
          <span aria-hidden="true" className="text-caption text-fg-muted ml-1 font-normal">
            {messages.form.requiredMark}
          </span>
        )}
        {trailing !== undefined && (
          <span className="ml-2 inline-flex align-middle">{trailing}</span>
        )}
      </legend>

      <div className="flex flex-col gap-2">
        {options.map((option) => {
          const optionId = `${id}-${option.value}`
          const checked = values.includes(option.value)
          const hasDescription = option.description !== undefined && option.description !== null
          /*
            **이름은 라벨 글자, 설명은 설명이다** (#1431). `<label>` 이 감싸기만 하면 이름이
            라벨 글자 + 설명 전부가 되고, 접근성 트리를 읽는 도구에 따라서는 `value`(반려견의
            Snowflake 숫자 id)가 이름처럼 드러났다 — `765037894317510656 체크박스`. 이름을
            라벨 글자 하나로 못박고 크기 · 민감도 같은 근거는 `aria-describedby` 로 잇는다.
          */
          const labelTextId = `${optionId}-label`
          const descriptionId = `${optionId}-description`

          return (
            <label
              key={option.value}
              htmlFor={optionId}
              className={cn(
                // 높이 44 — §7 하한이 아니라 이 자리에서 고른 값이다 (#883). 줄이려면 375 에서 재고 줄인다
                'flex min-h-11 cursor-pointer items-start gap-3 rounded-md border px-4 py-3',
                /*
                  **`focus-within` 이 아니라 `has-[:focus-visible]` 이다** — `RadioGroup` 과
                  같은 이유다. `focus-within` 은 마우스 클릭에도 걸려 선택 테두리 바깥에
                  링이 한 겹 더 그려졌다.
                */
                'has-[:focus-visible]:ring-brand-500 has-[:focus-visible]:ring-1 has-[:focus-visible]:ring-offset-0',
                checked ? 'border-fg ring-fg ring-1 ring-inset' : 'border-border-strong',
                invalid && 'border-danger-500',
              )}
            >
              <input
                type="checkbox"
                id={optionId}
                name={id}
                value={option.value}
                checked={checked}
                onChange={() => toggle(option.value)}
                aria-labelledby={labelTextId}
                aria-describedby={hasDescription ? descriptionId : undefined}
                className="accent-fg mt-1 size-4 shrink-0"
              />
              <span className="flex flex-col gap-1">
                <span id={labelTextId} className="text-body-2 text-fg font-medium">
                  {option.label}
                </span>
                {hasDescription && (
                  <span id={descriptionId} className="text-caption text-fg-muted">
                    {option.description}
                  </span>
                )}
              </span>
            </label>
          )
        })}
      </div>

      {invalid && (
        <p id={fieldErrorId(id)} className="text-caption text-danger-500">
          {error}
        </p>
      )}
    </fieldset>
  )
}
