import { Surface } from '@/components/surface'
import { messages } from '@/lib/messages'

/**
 * 재생성 확정 전 비교 (#128 · 하루재생성-세부명세 R5).
 *
 * **교체는 되돌릴 수 없다.** 계약에 일자 이력이 없어 undo 를 만들 수 없으므로,
 * **무엇을 잃는지 눈으로 보여 주는 것이 유일한 방어다.**
 *
 * 두 열이 서로 다른 타입에서 온다 — 왼쪽은 저장된 `PlanItemDetail`, 오른쪽은 아직
 * 보내지 않은 `PlanItemRequest` 다. **여기서 한 모양으로 좁혀 받는다** — 컴포넌트가
 * 두 타입을 다 알면 저장 형식이 바뀔 때마다 이 파일이 함께 흔들린다.
 */
export type PlanDayDiffRow = {
  title: string
  /** 주소·유형 같은 부연. 없으면 줄 자체가 빠진다 */
  caption: string | null
}

export function PlanDayDiff({
  current,
  next,
}: {
  current: readonly PlanDayDiffRow[]
  next: readonly PlanDayDiffRow[]
}) {
  return (
    <div className="grid gap-11 md:grid-cols-2 md:gap-10 lg:gap-14">
      <DiffColumn title={messages.plan.regenerateDayCurrent} rows={current} />
      <DiffColumn title={messages.plan.regenerateDayNext} rows={next} />
    </div>
  )
}

/** 비교의 한 열 */
function DiffColumn({ title, rows }: { title: string; rows: readonly PlanDayDiffRow[] }) {
  return (
    <Surface title={title}>
      <div className="px-6 md:px-0">
        {rows.length === 0 ? (
          <p className="text-body-1 text-fg-muted mt-1.5">{messages.plan.regenerateDayEmpty}</p>
        ) : (
          <ol className="divide-border mt-2 divide-y">
            {rows.map((row, index) => (
              <li key={`${index}-${row.title}`} className="flex items-start gap-4 py-4">
                <span aria-hidden className="text-body-1 text-fg w-5 font-semibold tabular-nums">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-body-1 text-fg font-semibold break-words break-keep">
                    {row.title}
                  </p>
                  {row.caption !== null && (
                    <p className="text-body-2 text-fg-muted line-clamp-2 break-keep">
                      {row.caption}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Surface>
  )
}
