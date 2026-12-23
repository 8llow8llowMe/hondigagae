import { messages } from '@/lib/messages'
import { INSET_CLASS } from '@/lib/ui/inset'

/**
 * 예보가 아직 없는 날의 까닭을 한 번만 말한다. 날마다 같은 문장을 되풀이하지 않고 그 날
 * 제목 옆에는 `예보 전` 만 남긴다. 서버 문장을 그대로 쓴다.
 */
export function PlanForecastNotice({ sentences }: { sentences: readonly string[] }) {
  return (
    <section aria-label={messages.plan.forecastNoticeTitle} className={INSET_CLASS.card}>
      <div className="bg-band flex flex-col gap-1 rounded-md px-4 py-4">
        <p className="text-body-2 text-fg font-semibold">{messages.plan.forecastNoticeTitle}</p>
        {sentences.map((sentence) => (
          <p key={sentence} className="text-body-2 text-fg-muted break-keep">
            {sentence}
          </p>
        ))}
      </div>
    </section>
  )
}
