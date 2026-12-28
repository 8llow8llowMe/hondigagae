import type { ReactNode } from 'react'

import { fieldErrorId } from '@/components/field'
import { PetAvatar } from '@/components/pet-avatar'
import { petAgeText } from '@/lib/pet/describe'
import { cn } from '@/lib/utils/cn'
import type { Pet } from '@/types/pet'

/**
 * 반려견 고르기 — 얼굴 · 이름 · 품종이 한 칸이고, 고르면 잉크 테두리가 두꺼워진다.
 *
 * 체크 표시를 눈에 보이게 두지 않는 대신 네이티브 입력을 그대로 품는다. 방향키 이동과
 * "선택됨" 안내는 브라우저가 한다. `name` 은 검증 실패 때 첫 칸으로 포커스를 옮기는 표적이다.
 */
export function PetTiles({
  id,
  label,
  type,
  pets,
  selectedIds,
  onSelect,
  error,
  children,
}: {
  id: string
  label: string
  /** 한 마리만 고르면 `radio`, 여러 마리면 `checkbox` */
  type: 'radio' | 'checkbox'
  pets: readonly Pet[]
  selectedIds: readonly string[]
  onSelect: (petId: string) => void
  error?: string | undefined
  /** 칸 아래 설명 */
  children?: ReactNode
}) {
  const invalid = error !== undefined

  return (
    <fieldset
      className="flex min-w-0 flex-col"
      aria-invalid={invalid || undefined}
      aria-describedby={invalid ? fieldErrorId(id) : undefined}
    >
      <legend className="text-body-2 text-fg mb-2 font-semibold">{label}</legend>
      <div className="flex flex-col gap-2">
        {pets.map((pet) => {
          const selected = selectedIds.includes(pet.petId)
          const inputId = `${id}-${pet.petId}`
          return (
            <label
              key={pet.petId}
              htmlFor={inputId}
              className={cn(
                'relative flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-4 py-3',
                'has-[:focus-visible]:ring-brand-500 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-offset-2',
                selected
                  ? 'inset-ring-fg inset-ring-2'
                  : invalid
                    ? 'inset-ring-danger-500 inset-ring'
                    : 'inset-ring-border-strong hover:bg-band inset-ring',
              )}
            >
              <input
                type={type}
                id={inputId}
                name={id}
                value={pet.petId}
                checked={selected}
                onChange={() => onSelect(pet.petId)}
                aria-labelledby={`${inputId}-label`}
                aria-describedby={cn(`${inputId}-description`, invalid && fieldErrorId(id))}
                className="sr-only"
              />
              <PetAvatar url={pet.profileImageUrl} size="xl" />
              <span className="flex min-w-0 flex-col">
                <span
                  id={`${inputId}-label`}
                  className="text-body-1 text-fg font-semibold break-words break-keep"
                >
                  {pet.name}
                </span>
                <span
                  id={`${inputId}-description`}
                  className="text-body-2 text-fg-muted break-keep"
                >
                  {petTileText(pet)}
                </span>
              </span>
            </label>
          )
        })}
      </div>
      {invalid && (
        <p id={fieldErrorId(id)} className="text-caption text-danger-500 mt-1">
          {error}
        </p>
      )}
      {children}
    </fieldset>
  )
}

/** 품종을 모르면 서버가 준 크기 이름으로 대신한다. 이름만 남은 칸은 높이가 어긋난다 */
function petTileText(pet: Pet): string {
  const kind = pet.breed === null || pet.breed === '' ? pet.sizeType.name : pet.breed
  return [kind, petAgeText(pet.age)].filter((part) => part !== null).join(', ')
}
