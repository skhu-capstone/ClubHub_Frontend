import { Link } from "react-router-dom";
import PageContainer from "../../components/common/PageContainer";

const documents = [{ key: "terms", title: "이용약관", to: "/terms" }, { key: "privacy", title: "개인정보처리방침", to: "/privacy" }];

function LegalTable({ table }) {
  return <div className="overflow-x-auto rounded-control border border-theme-border">
    <table className="w-full border-collapse text-left text-sm leading-6">
      <caption className="sr-only">{table.caption}</caption>
      <thead className="bg-theme-subtle text-theme-text"><tr>{table.headers.map((header) => <th key={header} scope="col" className="min-w-24 px-3 py-3 font-semibold">{header}</th>)}</tr></thead>
      <tbody>{table.rows.map((row) => <tr key={row[0]} className="border-t border-theme-border">{row.map((cell, index) => index === 0 ? <th key={index} scope="row" className="px-3 py-3 font-medium text-theme-text">{cell}</th> : <td key={index} className="px-3 py-3">{cell}</td>)}</tr>)}</tbody>
    </table>
  </div>;
}

function Contents({ sections, title }) {
  return <nav aria-label={`${title} 목차`}>
    <ol className="flex flex-col gap-1">
      {sections.map((section, index) => <li key={section.id}>
        <a href={`#${section.id}`} className="flex min-h-11 items-start gap-3 rounded-control px-3 py-3 text-sm leading-5 text-theme-secondary hover:bg-theme-hover hover:text-theme-link focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theme-focus">
          <span className="shrink-0 text-theme-muted tabular-nums">{String(index + 1).padStart(2, "0")}</span>
          <span>{section.title}</span>
        </a>
      </li>)}
    </ol>
  </nav>;
}

export default function LegalLayout({ document, type }) {
  const effectiveDateLabel = document.effectiveDate?.replace(/^(\d{4})-0?(\d{1,2})-0?(\d{1,2})$/, "$1년 $2월 $3일");
  return <PageContainer width="settings">
    <nav aria-label="정책 문서" className="mb-8 flex flex-wrap gap-x-6 border-b border-theme-border lg:mb-10">
      {documents.map((item) => <Link key={item.key} to={item.to} aria-current={type === item.key ? "page" : undefined}
        className={`inline-flex min-h-12 items-center border-b-2 py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theme-focus ${type === item.key ? "border-theme-primary text-theme-link" : "border-transparent text-theme-muted hover:text-theme-text"}`}>
        {item.title}
      </Link>)}
    </nav>
    <header className="mb-8 lg:mb-10">
      <p className="mb-3 text-xs font-semibold leading-5 text-theme-link">ClubHubb / 정책 안내</p>
      <h1 className="ui-page-title">{document.title}</h1>
      <p className="mt-3 text-base leading-7 text-theme-secondary">{document.description}</p>
      <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm leading-5 text-theme-muted">
        <div className="flex gap-2"><dt>문서 상태</dt><dd className="font-semibold text-theme-secondary">{document.isPreview ? "디자인 검토용" : document.hasPendingDetails ? "미확정 항목 포함" : document.title}</dd></div>
        <div className="flex gap-2"><dt>시행일</dt><dd>{document.effectiveDate ? <time dateTime={document.effectiveDate}>{effectiveDateLabel}</time> : "미정"}</dd></div>
      </dl>
    </header>
    {document.isPreview && <aside aria-label="예시 문서 안내" className="mb-8 border-l-2 border-theme-primary bg-theme-accent px-4 py-4 lg:mb-10">
      <p className="text-sm font-semibold leading-5 text-theme-text">정식 약관이 아닌 예시 문서입니다.</p>
      <p className="mt-2 text-sm leading-6 text-theme-secondary">디자인 확인을 위한 더미 내용이며, 실제 서비스 정책으로 적용되지 않습니다.</p>
    </aside>}
    {document.hasPendingDetails && <aside aria-label="미확정 항목 안내" className="mb-8 border-l-2 border-theme-warning bg-theme-warning-bg px-4 py-4 lg:mb-10">
      <p className="text-sm font-semibold leading-5 text-theme-text">확인이 필요한 항목이 있습니다.</p>
      <p className="mt-2 text-sm leading-6 text-theme-secondary">보유·삭제 기준과 일부 처리 항목은 아직 확정되지 않았습니다. 해당 항목은 본문에 별도로 표시했습니다.</p>
    </aside>}
    <div className="grid min-w-0 gap-8 lg:grid-cols-[224px_minmax(0,1fr)] lg:gap-10">
      <aside className="hidden lg:block">
        <div className="sticky top-6">
          <p className="mb-3 px-3 text-sm font-semibold text-theme-text">목차</p>
          <Contents sections={document.sections} title={document.title} />
        </div>
      </aside>
      <div className="min-w-0">
        <details className="mb-8 border-y border-theme-border lg:hidden">
          <summary className="min-h-12 cursor-pointer py-4 text-sm font-semibold text-theme-text">목차 보기</summary>
          <div className="pb-3"><Contents sections={document.sections} title={document.title} /></div>
        </details>
        <article aria-label={`${document.title}${document.isPreview ? " 예시" : ""} 본문`} className="min-w-0 [overflow-wrap:anywhere]">
          {document.sections.map((section, index) => <section key={section.id} id={section.id} tabIndex={-1} aria-labelledby={`${section.id}-title`}
            className="scroll-mt-8 border-b border-theme-border pb-8 not-first:pt-8 last:border-b-0 lg:pb-10 lg:not-first:pt-10 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-theme-focus">
            <h2 id={`${section.id}-title`} className="mb-4 text-lg font-semibold leading-7 text-theme-text">{document.isPreview ? `제${index + 1}조. ` : ""}{section.title}</h2>
            <div className="space-y-4 text-base leading-8 text-theme-secondary">
              {section.blocks?.map((block, blockIndex) => block.type === "table" ? <LegalTable key={blockIndex} table={block} />
                : block.type === "heading" ? <h3 key={blockIndex} className="pt-2 text-base font-semibold leading-7 text-theme-text">{block.text}</h3>
                  : <p key={blockIndex} className="whitespace-pre-line">{block.text}</p>)}
              {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              {section.items && <ol className="list-decimal space-y-3 pl-6 marker:text-theme-muted">{section.items.map((item) => <li key={item} className="pl-1">{item}</li>)}</ol>}
              {section.closingParagraphs?.map((paragraph) => <p key={paragraph} className="whitespace-pre-line">{paragraph}</p>)}
              {section.table && <div className="overflow-x-auto rounded-control border border-theme-border">
                <table className="w-full border-collapse text-left text-sm leading-6">
                  <caption className="sr-only">{section.table.caption}</caption>
                  <thead className="bg-theme-subtle text-theme-text"><tr>{section.table.headers.map((header) => <th key={header} scope="col" className="min-w-24 px-3 py-3 font-semibold">{header}</th>)}</tr></thead>
                  <tbody>{section.table.rows.map((row) => <tr key={row[0]} className="border-t border-theme-border">{row.map((cell, cellIndex) => cellIndex === 0 ? <th key={cellIndex} scope="row" className="px-3 py-3 font-medium text-theme-text">{cell}</th> : <td key={cellIndex} className="px-3 py-3">{cell}</td>)}</tr>)}</tbody>
                </table>
              </div>}
              {section.note && <p className="text-sm leading-6 text-theme-muted">{section.note}</p>}
            </div>
          </section>)}
        </article>
        {document.isPreview && <p className="mt-6 border-t border-theme-border pt-6 text-sm leading-6 text-theme-muted">이 문서의 내용과 시행일은 정식 문서 반영 시 변경됩니다.</p>}
      </div>
    </div>
  </PageContainer>;
}
