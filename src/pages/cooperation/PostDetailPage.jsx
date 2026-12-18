import { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { ArrowLeft, Loader2, RefreshCw } from "lucide-react";
import PageContainer from "../../components/common/PageContainer";
import Button from "../../components/common/Button";
import InlineNotice from "../../components/common/InlineNotice";
import RecruitmentActions from "./RecruitmentActions";
import SafeImage from "../../components/common/SafeImage";
import { getContentImageUrl } from "../../utils/imageUtils";
import { useAuth } from "../../context/AuthContext";
import { isOwnRecruitment } from "../../utils/recruitmentOwnership";
import { trackEvent } from "../../utils/analytics";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

function authHeader() {
  const token = localStorage.getItem("accessToken");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function DetailLayout({ dday, clubLabel, fields, title, imageUrl, onBack, onContact, contactDisabled, isOwnPost, actions }) {
  return <PageContainer>
    <Button variant="ghost" className="mb-6" onClick={onBack}><ArrowLeft className="h-5 w-5" aria-hidden="true" />뒤로가기</Button>
    <article className="flex min-w-0 flex-col gap-6">
      <header className="border-b border-theme-border pb-6">
        <h1 className="ui-page-title break-keep">{title}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="text-sm leading-5 text-theme-secondary [overflow-wrap:anywhere]">{clubLabel}</span>
          <span className="rounded-full bg-theme-accent px-3 py-1 text-xs font-semibold leading-5 text-theme-link tabular-nums">{dday || "마감일 미정"}</span>
        </div>
      </header>
      {imageUrl && <SafeImage src={imageUrl} getSrc={getContentImageUrl} fallbackSrc="" alt="모집 이미지" className="block h-auto w-full rounded-lg"
        fallback={<InlineNotice>모집 이미지를 불러오지 못했습니다.</InlineNotice>} />}
      <dl className="flex flex-col gap-6">
        {fields.map(({ label, value }) => <div key={label} className="min-w-0">
          <dt className="text-sm font-semibold leading-5 text-theme-secondary">{label}</dt>
          <dd className="mt-2 whitespace-pre-wrap text-base leading-7 text-theme-text [overflow-wrap:anywhere]">{value}</dd>
        </div>)}
      </dl>
      {actions}
      <div className="border-t border-theme-border pt-6">
        <Button size="form" onClick={onContact} disabled={contactDisabled} className="w-full">문의하기</Button>
        {isOwnPost && <p className="mt-3 text-center text-sm leading-5 text-theme-muted">본인이 작성한 게시물에는 문의할 수 없습니다.</p>}
      </div>
    </article>
  </PageContainer>;
}

function LoadingView() {
  return <PageContainer><div role="status" className="flex min-h-60 items-center justify-center gap-3 text-theme-secondary"><Loader2 className="h-5 w-5 motion-safe:animate-spin" aria-hidden="true" />모집글을 불러오는 중입니다.</div></PageContainer>;
}

function ErrorView({ message, onBack, onRetry }) {
  return <PageContainer><InlineNotice type="error">{message}</InlineNotice><div className="mt-6 flex flex-wrap gap-3">
    {onRetry && <Button onClick={onRetry}><RefreshCw className="h-5 w-5" aria-hidden="true" />다시 시도</Button>}
    <Button variant="secondary" onClick={onBack}><ArrowLeft className="h-5 w-5" aria-hidden="true" />돌아가기</Button>
  </div></PageContainer>;
}

// ─── 동아리 협업모집 상세 ─────────────────────────────────────────────────────
// GET /api/club-collaborations/:collabId
function ClubPostDetail({ id, onBack }) {
  const { user, loading: authLoading } = useAuth();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/club-collaborations/${id}`,
          {
            headers: { ...authHeader() },
            signal: controller.signal,
          }
        );
        if (controller.signal.aborted) return;
        if (res.status === 404) {
          setError("삭제된 게시글입니다.");
          return;
        }
        const data = await res.json();
        if (controller.signal.aborted) return;
        if (!res.ok) throw new Error("상세 조회 실패");
        if (data.success && data.data) {
          setPost(data.data);
        } else {
          setError(data.message || "게시글을 찾을 수 없어요.");
        }
      } catch {
        if (!controller.signal.aborted) setError("게시글을 불러오지 못했습니다. 연결을 확인한 후 다시 시도해주세요.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [id, retryCount]);

  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onBack={onBack} onRetry={() => { setLoading(true); setError(""); setRetryCount((count) => count + 1); }} />;

  const fields = [
    { label: "동아리:", value: post.clubName ?? "-" },
    { label: "대회명:", value: post.contestName ?? "-" },
    { label: "대회날짜:", value: post.contestDate ?? "미정" },
    { label: "내용:", value: post.content ?? "-" },
    { label: "마감일:", value: post.deadline ?? "-" },
    { label: "작성자:", value: post.writerName ?? "-" },
  ];

  const isOwnPost = isOwnRecruitment(post, user);

  // 문의하기 → 커피챗으로 연결
  async function handleContact() {
    if (authLoading || isOwnPost) return;
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/club-collaborations/${id}/apply`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...authHeader(),
          },
        }
      );

      const data = await res.json();

      console.log("채팅방 생성 응답", data);

      if (data.success) {
        if (data.data?.chatRoomId) trackEvent("coffee_chat_opened", { entry_point: "club_collaboration" });
        navigate("/coffee-chat", {
          state: {
            roomId: data.data.chatRoomId,
          },
        });
      } else {
        alert(data.message);
      }
    } catch (err) {
      console.error(err);
      alert("채팅방 생성에 실패했습니다.");
    }
  }

  return (
    <DetailLayout
      dday={post.ddayText ?? post.dDayText ?? "D-?"}
      clubLabel={post.clubName ?? ""}
      fields={fields}
      title={post.title}
      imageUrl={post.imageUrl}
      onBack={onBack}
      onContact={handleContact}
      contactDisabled={authLoading || isOwnPost}
      isOwnPost={isOwnPost}
      actions={<RecruitmentActions type="club" id={id} post={post} onUpdated={setPost} />}
    />
  );
}

// ─── 프로젝트 팀원모집 상세 ───────────────────────────────────────────────────
// GET /api/project-recruitments/:projectRecruitmentId
function ProjectPostDetail({ id, onBack }) {
  const { user, loading: authLoading } = useAuth();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/project-recruitments/${id}`,
          {
            headers: { ...authHeader() },
            signal: controller.signal,
          }
        );
        if (controller.signal.aborted) return;
        if (res.status === 404) {
          setError("삭제된 게시글입니다.");
          return;
        }
        const data = await res.json();
        if (controller.signal.aborted) return;
        if (!res.ok) throw new Error("상세 조회 실패");
        if (data.success && data.data) {
          setPost(data.data);
        } else {
          setError(data.message || "게시글을 찾을 수 없어요.");
        }
      } catch {
        if (!controller.signal.aborted) setError("게시글을 불러오지 못했습니다. 연결을 확인한 후 다시 시도해주세요.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [id, retryCount]);

  if (loading) return <LoadingView />;
  if (error) return <ErrorView message={error} onBack={onBack} onRetry={() => { setLoading(true); setError(""); setRetryCount((count) => count + 1); }} />;

  const fields = [
    { label: "작성자:", value: post.writerName ?? "-" },
    { label: "작성자 분야:", value: post.writerStack ?? "-" },
    { label: "모집 구성:", value: post.positions ?? "-" },
    { label: "내용:", value: post.content ?? "-" },
    { label: "마감일:", value: post.deadline ?? "-" },
  ];

  const isOwnPost = isOwnRecruitment(post, user);

  // 문의하기 → writerId로 커피챗 생성 후 이동
  async function handleContact() {
    if (authLoading || isOwnPost) return;
    if (!post.writerId) {
      navigate("/coffee-chat");
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/chat/rooms`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeader() },
        body: JSON.stringify({ targetUserId: post.writerId, source: "PROJECT_RECRUITMENT", sourceId: Number(id) }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.data?.chatRoomId) trackEvent("coffee_chat_opened", { entry_point: "project_recruitment" });
        navigate("/coffee-chat", {
          state: {
            roomId: data.data.chatRoomId,
          },
        });
      } else {
        navigate("/coffee-chat");
      }
    } catch {
      navigate("/coffee-chat");
    }
  }

  return (
    <DetailLayout
      dday={post.dDay ?? "D-?"}
      clubLabel={post.writerStack ?? ""}
      fields={fields}
      title={post.title}
      imageUrl={post.imageUrl}
      onBack={onBack}
      onContact={handleContact}
      contactDisabled={authLoading || isOwnPost}
      isOwnPost={isOwnPost}
      actions={<RecruitmentActions type="project" id={id} post={post} onUpdated={setPost} />}
    />
  );
}

// ─── 메인 export ──────────────────────────────────────────────────────────────
// 라우터: /cooperation/club/:id  /  /cooperation/project/:id
export default function PostDetailPage() {
  const { type, id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const handleBack = () => {
    if (location.key !== "default") navigate(-1);
    else navigate("/cooperation");
  };

  if (type === "club") return <ClubPostDetail key={id} id={id} onBack={handleBack} />;
  if (type === "project")
    return <ProjectPostDetail key={id} id={id} onBack={handleBack} />;

  return (
    <ErrorView message="잘못된 접근입니다." onBack={handleBack} />
  );
}
