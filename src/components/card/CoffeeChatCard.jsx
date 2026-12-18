import { Link } from "react-router-dom";
import { getProfileImageUrl } from "../../utils/imageUtils";
import { MEETING_TYPE_LABELS } from "../../utils/meetingType";
import SafeImage from "../common/SafeImage";
import { ArrowUpRight, Laptop, MapPin } from "lucide-react";

export default function CoffeeChatCard({ id, name = "", interestTopics = "", meetingType = "", profileImage, compact = false }) {
  const normalizedMeetingType = String(meetingType).toUpperCase();
  const meetingTypeText = MEETING_TYPE_LABELS[normalizedMeetingType] || meetingType || "협의 가능";
  const MeetingIcon = normalizedMeetingType === "OFFLINE" ? MapPin : Laptop;
  return (
    <Link to={`/coffee-chat/profile/${id}`} className={`browse-card flex h-full min-h-48 items-center gap-4 ${compact ? "" : "md:flex-col md:items-center"}`}>
      <SafeImage src={profileImage} getSrc={getProfileImageUrl} alt={`${name} 프로필 이미지`} referrerPolicy="no-referrer"
        className="h-16 w-16 shrink-0 rounded-full object-cover sm:h-20 sm:w-20"
        fallback={<span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-theme-accent text-xl font-semibold text-theme-link sm:h-20 sm:w-20">{String(name).slice(0, 1) || "?"}</span>} />
      <div className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center [overflow-wrap:anywhere]">
        <h3 className="browse-card-title">{name}</h3>
        <p className="text-sm leading-5 text-theme-secondary">{interestTopics || "관심 분야 미설정"}</p>
        <p className="flex items-center justify-center gap-2 text-sm leading-5 text-theme-muted"><MeetingIcon className="h-4 w-4 shrink-0" aria-hidden="true" />{meetingTypeText}</p>
        <span className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-theme-link">프로필 보기<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></span>
      </div>
    </Link>
  );
}
