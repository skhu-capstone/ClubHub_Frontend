import { Bell } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { getNotificationUnreadCount } from "../../services/notificationService";
import useNotificationSession from "../../hooks/useNotificationSession";

export default function NotificationBell({ userId, onOpen }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { data, error } = useQuery({
    queryKey: ["notificationUnreadCount", userId],
    queryFn: getNotificationUnreadCount,
    enabled: !location.pathname.startsWith("/notifications"),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    retry: (count, err) => !err.authExpired && err.status !== 403 && count < 1,
  });
  useNotificationSession(error);
  const unreadCount = data?.unreadCount ?? 0;

  return (
    <button
      type="button"
      onClick={onOpen ?? (() => navigate("/notifications"))}
      aria-label={`알림${unreadCount > 0 ? `, 읽지 않은 알림 ${unreadCount}개` : ""}`}
      title={error ? "알림 개수를 불러오지 못했습니다. 알림 목록에서 다시 확인해주세요." : "알림"}
      className="ui-header-control relative shrink-0 border-2 border-current/30 dark:border-current"
    >
      <Bell size={20} aria-hidden="true" />
      {unreadCount > 0 && (
        <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-theme-danger-action px-1 text-xs font-semibold leading-5 text-theme-on-action">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
    </button>
  );
}
