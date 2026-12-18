import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink, LoaderCircle, MessageCircle, RefreshCw } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import PageContainer from "../../components/common/PageContainer";
import Button from "../../components/common/Button";
import InlineNotice from "../../components/common/InlineNotice";
import MyPageCard from "../../components/card/MyPageCard";
import InputLabel from "../../components/card/InputLabel";
import { getCoffeeChatProfile } from "../../services/coffeeChatProfileService";
import { useAuth } from "../../context/AuthContext";
import { getProfileImageUrl } from "../../utils/imageUtils";
import { MEETING_TYPE_LABELS } from "../../utils/meetingType";
import { trackEvent } from "../../utils/analytics";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "";

const getHttpUrl = (value) => {
  if (!value) return null;

  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
};

export default function CoffeeChatProfilePage() {
  const navigate = useNavigate();
  const { userId } = useParams();
  const targetUserId = Number(userId);
  const isValidUserId = Number.isInteger(targetUserId) && targetUserId > 0;
  const { user: authUser, loading: authLoading } = useAuth();
  const accessToken = localStorage.getItem("accessToken");
  const isAuthenticated = !!authUser && !!accessToken;
  const currentUserId = Number(authUser?.userId ?? authUser?.id);
  const isMyProfile = isValidUserId && currentUserId === targetUserId;
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["coffeeChatProfile", targetUserId],
    queryFn: () => getCoffeeChatProfile(targetUserId),
    enabled: isAuthenticated && isValidUserId,
  });

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate("/login", { replace: true });
    }
  }, [authLoading, isAuthenticated, navigate]);

  const handleChatClick = async () => {
    if (chatLoading) return;

    if (!isValidUserId || isMyProfile) {
      navigate("/coffee-chat");
      return;
    }

    setChatLoading(true);
    setChatError("");

    try {
      const token = localStorage.getItem("accessToken");
      const response = await fetch(`${API_BASE}/api/chat/rooms`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: JSON.stringify({ targetUserId, source: "COFFEE_CHAT" }),
      });
      const result = await response.json().catch(() => null);

      if (response.ok && result?.success && result.data?.chatRoomId) {
        trackEvent("coffee_chat_opened", { entry_point: "profile" });
        navigate("/coffee-chat", { state: { roomId: result.data.chatRoomId } });
        return;
      }

      setChatError(result?.message || "채팅방을 만들지 못했습니다. 잠시 후 다시 시도해주세요.");
    } catch (requestError) {
      console.error("[CoffeeChatProfilePage] 채팅방 생성 실패", requestError);
      setChatError("네트워크 오류로 채팅방을 만들지 못했습니다.");
    } finally {
      setChatLoading(false);
    }
  };

  if (authLoading || (isAuthenticated && isValidUserId && isLoading)) {
    return (
      <StatusView
        icon={<LoaderCircle aria-hidden="true" className="h-6 w-6 text-theme-link motion-safe:animate-spin" />}
        message="프로필을 불러오는 중입니다..."
      />
    );
  }

  if (!isAuthenticated) {
    return <StatusView message="로그인 페이지로 이동하는 중입니다..." />;
  }

  if (!isValidUserId) {
    return (
      <StatusView
        title="잘못된 프로필 주소입니다."
        message="커피챗 사용자 목록에서 프로필을 다시 선택해주세요."
        actionLabel="목록으로 돌아가기"
        onAction={() => navigate("/coffee-chat/user-list")}
      />
    );
  }

  if (isError) {
    const status = error?.response?.status;
    const message =
      status === 401
        ? "로그인이 만료되었습니다. 다시 로그인해주세요."
        : status === 403
          ? "비공개 커피챗 프로필입니다."
          : status === 404
            ? "존재하지 않는 커피챗 프로필입니다."
            : "프로필을 불러오지 못했습니다.";

    return (
      <StatusView
        title={message}
        message={status === 403 || status === 404 ? "다른 사용자의 프로필을 확인해보세요." : "잠시 후 다시 시도해주세요."}
        actionLabel={status === 403 || status === 404 ? "목록으로 돌아가기" : "다시 시도"}
        onAction={status === 403 || status === 404 ? () => navigate("/coffee-chat/user-list") : () => refetch()}
      />
    );
  }

  const coffeeChatProfile = data?.coffeeChatProfile;
  const user = {
    name: data?.name ?? "이름 미설정",
    clubs: data?.clubs ?? [],
    image: getProfileImageUrl({
      coffeeChatProfileImageUrl: coffeeChatProfile?.profileImageUrl,
      coffeeChatProfileImage: coffeeChatProfile?.profileImage,
      profileImageUrl: data?.profileImageUrl,
      profileImage: data?.profileImage,
    }),
  };

  const profile = {
    studentId: coffeeChatProfile?.studentId ?? "",
    interest: coffeeChatProfile?.interestTopics ?? "",
    preferredMethod: MEETING_TYPE_LABELS[coffeeChatProfile?.meetingType] ?? coffeeChatProfile?.meetingType ?? "",
    link: coffeeChatProfile?.contactLink ?? "",
    shortIntro: coffeeChatProfile?.headline ?? "",
    intro: coffeeChatProfile?.introduction ?? "",
  };
  const contactUrl = getHttpUrl(profile.link);

  return (
    <PageContainer>
      <Button variant="ghost" onClick={() => navigate("/coffee-chat/user-list")} className="mb-6"><ArrowLeft className="h-5 w-5" aria-hidden="true" />사용자 목록</Button>
      <header className="mb-6 flex items-start justify-between gap-3">
        <h1 className="ui-page-title min-w-0 flex-1 break-keep">{user.name} 님의 프로필</h1>
        {!isMyProfile && <Button onClick={handleChatClick} pending={chatLoading} className="shrink-0" aria-label="채팅 보내기"><MessageCircle className="h-5 w-5" aria-hidden="true" /><span className="hidden sm:inline">{chatLoading ? "채팅방 생성 중..." : "채팅 보내기"}</span><span className="sm:hidden">{chatLoading ? "생성 중..." : "채팅"}</span></Button>}
      </header>
      {chatError && <InlineNotice type="error" className="mb-6">{chatError}</InlineNotice>}
      <MyPageCard plain name={user.name} clubName={user.clubs} image={user.image} />
      <section className="mt-8 lg:mt-10">
        <h2 className="ui-section-title">Profile Details</h2>
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
          <InputLabel label="학번" value={profile.studentId || "미설정"} />
          <InputLabel label="관심분야" value={profile.interest || "미설정"} />
          <InputLabel label="선호 진행방식" value={profile.preferredMethod || "미설정"} />
          {contactUrl ? <div className="flex min-w-0 flex-col gap-2">
            <span className="ui-label">연락링크</span>
            <a href={contactUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2 rounded-lg bg-theme-accent px-3 py-3 text-base leading-6 text-theme-link hover:underline">
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{profile.link}</span><ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            </a>
          </div> : <InputLabel label="연락링크" value={profile.link || "미설정"} />}
          <InputLabel className="sm:col-span-2" label="한 줄 자기소개" value={profile.shortIntro || "미설정"} />
          <InputLabel className="sm:col-span-2" label="자기소개" value={profile.intro || "미설정"} multiline />
        </div>
      </section>
    </PageContainer>
  );
}

function StatusView({ icon, title, message, actionLabel, onAction }) {
  return <PageContainer>
    <div className="flex min-h-60 flex-col items-start gap-4 py-8" role={title ? "alert" : "status"}>
      {icon}
      {title && <h1 className="ui-page-title">{title}</h1>}
      <p className="text-base leading-6 text-theme-secondary">{message}</p>
      {actionLabel && onAction && <Button onClick={onAction}>{actionLabel === "다시 시도" && <RefreshCw className="h-4 w-4" aria-hidden="true" />}{actionLabel}</Button>}
    </div>
  </PageContainer>;
}
