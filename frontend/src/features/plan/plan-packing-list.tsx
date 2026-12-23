'use client'

import { type ReactNode, useRef, useState } from 'react'

import { useMutation, useQueryClient } from '@tanstack/react-query'

import { Button } from '@/components/button'
import { Checkbox } from '@/components/checkbox'
import { ErrorState } from '@/components/error-state'
import { Field } from '@/components/field'
import { FormAlert } from '@/components/form-alert'
import { CloseIcon, PlusIcon } from '@/components/icons'
import { Input } from '@/components/input'
import { Modal } from '@/components/modal'
import { Skeleton } from '@/components/skeleton'
import { Surface } from '@/components/surface'
import { SparkIcon } from '@/features/favorite/spark-icon'
import { planKeys } from '@/features/plan/queries'
import { usePackingCheck, usePlanPackingList } from '@/features/plan/use-plan-packing'
import { generatePackingList } from '@/lib/api/ai-plan'
import { addPackingItem, deletePackingItem, savePackingItems } from '@/lib/api/plan'
import { messages } from '@/lib/messages'
import {
  groupByCategory,
  hasAiItems,
  isUserPackingItem,
  packingAddErrorMessage,
  type PackingAddValues,
  packingCategories,
  toPackingAddPayload,
  toPackingSavePayload,
  validatePackingAdd,
} from '@/lib/plan/packing'
import { fillTemplate } from '@/lib/text/template'
import { INSET_CLASS } from '@/lib/ui/inset'
import type { PlanPackingDetailItem, PlanPackingListResponse } from '@/types/plan'

/**
 * 반려견 여행 준비물 (#155 생성 · **#586 저장**).
 *
 * **`useQuery` 다.** 예전에는 `useMutation` 이었고 그 근거가 *"POST 이고 결과가 저장되지
 * 않아 조회로 캐시할 것이 없다"* 였는데, plan-service 가 결과를 보관하게 되면서
 * (`GET /plans/{planId}/packing-items`) 조회가 됐다.
 *
 * **읽기 우선이다.** 상세에 들어오면 저장된 목록부터 읽고, 비어 있고 `generatedAt` 이
 * null 일 때만 AI 생성을 권한다 — *"items 가 있으면 LLM 을 다시 돌리지 않습니다"* 가
 * 서버가 적어 둔 흐름이다. 예전에는 상세를 열 때마다 수십 초짜리 LLM 이 다시 돌았다.
 *
 * 갈래 판정(`shouldOfferGeneration` · `hasAiItems`)은 `lib/plan/packing.ts` 가 갖는다 —
 * 훅을 든 컴포넌트는 provider 없이 렌더할 수 없어, 여기 두면 테스트가 갈래를 못 본다.
 */
export function PlanPackingList({ planId }: { planId: string }) {
  const queryClient = useQueryClient()
  const key = planKeys.packing(planId)

  /** 체크·삭제 실패 문구. 두 동작 모두 응답이 목록이 아니라 되돌림·재조회로 처리한다 */
  const [actionError, setActionError] = useState<string | null>(null)

  const list = usePlanPackingList(planId)

  /** 저장·추가 응답은 **목록 전체**라 다시 조회하지 않는다 (`updatePlan` 과 같은 처리) */
  function apply(next: PlanPackingListResponse) {
    queryClient.setQueryData(key, next)
  }

  /** 생성 재진입 가드 — 아래 `startGenerate` 주석 */
  const generatingRef = useRef(false)

  /*
    **생성과 저장이 한 mutation 이다.** 둘을 갈라 두면 생성은 됐는데 저장만 실패한 상태가
    화면에 남고, 그때 목록은 보이는데 새로고침하면 사라진다 — #586 이 없애려던 바로 그
    증상이다. 실패하면 통째로 실패로 보이고 `다시` 가 생성부터 다시 한다.

    생성은 여전히 **동기 · 수십 초**다. 그것을 비동기 잡으로 바꾸는 것은 #590 이고,
    바뀌면 이 `mutationFn` 안의 첫 줄만 갈아끼우면 된다.
  */
  const generate = useMutation({
    mutationFn: async () => {
      const created = await generatePackingList(planId)
      return savePackingItems(planId, toPackingSavePayload(created.items))
    },
    onSuccess: apply,
    onSettled: () => {
      generatingRef.current = false
    },
  })

  /*
    **따닥을 ref 가 먼저 막는다** (#1338 · `form-guide.md` §6). `isPending` 은 다음 렌더에야
    서서 대기 화면(`Pending`)이 버튼을 걷어 내기 전에 두 번째 클릭이 들어온다 — 수십 초짜리
    LLM 호출이 두 번 돈다. 해제는 성공·실패와 무관하게 `onSettled` 다.
  */
  function startGenerate() {
    if (!claimReentry(generatingRef)) return
    generate.mutate()
  }

  const add = useMutation({
    mutationFn: (values: PackingAddValues) => addPackingItem(planId, toPackingAddPayload(values)),
    onSuccess: apply,
  })

  const remove = useMutation({
    mutationFn: (packingItemId: string) => deletePackingItem(planId, packingItemId),
    /** 응답이 `Void` 라 갱신된 목록이 없다 — 다시 읽는다 */
    onSuccess: () => {
      setActionError(null)
      void queryClient.invalidateQueries({ queryKey: key })
    },
    onError: () => setActionError(messages.plan.packingRemoveError),
  })

  /*
    **체크는 낙관적으로 먼저 그린다.** 응답이 `Void` 라 목록이 오지 않고, 왕복을 기다리면
    체크박스가 한 박자 늦게 켜진다 — 짐을 싸며 연달아 누르는 자리라 그 지연이 그대로
    "안 눌렸다" 로 읽힌다. 실패하면 **되돌리고 되돌렸다고 말한다.**
  */
  const packingCheck = usePackingCheck(planId)

  return (
    <PackingListPanel
      list={list.data ?? null}
      loading={list.isPending}
      failed={list.isError}
      onReload={() => void list.refetch()}
      generating={generate.isPending}
      generateFailed={generate.isError}
      onGenerate={startGenerate}
      onToggleChecked={(packingItemId, checked) => {
        setActionError(null)
        packingCheck.check({ packingItemId, checked })
      }}
      onRemove={(packingItemId) => remove.mutate(packingItemId)}
      onAdd={(values, onSuccess) => add.mutate(values, { onSuccess })}
      adding={add.isPending}
      addError={add.isError ? packingAddErrorMessage(add.error) : null}
      actionError={actionError ?? packingCheck.error}
    />
  )
}

/**
 * 요약 모드에서 직접 보여 주는 항목 수 (#732).
 *
 * **다섯이면 "무엇이 들어 있는 목록인지" 가 읽힌다.** 그보다 많으면 승격된 카드가 개요보다
 * 길어져 그날 이 화면을 연 사람이 브리핑에 닿기 전에 짐 목록을 다 지나야 한다 — 나머지는
 * `전체 보기` 가 편다.
 */
export const PACKING_PREVIEW_MAX_ITEMS = 5

export type PackingListPanelProps = {
  /** 저장된 목록. **`null` 은 "비었다" 가 아니라 "아직 못 읽었다"** 다 */
  list: PlanPackingListResponse | null
  loading: boolean
  failed: boolean
  onReload: () => void
  generating: boolean
  generateFailed: boolean
  onGenerate: () => void
  onToggleChecked: (packingItemId: string, checked: boolean) => void
  onRemove: (packingItemId: string) => void
  onAdd: (values: PackingAddValues, onSuccess: () => void) => void
  adding: boolean
  /** 직접 추가 실패 문구. `PLAN_012` · `PLAN_013` 를 갈라 말한다 */
  addError: string | null
  /** 체크·삭제 실패 문구 */
  actionError: string | null
}

export function PackingListPanel(props: PackingListPanelProps) {
  const { list } = props
  const progress =
    list !== null && list.items.length > 0
      ? fillTemplate(messages.plan.packingProgress, {
          total: String(list.items.length),
          checked: String(list.checkedCount),
        })
      : null

  return (
    <Surface
      title={messages.plan.packingHeading}
      description={
        progress === null ? undefined : (
          <p className="text-body-1 text-fg-muted tabular-nums">{progress}</p>
        )
      }
    >
      <div className={INSET_CLASS.card}>
        <Body {...props} />
      </div>
    </Surface>
  )
}

function Body(props: PackingListPanelProps) {
  const { list, loading, failed, onReload, generating } = props

  if (generating) return <Pending />
  if (loading) return <PanelSkeleton />

  /*
    조회 실패는 화면 전체가 아니라 이 절만 덮는다 — 일정 본문은 그대로 쓸모가 있다.
    **404 가 아니다**: 없는 일정·남의 일정이면 상세 자체가 이미 404 로 갈렸다.
  */
  if (failed || list === null) {
    return (
      <ErrorState
        inset="card"
        headingLevel={3}
        title={messages.plan.packingLoadErrorTitle}
        onRetry={onReload}
      />
    )
  }

  /*
    **빈 목록은 갈래가 하나다.** 서버가 `items` 가 비면 `generatedAt` 도 null 로 주므로
    ("AI 항목이 하나도 없으면 null") 화면이 "아직 안 만들었다" 와 "만들고 다 지웠다" 를
    구분할 방법이 없다 — 구분하는 척하지 않고 둘 다 생성을 권한다.
  */
  if (list.items.length === 0) return <Intro {...props} />

  return <Result {...props} list={list} />
}

/** 조회 대기. 성공 모습(분류 머리 + 항목들)과 같은 골격이라 자리가 흔들리지 않는다 */
function PanelSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-5 w-full" />
      <Skeleton className="h-5 w-4/5" />
      <Skeleton className="h-5 w-3/5" />
    </div>
  )
}

/** 생성 대기. **시간을 먼저 말한다** — 동기 호출이라 기다리는 것 말고 할 일이 없다 */
function Pending() {
  return (
    <div aria-live="polite" className="flex flex-col gap-1">
      <p className="text-body-2 font-semibold">{messages.plan.packingPending}</p>
      <p className="text-caption text-fg-muted font-medium">{messages.plan.packingPendingNote}</p>
    </div>
  )
}

/** 아직 비어 있을 때. AI 로 만들거나 바로 적는다 */
function Intro(props: PackingListPanelProps) {
  const { generateFailed, onGenerate } = props

  return (
    <div className="flex flex-col gap-4">
      <p className="text-body-1 text-fg-muted break-keep">{messages.plan.packingIntro}</p>
      {generateFailed && (
        <ErrorState
          inset="card"
          headingLevel={3}
          title={messages.plan.packingErrorTitle}
          onRetry={onGenerate}
        />
      )}
      <AddSection
        {...props}
        categories={[]}
        beside={
          generateFailed ? null : (
            <Button
              variant="secondary"
              size="md"
              leading={<SparkIcon size={20} />}
              onClick={onGenerate}
            >
              {messages.plan.packingCta}
            </Button>
          )
        }
      />
    </div>
  )
}

/**
 * 저장된 목록. 다섯 개까지는 그대로 보이고, 넘으면 다섯 개만 보인 뒤 펴서 본다.
 * 펴면 분류별로 묶는다 — 열 개가 넘는 목록을 분류 없이 훑기 어렵다.
 */
function Result(props: PackingListPanelProps & { list: PlanPackingListResponse }) {
  const { list, onToggleChecked, onRemove, actionError } = props
  const [expanded, setExpanded] = useState(false)
  const folded = !expanded && list.items.length > PACKING_PREVIEW_MAX_ITEMS
  const row = (item: PlanPackingDetailItem) => (
    <PackingRow
      key={item.packingItemId}
      item={item}
      onToggleChecked={onToggleChecked}
      onRemove={onRemove}
    />
  )

  return (
    <div className="flex flex-col gap-3">
      {expanded ? (
        groupByCategory(list.items).map(([category, group]) => (
          <div key={category}>
            <h3 className="text-body-2 text-fg-muted font-semibold">{category}</h3>
            <ul>{group.map(row)}</ul>
          </div>
        ))
      ) : (
        <ul>{list.items.slice(0, PACKING_PREVIEW_MAX_ITEMS).map(row)}</ul>
      )}
      {folded && (
        <Button
          variant="outline"
          size="md"
          onClick={() => setExpanded(true)}
          className="self-start"
        >
          {fillTemplate(messages.plan.packingExpandAction, { count: String(list.items.length) })}
        </Button>
      )}
      {props.generateFailed && <FormAlert message={messages.plan.packingErrorTitle} />}
      <FormAlert message={actionError} />
      <AddSection
        {...props}
        categories={packingCategories(list.items)}
        beside={
          <Button
            variant="secondary"
            size="md"
            leading={<SparkIcon size={20} />}
            onClick={props.onGenerate}
            disabled={props.adding}
          >
            {hasAiItems(list) ? messages.plan.packingRetryCta : messages.plan.packingCta}
          </Button>
        }
      />
      <p className="text-caption text-fg-muted break-keep">
        {/* AI 가 고른 목록이라는 표시는 결과 옆에 남긴다 (DESIGN.md, #397) */}
        {hasAiItems(list) && `${messages.plan.packingResultBasis}. `}
        {messages.plan.packingRegenerateNote}
      </p>
    </div>
  )
}

/** `쿨매트, 낮 기온이 27℃까지 올라요` — 이유는 이름 뒤에 이어 읽는다. 직접 적은 것은 그렇다고 말한다 */
function PackingRow({
  item,
  onToggleChecked,
  onRemove,
}: {
  item: PlanPackingDetailItem
  onToggleChecked: (packingItemId: string, checked: boolean) => void
  onRemove: (packingItemId: string) => void
}) {
  const reason = isUserPackingItem(item) ? messages.plan.packingUserNoReason : (item.reason ?? null)

  return (
    <li className="flex items-center gap-2">
      <Checkbox
        id={`packing-${item.packingItemId}`}
        label={reason === null ? item.name : `${item.name}, ${reason}`}
        checked={item.checked}
        onCheckedChange={(checked) => onToggleChecked(item.packingItemId, checked)}
        className="min-w-0 flex-1"
      />
      <Button
        variant="ghost"
        size="md"
        iconOnly
        aria-label={fillTemplate(messages.plan.packingRemoveLabel, { name: item.name })}
        leading={<CloseIcon size={16} className="text-fg-muted" />}
        onClick={() => onRemove(item.packingItemId)}
        className="-mr-3 shrink-0"
      />
    </li>
  )
}

/**
 * 직접 추가. **접어 둔다** — 목록을 읽는 것이 이 절의 주된 일이고, 빈 입력 두 칸이 늘
   펼쳐져 있으면 목록보다 폼이 먼저 읽힌다.
 */
function AddSection({
  onAdd,
  adding,
  addError,
  categories,
  beside,
}: PackingListPanelProps & {
  categories: string[]
  /** 접혀 있을 때 `직접 추가` 앞에 함께 서는 단추 */
  beside: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState<PackingAddValues>({ category: '', name: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})

  const [submitted, setSubmitted] = useState(false)

  function start() {
    setValues({ category: '', name: '' })
    setErrors({})
    setSubmitted(false)
    setOpen(true)
  }

  function submit() {
    if (adding) return
    const validation = validatePackingAdd(values)
    setErrors(validation)
    if (Object.keys(validation).length > 0) return

    setSubmitted(true)
    // 실패하면 열어 둔 채 적은 값을 남긴다
    onAdd(values, () => setOpen(false))
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {beside}
      <Button
        variant="secondary"
        size="md"
        leading={<PlusIcon size={20} aria-hidden />}
        onClick={start}
      >
        {messages.plan.packingAddAction}
      </Button>

      <Modal
        open={open}
        onClose={() => {
          if (!adding) setOpen(false)
        }}
        title={messages.plan.packingAddTitle}
        description={messages.plan.packingAddHint}
        size="md"
        footer={
          <>
            <Button variant="secondary" size="lg" onClick={() => setOpen(false)} disabled={adding}>
              {messages.plan.packingAddCancel}
            </Button>
            <Button type="submit" form="packing-add-form" size="lg" loading={adding}>
              {messages.plan.packingAddSubmit}
            </Button>
          </>
        }
      >
        <form
          id="packing-add-form"
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <Field
            id="packing-add-name"
            label={messages.plan.packingAddNameLabel}
            required
            {...(errors.name === undefined ? {} : { error: errors.name })}
          >
            <Input
              id="packing-add-name"
              value={values.name}
              onValueChange={(name) => setValues((prev) => ({ ...prev, name }))}
              placeholder={messages.plan.packingAddNamePlaceholder}
              invalid={errors.name !== undefined}
              maxLength={100}
            />
          </Field>

          <Field
            id="packing-add-category"
            label={messages.plan.packingAddCategoryLabel}
            required
            // 같은 이름을 쓰면 같은 묶음으로 붙는다. 쓸 수 있는 값을 알려 준다
            {...(categories.length === 0
              ? {}
              : {
                  hint: fillTemplate(messages.plan.packingAddCategoryHint, {
                    categories: categories.join(', '),
                  }),
                })}
            {...(errors.category === undefined ? {} : { error: errors.category })}
          >
            <Input
              id="packing-add-category"
              value={values.category}
              onValueChange={(category) => setValues((prev) => ({ ...prev, category }))}
              placeholder={messages.plan.packingAddCategoryPlaceholder}
              invalid={errors.category !== undefined}
              maxLength={30}
            />
          </Field>

          {/* 중복 이름(`PLAN_012`)과 50개 초과(`PLAN_013`)는 할 일이 달라 갈라 말한다 */}
          <FormAlert message={submitted ? addError : null} />
        </form>
      </Modal>
    </div>
  )
}

/**
 * 진행 중이 아니면 자리를 잡고 `true`, 이미 잡혀 있으면 `false` (#1338). 해제는 호출부가
 * 요청이 끝났을 때 `current = false` 로 한다.
 */
export function claimReentry(flag: { current: boolean }): boolean {
  if (flag.current) return false
  flag.current = true
  return true
}
