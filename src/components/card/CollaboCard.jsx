import { Link } from "react-router-dom";
import { ArrowUpRight, BriefcaseBusiness, Users } from "lucide-react";

export default function CollaboCard({ id, type = "club", title = "제목", author = "", content = "", dDay, deadline, contestName, actionLabel, onClick }) {
  const isProject = type === "project" || type === "PROJECT";
  const TypeIcon = isProject ? BriefcaseBusiness : Users;
  const props = onClick ? { onClick, type: "button" } : { to: `/cooperation/${type}/${id}` };
  const Root = onClick ? "button" : Link;
  return (
    <Root {...props} className="browse-card flex h-full min-h-60 flex-col gap-3 text-left" aria-label={`${title} 상세 보기`}>
      <span className="inline-flex items-center gap-2 text-xs font-semibold leading-5 text-theme-secondary"><TypeIcon className="h-4 w-4" aria-hidden="true" />{isProject ? "프로젝트 모집" : "동아리 협업"}</span>
      <div className="flex min-w-0 items-start gap-3">
        <h3 className="browse-card-title line-clamp-2 min-w-0 flex-1 [overflow-wrap:anywhere]">{title}</h3>
        <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-theme-link" aria-hidden="true" />
      </div>
      {author && <p className="line-clamp-1 text-sm leading-5 text-theme-muted [overflow-wrap:anywhere]">{author}</p>}
      {contestName && <p className="line-clamp-1 text-sm leading-5 text-theme-secondary [overflow-wrap:anywhere]">{contestName}</p>}
      <p className="line-clamp-2 text-base leading-6 text-theme-secondary [overflow-wrap:anywhere]">{content}</p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-theme-border pt-3">
        <span className="text-xs leading-5 text-theme-muted tabular-nums">{deadline ? `마감: ${deadline}` : ""}</span>
        <span className="rounded-full bg-theme-accent px-2 py-1 text-xs font-semibold leading-5 text-theme-link tabular-nums">{dDay || "마감일 미정"}</span>
      </div>
      {actionLabel && <span className="ui-button ui-button-primary w-full">{actionLabel}</span>}
    </Root>
  );
}
