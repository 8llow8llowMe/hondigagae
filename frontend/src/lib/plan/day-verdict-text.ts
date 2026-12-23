import { formatStandaloneCelsius } from '@/lib/format/celsius'
import { displayTemperature } from '@/lib/insight/temperature'
import { suitabilityTone } from '@/lib/insight/tone'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'
import { MID_TERM_FORECAST_CODE, type PlanDayWeatherItem } from '@/types/plan'

export type DayVerdictText = {
  /** 제목 아래 바로 읽는 문장. 등급을 끌어내린 이유가 먼저 온다 */
  sentences: string[]
  /** 문장에 넣지 않은 나머지 근거. 펼쳐서 본다 */
  more: { description: string; informational: boolean }[]
}

/**
 * 하루 판정을 문장으로 푼다.
 *
 * 등급이 좋지 않은 날은 깎인 이유를, 좋은 날은 기온을 먼저 말한다. 어느 장소와 어느 아이를
 * 기준으로 봤는지도 문장에 넣어, 숫자와 배지만 보고 오해하지 않게 한다. 서버가 보낸 근거는
 * 하나도 버리지 않고 `more` 로 넘긴다.
 */
export function dayVerdictText(
  verdict: PlanDayWeatherItem,
  options: { petConditionApplied: boolean; basisPetName: string | null },
): DayVerdictText {
  const good =
    verdict.suitabilityLevel !== null && suitabilityTone(verdict.suitabilityLevel.code) === 'high'
  const lead = good ? [] : verdict.reasons.filter((reason) => reason.scoreDelta < 0)
  const sentences = [
    ...lead.map((reason) => reason.description),
    temperatureSentence(verdict.weather),
    verdict.representativePlaceTitle === null
      ? null
      : fillTemplate(messages.plan.verdictBasisPlace, { title: verdict.representativePlaceTitle }),
    options.basisPetName === null
      ? null
      : fillTemplate(messages.plan.verdictBasisPet, { name: options.basisPetName }),
    options.petConditionApplied ? null : messages.plan.verdictPetConditionMissing,
  ].filter((sentence): sentence is string => sentence !== null)

  return {
    sentences,
    more: verdict.reasons
      .filter((reason) => !lead.includes(reason))
      .map((reason) => ({
        description: reason.description,
        informational: reason.scoreDelta === 0,
      })),
  }
}

/** 체감이 없으면 최고기온으로 말하고, 중기예보에서 온 값이면 그 사실을 앞에 붙인다 */
function temperatureSentence(weather: PlanDayWeatherItem['weather']): string | null {
  const temperature = displayTemperature(weather)
  if (temperature === null) return null
  const value = formatStandaloneCelsius(temperature.value)
  if (value === null) return null

  const sentence = fillTemplate(
    temperature.kind === 'feelsLike'
      ? messages.plan.verdictFeelsLikeSentence
      : messages.plan.verdictMaxSentence,
    { value },
  )
  if (weather?.forecastSourceCode !== MID_TERM_FORECAST_CODE || weather.forecastSourceName === null)
    return sentence
  return fillTemplate(messages.plan.verdictForecastSource, {
    source: weather.forecastSourceName,
    sentence,
  })
}
