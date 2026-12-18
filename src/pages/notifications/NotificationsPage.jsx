import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Bell, CalendarDays, CheckCheck, Coffee, Heart, Loader2, MessageCircle, Users } from "lucide-react";
import PageContainer from "../../components/common/PageContainer";
import Button from "../../components/common/Button";
import BrowseState from "../../components/common/BrowseState";
import InlineNotice from "../../components/common/InlineNotice";
import ListPagination from "../../components/common/ListPagination";
import { useAuth } from "../../context/AuthContext";
import useNotificationSession from "../../hooks/useNotificationSession";
import { getNotifications, readAllNotifications, readNotification } from "../../services/notificationService";
import { getNotificationTarget } from "../../utils/notificationTargets";

const TYPES = {
  COFFEE_CHAT_REQUEST: [Coffee, "커피챗"],
  CLUB_COLLABORATION_APPLY: [MessageCircle, "협업 문의"],
  PROJECT_RECRUITMENT_APPLY: [MessageCircle, "프로젝트 지원"],
  CLUB_NOTICE_CREATED: [Bell, "동아리 공지"],
  CLUB_EVENT_CREATED: [CalendarDays, "동아리 일정"],
  CLUB_JOIN_REQUEST: [Users, "가입 신청"],
  CLUB_JOIN_APPROVED: [Users, "가입 승인"],
  CLUB_JOIN_REJECTED: [Users, "가입 결과"],
  CLUB_MEMBER_EXPELLED: [Users, "동아리 회원"],
  CLUB_ROLE_CHANGED: [Users, "역할 변경"],
  POST_COMMENT: [MessageCircle, "댓글"],
  POST_LIKE: [Heart, "좋아요"],
};

function NotificationItem({ notification, pending, onClick }) {
  const [Icon, label] = TYPES[notification.type] ?? [Bell, "알림"];
  const date = new Date(notification.createdAt);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-busy={pending}
      className={`flex w-full min-w-0 items-start gap-3 rounded-lg border p-4 text-left disabled:cursor-wait sm:gap-4 lg:p-6 ${notification.isRead ? "border-theme-border bg-theme-surface hover:bg-theme-hover" : "border-theme-focus bg-theme-accent hover:bg-theme-accent-hover"}`}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center text-theme-secondary">
        <Icon size={20} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="mb-1 flex flex-wrap items-center gap-2 text-xs text-theme-secondary">
          <span>{label}</span>
          <span className={notification.isRead ? "text-theme-secondary" : "font-semibold text-theme-link"}>{notification.isRead ? "읽음" : "안 읽음"}</span>
        </span>
        <span className={`block whitespace-pre-wrap text-base leading-6 [overflow-wrap:anywhere] ${notification.isRead ? "font-normal text-theme-secondary" : "font-semibold text-theme-text"}`}>
          {notification.message}
        </span>
        {!Number.isNaN(date.getTime()) && (
          <time dateTime={notification.createdAt} className="mt-2 block text-xs text-theme-secondary tabular-nums">
            {date.toLocaleString("ko-KR", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}
          </time>
        )}
      </span>
      {pending && <Loader2 size={18} className="shrink-0 motion-safe:animate-spin text-theme-link" aria-label="읽음 처리 중" />}
    </button>
  );
}

export default function NotificationsPage() {
  const { user } = useAuth();
  const userId = user?.userId ?? user?.id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);
  const [actionError, setActionError] = useState("");
  const inFlightRef = useRef(false);
  const listTopRef = useRef(null);
  const query = useQuery({
    queryKey: ["notifications", userId, page],
    queryFn: ({ signal }) => getNotifications({ page, size: 10, signal }),
    enabled: userId != null,
    retry: (count, error) => !error.authExpired && error.status !== 403 && count < 1,
  });

  useEffect(() => {
    if (query.data) {
      queryClient.cancelQueries({ queryKey: ["notificationUnreadCount", userId] });
      queryClient.setQueryData(["notificationUnreadCount", userId], { unreadCount: query.data.unreadCount });
    }
  }, [query.data, queryClient, userId]);

  function updateReadCache(notification) {
    queryClient.setQueriesData({ queryKey: ["notifications", userId] }, (old) => {
      if (!old) return old;
      return {
        ...old,
        unreadCount: notification ? Math.max(0, (old.unreadCount ?? 0) - (notification.isRead ? 0 : 1)) : 0,
        content: old.content.map((item) => !notification || String(item.notificationId) === String(notification.notificationId) ? { ...item, isRead: true, read: true } : item),
      };
    });
    queryClient.setQueryData(["notificationUnreadCount", userId], (old) => ({
      unreadCount: notification ? Math.max(0, (old?.unreadCount ?? query.data?.unreadCount ?? 0) - (notification.isRead ? 0 : 1)) : 0,
    }));
  }

  async function cancelPendingReads() {
    await Promise.all([
      queryClient.cancelQueries({ queryKey: ["notifications", userId] }),
      queryClient.cancelQueries({ queryKey: ["notificationUnreadCount", userId] }),
    ]);
  }

  const readMutation = useMutation({
    mutationFn: (notification) => readNotification(notification.notificationId),
    onMutate: cancelPendingReads,
    onSuccess: (_, notification) => updateReadCache(notification),
  });
  const readAllMutation = useMutation({
    mutationFn: readAllNotifications,
    onMutate: cancelPendingReads,
    onSuccess: () => updateReadCache(null),
  });
  useNotificationSession([query.error, readMutation.error, readAllMutation.error].find((error) => error?.authExpired));

  async function handleNotification(notification) {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setActionError("");
    try {
      if (!notification.isRead) await readMutation.mutateAsync(notification);
      const target = getNotificationTarget(notification);
      if (target) navigate({ pathname: target.pathname, search: target.search }, { state: target.state });
      else setActionError("이 알림의 이동 대상을 확인할 수 없습니다.");
      queryClient.invalidateQueries({ queryKey: ["notifications", userId] });
      queryClient.invalidateQueries({ queryKey: ["notificationUnreadCount", userId] });
    } catch (error) {
      setActionError(error.message || "알림을 읽음 처리하지 못했습니다. 다시 시도해주세요.");
    } finally {
      inFlightRef.current = false;
    }
  }

  async function handleReadAll() {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setActionError("");
    try {
      await readAllMutation.mutateAsync();
      queryClient.invalidateQueries({ queryKey: ["notifications", userId] });
      queryClient.invalidateQueries({ queryKey: ["notificationUnreadCount", userId] });
    } catch (error) {
      setActionError(error.message || "전체 읽음 처리에 실패했습니다. 다시 시도해주세요.");
    } finally {
      inFlightRef.current = false;
    }
  }

  function changePage(nextPage) {
    setPage(nextPage);
    setActionError("");
    listTopRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }

  const pending = readMutation.isPending || readAllMutation.isPending;
  const unreadCount = query.data?.unreadCount ?? 0;
  const notifications = query.data?.content ?? [];
  const totalPages = query.data?.totalPages ?? 0;

  return (
    <PageContainer>
      <section ref={listTopRef} className="scroll-mt-24">
        <header className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-theme-border pb-6">
          <div>
            <h1 className="ui-page-title">알림</h1>
            <p className="mt-2 text-sm leading-5 text-theme-muted">읽은 알림은 30일간 보관 뒤 자동 삭제됩니다.</p>
          </div>
          <Button variant="secondary" onClick={handleReadAll} pending={readAllMutation.isPending} disabled={pending || !query.data || unreadCount === 0}>
            <CheckCheck className="h-5 w-5" aria-hidden="true" />{readAllMutation.isPending ? "처리 중..." : "모두 읽음"}
          </Button>
        </header>
        {actionError && <InlineNotice type="error" className="mb-6">{actionError}</InlineNotice>}
        <p className="mb-4 text-sm leading-5 text-theme-muted tabular-nums" aria-live="polite">{query.data ? `읽지 않은 알림 ${unreadCount}개` : "새로운 소식을 확인해보세요."}</p>
        {query.isPending ? <BrowseState loading count={3} title="알림을 불러오는 중입니다." className="md:grid-cols-1 lg:grid-cols-1" />
          : query.isError ? <BrowseState error={query.error.message || "알림을 불러오지 못했습니다."} onRetry={() => query.refetch()} pending={query.isFetching} />
          : notifications.length === 0 ? <BrowseState title="아직 알림이 없습니다." action={page > 0 ? <Button variant="ghost" onClick={() => changePage(0)}>첫 페이지로</Button> : undefined} />
          : <ul className="flex flex-col gap-4" aria-busy={query.isFetching}>
            {notifications.map((notification) => <li key={notification.notificationId}><NotificationItem notification={notification} pending={pending} onClick={() => handleNotification(notification)} /></li>)}
          </ul>}
        {!query.isError && totalPages > 1 && <ListPagination label="알림 페이지" page={page + 1} totalPages={totalPages} pending={pending || query.isFetching} onChange={(next) => changePage(next - 1)} />}
      </section>
    </PageContainer>
  );
}
