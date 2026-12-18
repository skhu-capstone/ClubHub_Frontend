import { ChevronLeft, ChevronRight } from "lucide-react";
import Button from "./Button";

export default function ListPagination({ page, totalPages, hasNext = false, pending = false, onChange, pageNumbers, label = "목록 페이지" }) {
  if (totalPages === 0) return null;
  return (
    <nav aria-label={label} className="mt-8 flex flex-wrap items-center justify-center gap-2 text-sm text-theme-secondary tabular-nums">
      <Button variant="ghost" size="icon" aria-label="이전 페이지" title="이전 페이지" disabled={page <= 1 || pending} onClick={() => onChange(page - 1)}><ChevronLeft className="h-5 w-5" aria-hidden="true" /></Button>
      <span className={pageNumbers ? "px-2 sm:hidden" : "px-2"} aria-live="polite">{page}{totalPages > 0 ? ` / ${totalPages}` : " 페이지"}</span>
      {pageNumbers && <div className="hidden items-center gap-2 sm:flex">
        {pageNumbers.map((number, index) => <div key={number} className="flex items-center gap-2">
          {index > 0 && number - pageNumbers[index - 1] > 1 && <span aria-hidden="true">…</span>}
          <Button variant={number === page ? "primary" : "ghost"} size="icon" aria-current={number === page ? "page" : undefined} aria-label={`${number}페이지`} disabled={pending} onClick={() => onChange(number)}>{number}</Button>
        </div>)}
      </div>}
      <Button variant="ghost" size="icon" aria-label="다음 페이지" title="다음 페이지" disabled={pending || (totalPages > 0 ? page >= totalPages : !hasNext)} onClick={() => onChange(page + 1)}><ChevronRight className="h-5 w-5" aria-hidden="true" /></Button>
    </nav>
  );
}
