import { useState } from "react";
import { ArrowLeft, Expand, MessageCircle, X } from "lucide-react";
import AccessibleDialog from "../../components/common/AccessibleDialog";
import Button from "../../components/common/Button";
import InlineNotice from "../../components/common/InlineNotice";
import PageContainer from "../../components/common/PageContainer";
import SafeImage from "../../components/common/SafeImage";
import { getContentImageUrl } from "../../utils/imageUtils";

function deadlineBadge(post, now = new Date()) {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(now);
  const date = post.deadline?.slice(0, 10);
  const days = (Date.parse(date) - Date.parse(today)) / 86400000;
  const fallback = String(post.ddayText ?? post.dDayText ?? post.dDay ?? "");
  const label = Number.isFinite(days)
    ? days < 0 ? "모집 마감" : days === 0 ? "오늘 마감" : `D-${days}`
    : fallback && fallback !== "D-?" ? fallback : "마감일 미정";
  if (/^(모집 마감|마감|종료|D\+\d+|마감일 미정)/i.test(label)) {
    return { label, color: "bg-theme-page text-theme-secondary" };
  }
  return { label, color: /^(오늘 마감|D-(day|[0-3]))$/i.test(label)
    ? "bg-theme-warning-bg text-theme-warning" : "bg-theme-accent text-theme-link" };
}

function Attachment({ src }) {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const image = {
    src, getSrc: getContentImageUrl, alt: "모집 이미지",
    fallback: <InlineNotice>모집 이미지를 불러오지 못했습니다.</InlineNotice>,
  };
  return (
    <figure className="relative mt-6">
      <SafeImage {...image} onLoad={() => setLoaded(true)}
        className="max-h-96 w-full rounded-lg bg-theme-page object-contain" />
      {loaded && <button type="button" onClick={() => setOpen(true)}
        className="absolute inset-0 flex cursor-zoom-in items-end justify-end rounded-lg p-3">
        <span className="flex items-center gap-2 rounded-control bg-theme-surface px-3 py-2 text-sm shadow-sm">
          <Expand size={16} aria-hidden="true" />이미지 확대
        </span>
      </button>}
      {open && <AccessibleDialog labelledBy="attachment-title" onClose={() => setOpen(false)}
        className="flex items-center justify-center">
        <div className="w-fit! max-w-full overflow-auto rounded-lg bg-theme-surface">
          <div className="sticky top-0 left-0 flex items-center justify-between gap-4 bg-theme-surface px-4 py-2">
            <h2 id="attachment-title" className="font-semibold">모집 이미지</h2>
            <Button variant="ghost" size="icon" data-dialog-initial-focus aria-label="닫기" onClick={() => setOpen(false)}>
              <X aria-hidden="true" />
            </Button>
          </div>
          <SafeImage {...image} className="mx-auto block h-auto max-w-none" />
        </div>
      </AccessibleDialog>}
    </figure>
  );
}

export default function RecruitmentDetail({ type, post, onBack, onContact, contactDisabled, isOwnPost, actions }) {
  const club = type === "club";
  const badge = deadlineBadge(post);
  const byline = (club ? [post.clubName, post.writerName] : [post.writerName, post.writerStack])
    .filter(Boolean).join(" · ");
  const fields = club
    ? [["대회명", post.contestName], ["대회 날짜", post.contestDate]]
    : [["모집 구성", post.positions]];
  fields.push(["모집 마감일", post.deadline]);

  return (
    <PageContainer width="recruitment">
      <Button variant="ghost" className="mb-4" onClick={onBack}>
        <ArrowLeft size={18} aria-hidden="true" />뒤로가기
      </Button>
      <article className="rounded-2xl border border-theme-border bg-theme-surface px-5 pt-5 sm:px-10 sm:pt-10 [overflow-wrap:anywhere]">
        <header>
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm font-semibold">
            <span className="text-theme-link">{club ? "동아리 협업모집" : "프로젝트 팀원 모집"}</span>
            <span className={`rounded-full px-3 py-1 tabular-nums ${badge.color}`}>{badge.label}</span>
          </div>
          <h1 className="ui-page-title mt-4 break-keep">{post.title}</h1>
          {byline && <p className="mt-3 text-base text-theme-secondary">{byline}</p>}
        </header>
        <section className="my-8 rounded-xl bg-theme-page p-4 sm:my-10 sm:p-6">
          <h2 className="ui-section-title">모집 정보</h2>
          <dl className="mt-4 grid gap-3">
            {fields.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 leading-7 sm:grid-cols-[8rem_minmax(0,1fr)]">
                <dt className="text-sm font-medium leading-7 text-theme-secondary">{label}</dt>
                <dd className="whitespace-pre-wrap font-medium">{value || "미정"}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="mb-8 sm:mb-10">
          <h2 className="ui-section-title">{club ? "협업 상세 내용" : "프로젝트 소개"}</h2>
          <p className="mt-4 whitespace-pre-wrap text-base leading-[1.8]">{post.content || "등록된 내용이 없습니다."}</p>
          {post.imageUrl && <Attachment key={post.imageUrl} src={post.imageUrl} />}
        </section>
        {actions}
        <div className={`border-t border-theme-border bg-theme-surface py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:static sm:py-8 ${isOwnPost ? "mt-6" : "sticky bottom-0 z-10"}`}>
          <Button size="form" onClick={onContact} disabled={contactDisabled} className="mx-auto flex! w-full sm:max-w-xs">
            <MessageCircle size={18} aria-hidden="true" />문의하기
          </Button>
          {isOwnPost && <p className="mt-3 text-center text-sm text-theme-muted">본인이 작성한 게시물에는 문의할 수 없습니다.</p>}
        </div>
      </article>
    </PageContainer>
  );
}
