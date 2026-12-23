import { MetricBadge } from '@/components/metric'
import { PlacePageNote } from '@/features/place/place-page-frame'
import { Disclosure } from '@/features/place/place-section-parts'
import { messages } from '@/lib/messages'
import { isOutdoorOnlyForPet } from '@/lib/place/indoor'
import { petSizeVerdict } from '@/lib/place/pet-size'
import { toPlainText } from '@/lib/place/text'
import { withParenthesizedParticle, withTopicParticle } from '@/lib/text/korean'
import { fillTemplate } from '@/lib/text/template'
import type { EnumMetadata } from '@/types/api'
import type { PlacePetInfo } from '@/types/place'

/**
 * 반려견 동반 정보 — 아트보드 `장소 상세` 01·03 의 **체크 목록**과 04-① 의 정보 없음 상태.
 *
 * `dl` 나열이 아니라 체크 목록인 이유: 여기 담기는 것은 라벨-값 표가 아니라 **동반 조건
 * 문장**이다. 원문 라벨은 남기되(값만 두면 "유모차" 가 왜 적혀 있는지 알 수 없다) 각 줄이
 * 하나의 조건으로 읽히게 한다.
 *
 * 두 가지를 반드시 붙인다:
 *  1. **반려견을 대입한 줄** — "체중 제한" 을 옮기는 것과 "몽실이는 소형견이라 해당하지
 *     않아요" 까지 쓰는 것은 규정 전달과 판단 지원의 차이다 (아트보드 주석). **절의 맨 위,
 *     조건 목록 앞에 결론 문장으로 선다** (#1066)
 *  2. **현장 확인 문구** — 동반 조건은 관광 API 값이라 최신이 아닐 수 있다. 이 줄이 없으면
 *     우리가 보증한 것으로 읽힌다
 */
export function PlacePetInfoSection({
  petInfo,
  allowance,
  sourceText,
  restriction = null,
  petName,
  petSizeCode,
  petSizeName,
}: {
  /** **null 이어도 섹션을 숨기지 않는다** (아트보드 04-①) */
  petInfo: PlacePetInfo | null
  /**
   * 장소의 `petAllowanceType`. **`petInfo` 가 없을 때 무슨 말을 할지 이것이 정한다** —
   * 서버가 동반 여부를 등록해 둔 것과 아무것도 모르는 것은 다른 상태다.
   */
  allowance: EnumMetadata | null
  /** intro.chkPet — DTO 주석이 "판단은 petInfo 우선" 이라 참고 값으로만 둔다 */
  sourceText: string | null
  /** 제한사항 원문. **'야외만' 인 곳에서만 보여 준다** — 위치 줄의 `반려견은 야외만` 의 근거다 (#1513) */
  restriction?: string | null
  /** 선택된 반려견. null 이면 대입할 기준이 없어 그 줄을 렌더하지 않는다 */
  petName: string | null
  /** 판정용 code (`SMALL`/`MEDIUM`/`LARGE`) */
  petSizeCode: string | null
  /** 문장에 넣을 서버 `name`. FE 가 크기 한국어를 만들지 않는다 */
  petSizeName: string | null
}) {
  const outdoorOnly = isOutdoorOnlyForPet(restriction) ? restriction : null
  if (petInfo === null) return <EmptyPetInfo allowance={allowance} restriction={outdoorOnly} />

  const lines = petInfoLines(petInfo, sourceText, outdoorOnly)
  const verdict = sizeVerdictLine(petInfo, petName, petSizeCode, petSizeName)

  return (
    <div className="flex flex-col">
      {verdict !== null && (
        <p className="text-body-1 text-fg pb-1 font-semibold break-keep">{verdict}</p>
      )}
      {lines.length > 0 && <PetInfoLines lines={lines} />}
      <div className="pt-4">
        <PlacePageNote>{messages.place.detailPetInfoDisclaimer}</PlacePageNote>
      </div>
    </div>
  )
}

/** 먼저 보이는 줄 수. 구역 · 크기 · 목줄이 갈지 말지를 가르는 셋이고 나머지는 접는다 */
export const PET_INFO_VISIBLE_LINES = 3

/** 하나만 남기고 접지 않는다. 누르는 수고가 한 줄보다 크다 */
function PetInfoLines({ lines }: { lines: { label: string; value: string }[] }) {
  const collapses = lines.length > PET_INFO_VISIBLE_LINES + 1
  const shown = collapses ? lines.slice(0, PET_INFO_VISIBLE_LINES) : lines
  const rest = collapses ? lines.slice(PET_INFO_VISIBLE_LINES) : []

  return (
    <>
      <PetInfoList lines={shown} />
      {rest.length > 0 && (
        <Disclosure
          label={messages.place.detailPetInfoMore.replace('{count}', String(rest.length))}
          openLabel={messages.place.detailPetInfoLess}
        >
          <PetInfoList lines={rest} />
        </Disclosure>
      )}
    </>
  )
}

function PetInfoList({ lines }: { lines: { label: string; value: string }[] }) {
  return (
    <ul className="divide-border divide-y">
      {lines.map((line) => (
        <li key={line.label} className="py-4">
          <p className="text-title-2 text-fg font-bold break-keep">{line.label}</p>
          <p className="text-body-2 text-fg-muted break-keep whitespace-pre-line">{line.value}</p>
        </li>
      ))}
    </ul>
  )
}

/**
 * `petInfo` 가 없는 상태. **두 갈래다.**
 *
 * 아트보드 04-① — 비어도 섹션을 숨기지 않는다. 다음 행동(전화)은 **같은 카드 위쪽 방문
 * 핵심 줄**이 준다 (#1226) — 예전에는 여기에 `{tel} 전화` 링크가 따로 서서 같은 번호가 한
 * 카드 안에 두 번 섰다.
 *
 * 서버가 동반 여부를 등록해 둔 곳(`ALLOWED`/`NOT_ALLOWED`/`PARTIALLY_ALLOWED`)에서
 * "동반 가능 여부가 등록되지 않았어요" 라고 말하면 판정 요약 `동반` 줄과 **한 화면이 두 말을
 * 한다.** 명세는 모름을 확신처럼 말하지 말라고 했는데, 확신을 모름처럼 말하는 것도
 * 같은 크기의 거짓이다. 그래서 그 갈래에서는 **서버 문장을 그대로** 쓰고 없는 것이
 * 세부 조건임을 밝힌다 (FE 가 code 별 한국어를 만들지 않는다).
 *
 * 제한사항 원문이 있으면 "세부 조건은 등록되지 않았어요" 가 거짓이 된다. 그때는 원문과 현장 확인
 * 문구를 둔다 (#1513).
 */
function EmptyPetInfo({
  allowance,
  restriction,
}: {
  allowance: EnumMetadata | null
  restriction: string | null
}) {
  const registered = allowance !== null && allowance.code !== 'UNKNOWN'
  const stated = toPlainText(restriction)

  if (stated !== null) {
    return (
      <div className="flex flex-col">
        <PetInfoList lines={[{ label: messages.place.detailPetRestriction, value: stated }]} />
        <div className="pt-4">
          <PlacePageNote>{messages.place.detailPetInfoDisclaimer}</PlacePageNote>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-start gap-2">
      {/* 점선 배지로 "모름" 을 드러낸다 — tint 를 주지 않는다 (DESIGN.md §2-3 UNKNOWN) */}
      {!registered && (
        <MetricBadge tone="unknown">{messages.place.detailPetInfoEmptyBadge}</MetricBadge>
      )}

      {registered && allowance.description !== null && allowance.description !== undefined && (
        <p className="text-body-1 text-fg font-normal break-keep">{allowance.description}</p>
      )}

      <p className="text-body-1 text-fg-muted font-normal break-keep">
        {registered
          ? messages.place.detailPetInfoDetailsMissingText
          : messages.place.detailPetInfoEmptyText}
      </p>
    </div>
  )
}

/**
 * 원문 9종을 화면 줄로 만든다. **값이 없는 줄은 만들지 않는다.**
 *
 * 순서는 "들어갈 수 있는가 → 무엇이 필요한가 → 무엇이 있는가" 다. 원문 필드 순서가 아니라
 * 방문자가 판단하는 순서다.
 */
export function petInfoLines(
  petInfo: PlacePetInfo,
  sourceText: string | null,
  restriction: string | null = null,
): { label: string; value: string }[] {
  const candidates: { label: string; value: string | null }[] = [
    /*
      가공값 2종을 맨 앞에 둔다 — "들어갈 수 있는가" 가 첫 질문이다.

      **`name` 이 아니라 `description` 을 쓴다.** `name`("일부 구역 동반 가능")은 등급어이고,
      여기서 필요한 것은 조건 문장이다. `description` 이 없으면 `name` 으로 떨어진다 —
      모르는 code 에서도 줄이 비지 않는다.
    */
    {
      label: messages.place.detailPetScope,
      value: petInfo.allowanceScope.description ?? petInfo.allowanceScope.name,
    },
    {
      label: messages.place.detailPetSize,
      value: petInfo.allowedPetSize.description ?? petInfo.allowedPetSize.name,
    },
    /*
      목줄은 **필요할 때만** 줄이 선다 (#1226). 예전에는 데스크톱 제목 아래 `목줄 필요` 칩이
      말했는데, 칩 줄을 걷으면서 이 가공값을 말하는 곳이 사라졌다. `false` 는 "필요 없다" 를
      보장하는 값으로 쓰지 않는다 — 칩도 `true` 일 때만 섰다.
    */
    {
      label: messages.place.detailPetLeash,
      value: petInfo.leashRequired ? messages.place.detailPetLeashRequired : null,
    },
    { label: messages.place.detailPetRestriction, value: restriction },
    { label: messages.place.detailPetType, value: petInfo.acmpyTypeCd },
    { label: messages.place.detailPetAnimal, value: petInfo.acmpyPsblCpam },
    { label: messages.place.detailPetNeed, value: petInfo.acmpyNeedMtr },
    { label: messages.place.detailPetRisk, value: petInfo.relaAcdntRiskMtr },
    { label: messages.place.detailPetFacility, value: petInfo.relaPosesFclty },
    { label: messages.place.detailPetFurnished, value: petInfo.relaFrnshPrdlst },
    { label: messages.place.detailPetRental, value: petInfo.relaRntlPrdlst },
    { label: messages.place.detailPetPurchase, value: petInfo.relaPurcPrdlst },
    { label: messages.place.detailPetEtc, value: petInfo.etcAcmpyInfo },
    { label: messages.place.detailPetSourceText, value: sourceText },
  ]

  return candidates.flatMap((candidate) => {
    const text = toPlainText(candidate.value)
    return text === null ? [] : [{ label: candidate.label, value: text }]
  })
}

/**
 * 장소가 받아 주는 크기에 **선택된 반려견을 대입한** 한 줄.
 *
 * **`UNKNOWN` 을 "불가" 로 말하지 않는다** — 정보 없음을 단정하면 실제로는 갈 수 있는
 * 장소를 못 가는 곳으로 만든다 (backend `AllowedPetSize#allows` 와 같은 판단).
 */
export function sizeVerdictLine(
  petInfo: PlacePetInfo,
  petName: string | null,
  petSizeCode: string | null,
  petSizeName: string | null,
): string | null {
  // 기준이 되는 반려견이 없으면 대입할 것이 없다. 규정만 위 목록이 말한다
  if (petName === null) return null

  const verdict = petSizeVerdict(petInfo.allowedPetSize.code, petSizeCode)

  // 크기 이름은 **서버 metadata 의 name** 이다. FE 가 code 를 한국어로 번역하지 않는다
  if (verdict === 'unknown' || petSizeName === null) {
    return fillTemplate(messages.place.detailPetSizeUnknown, { name: petName })
  }

  const template =
    verdict === 'allowed'
      ? messages.place.detailPetSizeAllowed
      : messages.place.detailPetSizeBlocked

  // 조사는 **괄호 안 크기 이름**의 받침을 본다 (`withParenthesizedParticle` 주석).
  // 판정 대상을 화제로 올리는 문장이라 주격(이/가)이 아니라 주제격(은/는)이다
  return fillTemplate(template, {
    nameWithSize: withParenthesizedParticle(petName, petSizeName, withTopicParticle),
  })
}
