import { Link } from "react-router-dom";
import { getProfileImageUrl } from "../../utils/imageUtils";
import { MEETING_TYPE_LABELS } from "../../utils/meetingType";
import SafeImage from "../common/SafeImage";
import { ArrowUpRight, Laptop, MapPin } from "lucide-react";

export default function CoffeeChatCard({ id, name = "", interestTopics = "", meetingType = "", headline = "", profileImage, compact = false }) {
  const normalizedMeetingType = String(meetingType).toUpperCase();
  const meetingTypeText = MEETING_TYPE_LABELS[normalizedMeetingType] || meetingType || "협의 가능";
  const MeetingIcon = normalizedMeetingType === "OFFLINE" ? MapPin : Laptop;
  const introduction = String(headline ?? "").trim() || "아직 한 줄 소개가 없습니다.";
  return (
    <Link to={`/coffee-chat/profile/${id}`} className={`browse-card flex h-full min-h-48 items-center ${compact ? "gap-5 lg:gap-6" : "gap-4 md:flex-col md:items-center"}`}>
      <SafeImage src={profileImage} getSrc={getProfileImageUrl} alt={`${name} 프로필 이미지`} referrerPolicy="no-referrer"
        className="h-16 w-16 shrink-0 rounded-full object-cover sm:h-20 sm:w-20"
        fallback={<span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-theme-accent text-xl font-semibold text-theme-link sm:h-20 sm:w-20">{String(name).slice(0, 1) || "?"}</span>} />
      <div className={`flex min-w-0 flex-1 flex-col gap-2 [overflow-wrap:anywhere] ${compact ? "items-start text-left" : "items-center text-center"}`}>
        <h3 className="browse-card-title">{name}</h3>
        <dl className="flex w-full min-w-0 flex-col gap-2 text-sm leading-5">
          <div className={`flex flex-wrap items-baseline gap-x-2 gap-y-1 ${compact ? "justify-start" : "justify-center"}`}>
            <dt className="font-semibold text-theme-secondary">관심 분야</dt>
            <dd className="min-w-0 text-theme-text">{interestTopics || "미설정"}</dd>
          </div>
          <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 ${compact ? "justify-start" : "justify-center"}`}>
            <dt className="font-semibold text-theme-secondary">미팅 방식</dt>
            <dd className="flex min-w-0 items-center gap-2 text-theme-secondary"><MeetingIcon className="h-4 w-4 shrink-0" aria-hidden="true" />{meetingTypeText}</dd>
          </div>
        </dl>
        <p className="mt-1 w-full min-w-0 truncate border-t border-theme-border pt-3 text-sm leading-5 text-theme-secondary" title={introduction}>
          <span className="sr-only">한 줄 소개: </span>{introduction}
        </p>
        <span className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-theme-link">프로필 보기<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></span>
      </div>
    </Link>
  );
}
