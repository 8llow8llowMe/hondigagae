import { messages } from '@/lib/messages'

/**
 * 실내 여부를 메타 줄 낱말로 옮긴다 — 이슈 #112.
 *
 * **`null` 은 "야외" 가 아니라 "모름" 이다.** 원천에 정보가 없는 장소가 실제로 흔하고
 * (`indoor` 필터 어느 쪽에도 잡히지 않는다), `false` 로 뭉개면 화면이 "야외" 라고 단정한다.
 * 그래서 메타 줄에서는 **빼고**, 그것을 설명할 자리가 있는 화면만 별도 배지로 드러낸다
 * (장소 목록 행·장소 상세 — 둘 다 실내 필터를 가진 화면이다).
 *
 * **문구를 화면마다 만들지 않는다.** 목록 행이 쓰던 것을 그대로 꺼냈다 — 같은 값을
 * 목록·상세·일정 항목·AI 초안 네 곳이 말하게 되면서 갈릴 자리가 생겼다.
 */
export function indoorLabel(indoor: boolean | null): string | null {
  if (indoor === null) return null
  return indoor ? messages.place.rowIndoor : messages.place.rowOutdoor
}

/**
 * 제한사항 원문이 **반려견은 야외만** 이라고 적은 곳인가 — 이슈 #1513.
 *
 * `indoor` 는 시설 형태가 아니라 반려견이 머물 수 있는 구역이라, 실내 박물관인 제주항일기념관도
 * `false` 로 온다. 그대로 `야외` 라고 쓰면 분류가 틀린 것으로 읽힌다. 해변 · 오름도 같은 `false`
 * 라서 **원문에 적힌 곳만** 가른다. 시설이 실내라고 짐작해 말하지는 않는다.
 *
 * 낱말은 백엔드 `PetFieldParser` 가 부분 동반을 가를 때 보는 것과 같다.
 */
export function isOutdoorOnlyForPet(petRestriction: string | null | undefined): boolean {
  return petRestriction?.includes('야외만') ?? false
}
