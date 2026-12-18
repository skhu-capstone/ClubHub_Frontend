import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, CalendarDays, Loader2, MapPin } from "lucide-react";
import PageContainer from "../../components/common/PageContainer";
import Button from "../../components/common/Button";
import InlineNotice from "../../components/common/InlineNotice";
import { useAuth } from "../../context/AuthContext";
import { getClubEventDetail } from "../../services/calendarService";
import { resolveNotificationEvent } from "../../utils/resolveNotificationEvent";

function formatDate(value) {
  if (!value) return "미정";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("ko-KR");
}

export default function NotificationEventPage() {
  const { eventId } = useParams();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const numericEventId = Number(eventId);
  const clubId = Number(searchParams.get("clubId"));
  const isValidId = Number.isSafeInteger(numericEventId) && numericEventId > 0 && Number.isSafeInteger(clubId) && clubId > 0;
  const query = useQuery({
    queryKey: ["notificationEvent", user?.userId ?? user?.id, numericEventId, clubId],
    queryFn: () => resolveNotificationEvent(numericEventId, { clubId, getClubEventDetail }),
    enabled: isValidId,
    retry: false,
  });
  const event = query.data;
  return (
    <PageContainer>
      <Button variant="ghost" onClick={() => navigate("/notifications")} className="mb-6"><ArrowLeft className="h-5 w-5" aria-hidden="true" />알림 목록으로</Button>
      {isValidId && query.isPending ? <p role="status" className="flex min-h-48 items-center gap-3 text-theme-secondary"><Loader2 className="h-5 w-5 motion-safe:animate-spin" aria-hidden="true" />일정을 불러오는 중입니다...</p>
        : query.isError || !event ? <InlineNotice type="error"><p>{!isValidId ? "잘못된 일정 주소입니다." : query.error?.response?.data?.message || query.error?.message || "일정을 찾을 수 없습니다."}</p>
          {isValidId && query.error?.status !== 404 && <Button variant="secondary" className="mt-4" onClick={() => query.refetch()}>다시 시도</Button>}
        </InlineNotice> : <article>
          <header className="border-b border-theme-border pb-6">
            <h1 className="ui-page-title break-keep">{event.title}</h1>
            <p className="mt-3 text-sm leading-5 text-theme-secondary">{event.clubName || "동아리"} 일정</p>
          </header>
          <dl className="my-6 flex flex-col gap-6">
            <div><dt className="flex items-center gap-2 text-sm font-semibold text-theme-secondary"><CalendarDays className="h-5 w-5" aria-hidden="true" />일시</dt><dd className="mt-2 text-base leading-6 text-theme-text tabular-nums [overflow-wrap:anywhere]">{formatDate(event.startAt)} ~ {formatDate(event.endAt)}</dd></div>
            <div><dt className="flex items-center gap-2 text-sm font-semibold text-theme-secondary"><MapPin className="h-5 w-5" aria-hidden="true" />장소</dt><dd className="mt-2 text-base leading-6 text-theme-text [overflow-wrap:anywhere]">{event.location || "미정"}</dd></div>
          </dl>
          {event.description && <p className="mb-6 whitespace-pre-wrap text-base leading-7 text-theme-text [overflow-wrap:anywhere]">{event.description}</p>}
          <Button className="w-full" onClick={() => navigate(`/club/main/${event.clubId}?tab=calendar`)}>동아리 일정 보기</Button>
        </article>}
    </PageContainer>
  );
}
