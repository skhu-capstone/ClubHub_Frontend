import { Link } from "react-router-dom";
import { DEFAULT_FEED_IMAGE, getContentImageUrl } from "../../utils/imageUtils";
import SafeImage from "../common/SafeImage";
import { ArrowUpRight, ImageOff } from "lucide-react";

export default function FeedCard({ id, clubId, author = "", date = "", image, content = "", profileImage, postType = "GENERAL", compact = false }) {
  const hasClubId = clubId !== undefined && clubId !== null && String(clubId).trim() !== "";
  const detailPath = hasClubId ? `/clubs/${clubId}/posts/${id}` : `/club/posts/${id}`;
  const hasAttachment = Boolean(image && image !== DEFAULT_FEED_IMAGE);
  return (
    <Link to={detailPath} className={`browse-card flex h-full min-w-0 flex-col gap-4 ${compact ? "min-h-48" : ""}`} aria-label={`${author || "동아리"} ${date?.slice(0, 10)} 게시글: ${String(content || "").slice(0, 60) || "내용 보기"}`}>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <SafeImage src={profileImage} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" referrerPolicy="no-referrer"
          fallback={<span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-theme-accent text-xs font-semibold text-theme-link">{String(author || "").slice(0, 1) || "?"}</span>} />
        <span className="min-w-0 text-sm font-semibold leading-5 [overflow-wrap:anywhere]">{author || "동아리"}</span>
        <span className="text-xs leading-5 text-theme-muted tabular-nums">{date?.slice(0, 10).replace(/-/g, ".")}</span>
        {postType === "NOTICE" && <span className="rounded-full border border-theme-warning-border bg-theme-warning-bg px-2 text-xs font-semibold leading-5 text-theme-warning">공지</span>}
        <ArrowUpRight className="ml-auto h-4 w-4 shrink-0 text-theme-link" aria-hidden="true" />
      </div>
      <div className={`flex min-w-0 flex-1 gap-4 ${compact ? "items-start" : "flex-col"}`}>
        <p className="line-clamp-4 min-w-0 flex-1 text-base leading-6 text-theme-secondary [overflow-wrap:anywhere]">{content || "게시글 보기"}</p>
        {hasAttachment && <SafeImage src={image} getSrc={getContentImageUrl} alt="게시글 첨부 이미지" loading="lazy"
          className={compact ? "h-28 w-20 shrink-0 rounded object-cover sm:w-24" : "aspect-[16/9] w-full rounded object-cover"}
          fallback={<span role="img" aria-label="첨부 이미지를 불러오지 못했습니다" className={`flex items-center justify-center rounded bg-theme-subtle text-theme-secondary ${compact ? "h-28 w-20 shrink-0 sm:w-24" : "aspect-[16/9] w-full"}`}><ImageOff className="h-5 w-5" aria-hidden="true" /></span>} />}
      </div>
    </Link>
  );
}
