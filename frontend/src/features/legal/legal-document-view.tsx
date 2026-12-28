import { Surface, SurfaceStack } from '@/components/surface'
import { LegalBackLink } from '@/features/legal/legal-back-link'
import type { Block, LegalDocument } from '@/lib/legal/types'
import { messages } from '@/lib/messages'
import { INSET_BLEED_END_CLASS, INSET_CLASS } from '@/lib/ui/inset'
import { cn } from '@/lib/utils/cn'

/**
 * 약관·개인정보 처리방침 렌더러 — 이슈 #610.
 *
 * **서버 컴포넌트다.** 상태도 세션 분기도 없다 — 두 문서가 같은 트리 모양을 쓰므로
 * 화면을 둘로 만들지 않는다. 뒤로 가기만 기록을 읽어야 해서 클라이언트다.
 *
 * **`dangerouslySetInnerHTML` 을 쓰지 않는다.** 본문이 마크다운이 아니라 구조체라
 * HTML 문자열을 만들 일이 없다 (설계 명세 S5).
 *
 * **prop 이름이 `document` 가 아니라 `doc` 이다** — 전역 `document` 를 가리는 이름은
 * 브라우저 API 를 쓰는 코드가 이 파일에 들어올 때 조용히 틀린다.
 *
 * ### 자리
 *
 * DOM 은 `머리 → 목차 → 본문` 한 줄이고 1024 이상에서만 목차가 왼쪽 320 칸으로 간다. 트리를
 * 폭마다 둘로 나누면 같은 목차가 두 번 렌더돼 스크린리더가 중복해 읽는다. 좁은 화면에서도
 * 목차를 숨기지 않는다 — 가입 전 방문자가 뒤쪽 조문으로 가는 유일한 지름길이다.
 *
 * **본문은 680 에서 멈춘다.** 이 제품에서 가장 긴 산문이라 줄이 길면 다음 줄 머리를 놓친다.
 * 조문은 여백과 제목으로 가른다 — 선도 카드도 두르지 않는다.
 */

/**
 * 머리가 `aria-labelledby` 로 가리키는 `h1` 의 id.
 *
 * **문서마다 다르게 만들지 않는다** — 한 페이지에 문서는 하나이고, `doc.id` 를 섞으면
 * 같은 화면의 같은 자리를 부르는 이름이 라우트마다 갈린다.
 */
const HEADING_ID = 'legal-document-title'

/** `2026-09-15` → `2026년 9월 15일`. 시간대를 거치지 않게 글자만 나눈다 */
function koreanDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  return `${year}년 ${month}월 ${day}일`
}

/**
 * 표는 좁은 화면에서 자기 스크롤러를 갖는다 — 그러지 않으면 페이지가 통째로 넘친다.
 *
 * 모바일에서는 넘침이 화면 오른쪽 끝까지 간다(`INSET_BLEED_END_CLASS.card`) — 여백 안에서
 * 멈추면 더 있다는 신호가 보이지 않는다. 왼쪽으로는 흘리지 않는다 — 첫 열(항목명)이 글줄
 * 세로선에 서 있어야 한다.
 */
function BlockView({ block }: { block: Block }) {
  if (block.kind === 'text') {
    return <p className="text-body-1 text-fg">{block.text}</p>
  }

  if (block.kind === 'list') {
    return (
      <ul className="text-body-1 text-fg flex list-decimal flex-col gap-1 pl-5">
        {block.items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    )
  }

  return (
    <div className={cn('overflow-x-auto', INSET_BLEED_END_CLASS.card)}>
      <table className="text-body-2 w-full border-collapse text-left">
        <thead>
          <tr className="border-border border-b">
            {block.headers.map((header) => (
              <th key={header} scope="col" className="text-fg py-2 pr-4 font-semibold">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-border border-b last:border-b-0">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="text-fg py-2 pr-4 align-top">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function LegalDocumentView({ doc }: { doc: LegalDocument }) {
  const { articleLabel, tocLabel, effectiveDateLabel, historyLabel } = messages.legal

  return (
    <SurfaceStack className="content-container">
      <div>
        <Surface titleId={HEADING_ID}>
          <header data-page-footer="" className={INSET_CLASS.card}>
            <div className="flex h-12 items-center">
              <LegalBackLink />
            </div>
            <h1
              id={HEADING_ID}
              className="text-display text-fg font-bold tracking-tight break-keep"
            >
              {doc.title}
            </h1>
            <p className="text-body-1 text-fg-muted mt-2">
              {effectiveDateLabel}{' '}
              <time dateTime={doc.effectiveDate}>{koreanDate(doc.effectiveDate)}</time>
            </p>
          </header>
        </Surface>

        <div className="mt-8 flex flex-col gap-10 lg:mt-10 lg:flex-row lg:gap-16">
          {/*
            **굴러도 남는다** — 긴 문서를 내려가는 동안 다음 조문으로 바로 갈 수 있게 1024 이상에서
            헤더 아래에 붙는다. 안쪽 스크롤을 만들지 않는다(막대가 둘이 된다). 줄 높이를 34 로 두면
            약관 15조가 창 높이 700 안에 들어온다 — 조문을 한참 더하면 다시 본다.
          */}
          <nav
            aria-label={tocLabel}
            className="lg:sticky lg:top-20 lg:w-80 lg:shrink-0 lg:self-start"
          >
            <h2 className={cn('text-body-1 text-fg pb-2 font-bold', INSET_CLASS.card)}>
              {tocLabel}
            </h2>
            <ol>
              {doc.articles.map((article) => (
                <li key={article.no}>
                  {/* 손가락이 재는 화면에서는 44, 웹에서는 34 — WCAG 2.5.8 의 24 를 넘는다 */}
                  <a
                    href={`#article-${article.no}`}
                    className={cn(
                      'text-body-2 text-fg focus-visible:ring-brand-500 flex min-h-11 items-center rounded-md py-1.5 break-keep hover:underline focus-visible:ring-2 focus-visible:outline-none lg:min-h-0',
                      INSET_CLASS.card,
                    )}
                  >
                    {articleLabel(article.no)} {article.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className={cn('flex min-w-0 flex-1 flex-col gap-8 lg:max-w-170', INSET_CLASS.card)}>
            {doc.articles.map((article) => (
              <section key={article.no} className="flex flex-col gap-2">
                {/* `scroll-mt-*` 이 없으면 목차에서 뛰었을 때 제목이 고정 헤더 뒤로 들어간다 */}
                <h2
                  id={`article-${article.no}`}
                  className="text-title-2 text-fg scroll-mt-20 font-bold break-keep"
                >
                  {articleLabel(article.no)}({article.title})
                </h2>
                {article.blocks.map((block, index) => (
                  <BlockView key={index} block={block} />
                ))}
              </section>
            ))}

            {/*
              조작할 수 없는 정보라 목록 항목이 아니라 정의 목록이다. 본문이 아니라 그 문서에
              대한 메타라 선 하나로 갈라 둔다.
            */}
            <section className="border-border flex flex-col gap-2 border-t pt-8">
              <h2 className="text-body-1 text-fg font-bold">{historyLabel}</h2>
              <dl className="flex flex-col gap-1">
                {doc.history.map((revision) => (
                  <div key={revision.version} className="text-body-2 text-fg-muted flex gap-3">
                    <dt className="shrink-0 font-semibold">
                      {revision.version} · {revision.effectiveDate}
                    </dt>
                    <dd>{revision.summary}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        </div>
      </div>
    </SurfaceStack>
  )
}
