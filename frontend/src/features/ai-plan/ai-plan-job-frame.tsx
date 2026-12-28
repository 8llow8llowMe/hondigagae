import type { ReactNode } from 'react'

import { Dog, type DogPose } from '@/components/dog'
import { messages } from '@/lib/messages'
import { fillTemplate } from '@/lib/text/template'

/**
 * 작업 화면의 한 장면 — 강아지, 제목, 설명, 행동이 화면 가운데에 선다.
 *
 * 만드는 중 · 실패 · 그만둠이 같은 틀이다. 기다리는 동안 볼 것이 이것뿐이라 본문 열을 따로
 * 두지 않는다. 제목이 이 화면의 h1 이다.
 */
export function AiPlanStage({
  pose,
  title,
  lead,
  live = false,
  children,
}: {
  pose: DogPose
  title: string
  lead?: ReactNode
  /** 제목과 설명이 바뀌면 화면 낭독기에 알린다 (진행 화면) */
  live?: boolean
  children?: ReactNode
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 pt-12 pb-16 text-center md:px-0">
      <Dog pose={pose} className="mb-5 h-32" />
      <div
        {...(live ? { role: 'status', 'aria-live': 'polite' as const } : {})}
        className="flex flex-col items-center"
      >
        <h1 className="text-display text-fg font-bold tracking-tight break-keep">{title}</h1>
        {lead !== undefined && (
          <div className="text-body-1 text-fg-muted mt-1.5 max-w-90 break-keep">{lead}</div>
        )}
      </div>
      {children}
    </div>
  )
}

/** 만들 때 쓴 조건. 고칠 수 없는 값이라 옅은 면에 한 줄로 놓는다 */
export function AiPlanJobCondition({
  label,
  summary,
  note = null,
}: {
  /** 화면에는 안 보이고 낭독기가 읽는다. 면 하나로 충분히 갈린다 */
  label: string
  summary: string | null
  note?: string | null
}) {
  if (summary === null) return null

  return (
    <div className="bg-band text-body-2 text-fg mt-4 w-full max-w-90 rounded-md px-4 py-4 break-keep">
      <span className="sr-only">{label} </span>
      <p>{summary}</p>
      {note !== null && (
        <p className="text-fg-muted line-clamp-3 break-words">
          {fillTemplate(messages.aiPlan.jobConditionNote, { note })}
        </p>
      )}
    </div>
  )
}

/** 세로로 쌓는 행동. 버튼 폭을 맞춰 한 줄로 읽힌다 */
export function AiPlanStageActions({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex flex-col items-stretch gap-3">{children}</div>
}
