import { messages } from '@/lib/messages'
import { withCompanionParticle } from '@/lib/text/korean'
import type { Pet } from '@/types/pet'

/**
 * 나이 한 조각. **단위를 여기서만 정한다.**
 *
 * 서버는 숫자(`age`)만 주므로 단위는 전부 FE 문구다. 조립 지점이 흩어져 있어
 * 반려견 목록은 `6세`, 일정 만들기 폼은 `6살` 로 같은 값을 다르게 부르고 있었다
 * (dev 실데이터로 확인). `살` 로 통일한다 — 이 서비스의 어미는 해요체이고
 * (`DESIGN.md` §1) 아래 주석이 세 자리에서 `4살` 을 정본 예시로 들고 있다.
 *
 * 모르면 **빈 문자열이 아니라 `null`** 이다. 호출부가 그 줄을 빼도록 한다.
 *
 * **0 은 `1살 미만` 이다** (#1022). 서버는 나이를 정수로 주므로 첫 돌 전 강아지가
 * `0살` 로 보였다 — 틀린 값은 아니지만 "나이를 모른다" 로도 읽힌다.
 */
export function petAgeText(age: number | null): string | null {
  if (age === null) return null
  return age === 0 ? '1살 미만' : `${age}살`
}

/**
 * 체중 한 조각 — `3.5kg` (#1430). 단위는 `messages.pet.weightUnit` 과 같은 `kg` 다.
 *
 * **모르면 `null` 이다.** 체중은 선택 입력이라 `null` 은 "모름" 이지 0 이 아니다 —
 * `0kg` 로 그리면 틀린 사실이 된다. 호출부가 그 조각을 뺀다.
 */
export function petWeightText(weightKg: number | null): string | null {
  if (weightKg === null || !Number.isFinite(weightKg)) return null
  return `${weightKg}${messages.pet.weightUnit}`
}

/**
 * 반려견 한 줄 소개.
 *
 * **크기를 넣는 자리와 빼는 자리가 다르다.**
 * - 홈 프로필 카드(`말티즈 · 소형견 · 4살`) — 크기는 적합도 판정의 입력이라 보여준다
 * - 일정 필터 레일 · 만들기 폼(`말티즈 · 4살`) — 여기서는 두 마리를 구별하기만 하면 되고
 *   280 레일에 세 조각은 잘린다. 아트보드 `여행 일정` 05 도 두 조각만 쓴다
 *
 * 체중은 여기 넣지 않는다 — 반려견 목록 행만 따로 보여준다(`petWeightText`, #1430).
 *
 * 조각이 하나도 없으면 **빈 문자열이 아니라 `null`** 이다. 호출부가 빈 줄을 렌더해
 * 자리만 차지하는 것을 막는다.
 */
export function describePet(pet: Pet, options: { size?: boolean } = {}): string | null {
  const parts = [
    pet.breed,
    options.size === true ? pet.sizeType.name : null,
    petAgeText(pet.age),
  ].filter((part): part is string => part !== null && part !== '')

  return parts.length === 0 ? null : parts.join(' · ')
}

/**
 * 목록 행의 둘째 줄 — `말티즈, 9살, 3.5kg 소형견, 활동량 높음`.
 *
 * 모르는 값(`null` · 빈 품종)은 자리를 남기지 않고 뺀다. **활동량은 보통이 아닐 때만**
 * 말한다 — 여러 아이를 훑을 때 필요한 것은 서로 다른 점이고, 전체 값은 수정 화면이 갖는다.
 * 문구는 **서버 metadata 의 `name` 을 그대로** 쓴다.
 */
export function petSummaryText(pet: Pet): string {
  const { labels } = messages.pet

  return [
    pet.breed,
    petAgeText(pet.age),
    [petWeightText(pet.weightKg), pet.sizeType.name].filter((part) => part !== null).join(' '),
    pet.activityLevel.code === 'MEDIUM'
      ? null
      : `${labels.activityLevel} ${pet.activityLevel.name}`,
  ]
    .filter((part): part is string => part !== null && part !== '')
    .join(', ')
}

/**
 * 성향을 한 문장으로 — `더위와 소음에 민감하고 산책을 좋아해요`.
 *
 * **해당하는 것만 말한다.** "더위에 민감하지 않아요" 까지 적으면 모든 행이 같은 길이가 되어
 * 무엇이 다른지 읽히지 않는다. 하나도 없으면 `null` 이고 줄째 그리지 않는다.
 */
export function petTraitSentence(pet: Pet): string | null {
  const { traits, labels } = messages.pet
  const sensitive = [
    pet.heatSensitive ? traits.heat : null,
    pet.coldSensitive ? traits.cold : null,
    pet.noiseSensitive ? traits.noise : null,
  ].filter((part): part is NonNullable<typeof part> => part !== null)

  const last = sensitive.at(-1)
  if (last === undefined) return pet.walkPreferred ? labels.walkPreferred : null

  const front = sensitive.slice(0, -1).join(', ')
  const joined = front === '' ? last : `${withCompanionParticle(front)} ${last}`

  return pet.walkPreferred
    ? `${joined}${traits.sensitiveAnd} ${labels.walkPreferred}`
    : `${joined}${traits.sensitive}`
}
