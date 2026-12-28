import { messages } from '@/lib/messages'
import { cn } from '@/lib/utils/cn'

/**
 * `cpyrhtDivCd`(Type1 / Type3) 를 화면 문구로 옮긴다.
 *
 * **enum metadata 가 아니라 표시명이 없는 raw string 이라 FE 매핑 외에 방법이 없다.**
 * "FE에 코드→한국어 매핑 테이블을 만들지 않는다"(docs/api-integration-guide.md §6)는
 * 서버가 `name` 을 함께 주는 metadata 객체에 대한 규칙이다. 대신 **모르는 코드 폴백**을 둔다.
 *
 * 이 값은 배치의 TourApiPlaceCatalogAdapter 에서만 채워진다 → 값이 있으면 원천이 TourAPI 다.
 */
const LABEL: Record<string, string> = {
  Type1: messages.place.detailCopyrightType1,
  Type3: messages.place.detailCopyrightType3,
}

export function copyrightLabel(code: string | null): string | null {
  if (code === null || code.trim().length === 0) return null

  return LABEL[code] ?? messages.place.detailCopyrightUnknown
}

/** 공공누리 제3유형(출처 표시 · 변경 금지)과 제4유형(출처 표시 · 상업적 이용 금지 · 변경 금지) */
const NO_DERIVATIVES = new Set(['Type3', 'Type4'])

/**
 * 변경 금지 사진인가 (#1544). 칸에 맞춰 자르는 것도 변경이라 이런 사진은 전체를 보여 준다.
 *
 * **그 사진의 값을 넘긴다.** `images[]` 는 장마다 값이 다르고, 대표 사진(`firstImage`)만 장소의
 * 값을 쓴다. `null` 은 이용 조건을 모르는 것이라 금지로 단정하지 않는다. 서버가 화면보다 늦게
 * 배포되는 동안 목록 응답에는 이 칸이 아예 없어(`undefined`) 같은 뜻으로 읽는다 (#1546).
 */
export function forbidsDerivatives(cpyrhtDivCd: string | null | undefined): boolean {
  return cpyrhtDivCd != null && NO_DERIVATIVES.has(cpyrhtDivCd.trim())
}

/**
 * 고정 높이 칸에서 사진을 맞추는 클래스. 변경 금지 사진은 비율을 지켜 전체를 넣고, 남는 자리는
 * 칸의 바탕색이 채운다.
 *
 * `p-1` 은 둥근 모서리가 사진 귀퉁이를 깎지 않을 만큼이다(반지름 12 에서 3.6px). 사진 위에 버튼이나
 * 글자가 뜨는 칸은 `clearance` 로 그 자리만큼 더 비운다.
 */
export function photoFitClass(cpyrhtDivCd: string | null | undefined, clearance = ''): string {
  return forbidsDerivatives(cpyrhtDivCd) ? cn('object-contain p-1', clearance) : 'object-cover'
}
