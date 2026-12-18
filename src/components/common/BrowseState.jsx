import { Inbox, RotateCw } from "lucide-react";
import Button from "./Button";
import InlineNotice from "./InlineNotice";

export default function BrowseState({ loading = false, error, title, description, onRetry, pending = false, action, count = 3, className = "" }) {
  if (loading) return (
    <div aria-busy="true">
      <p role="status" className="sr-only">{title || "목록을 불러오는 중입니다."}</p>
      <div className={`grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6 lg:grid-cols-3 ${className}`} aria-hidden="true">
        {Array.from({ length: count }, (_, index) => <div key={index} className="browse-card min-h-60 motion-safe:animate-pulse"><div className="h-5 w-2/3 rounded bg-theme-raised" /><div className="mt-6 h-20 rounded bg-theme-subtle" /></div>)}
      </div>
    </div>
  );
  if (error) return (
    <InlineNotice type="error">
      <p className="font-semibold">{title || "목록을 불러오지 못했습니다."}</p>
      <p className="mt-2">{error}</p>
      {onRetry && <Button className="mt-4" variant="secondary" pending={pending} onClick={onRetry}><RotateCw className="h-4 w-4" aria-hidden="true" />{pending ? "불러오는 중..." : "다시 시도"}</Button>}
    </InlineNotice>
  );
  return (
    <div className="flex min-h-48 flex-col items-center justify-center gap-3 border-y border-dashed border-theme-border py-8 text-center" role="status">
      <Inbox className="h-6 w-6 text-theme-muted" aria-hidden="true" />
      <p className="text-base font-semibold text-theme-text">{title || "표시할 항목이 없습니다."}</p>
      {description && <p className="text-sm leading-5 text-theme-secondary">{description}</p>}
      {action}
    </div>
  );
}
