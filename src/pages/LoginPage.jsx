import { useGoogleLogin } from "@react-oauth/google";
import { useLocation, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { useAuth } from "../context/AuthContext";
import { useEffect, useState } from "react";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";
import Button from "../components/common/Button";
import PageContainer from "../components/common/PageContainer";
import InlineNotice from "../components/common/InlineNotice";
import ThemeLogo from "../components/common/ThemeLogo.jsx";
import { trackEvent } from "../utils/analytics";

export default function LoginPage() {
  const navigate = useNavigate();
  const [loginError, setLoginError] = useState("");
  const location = useLocation();
  const { user, loading: authLoading, googleLogin } = useAuth();
  const accessToken = localStorage.getItem("accessToken");
  const isAuthenticated = !!user && !!accessToken;
  const requestedPath = location.state?.from;
  const returnPath =
    typeof requestedPath === "string" &&
    requestedPath.startsWith("/") &&
    !requestedPath.startsWith("//") &&
    !["/login", "/email-verify"].includes(requestedPath.split(/[?#]/)[0])
      ? requestedPath
      : "/";

  useEffect(() => {
    if (authLoading || !isAuthenticated) return;

    navigate(user.isVerified ? returnPath : "/email-verify", {
      replace: true,
      state: user.isVerified ? undefined : { from: returnPath },
    });
  }, [authLoading, isAuthenticated, navigate, returnPath, user?.isVerified]);

  const loginMutation = useMutation({
    mutationFn: async (googleAccessToken) => {
      const result = await googleLogin(googleAccessToken);
      if (!result.success) {
        throw new Error(result.message || "로그인에 실패했습니다.");
      }

      return result.data;
    },

    onSuccess: (userData) => {
      trackEvent("login", { method: "google" });
      if (userData.isVerified) {
        navigate(returnPath, { replace: true });
      } else {
        navigate("/email-verify", { replace: true, state: { from: returnPath } });
      }
    },

    onError: (error) => {
      console.error(error);
      setLoginError("로그인에 실패했습니다. 다시 시도해주세요.");
    },
  });

  const startGoogleLogin = useGoogleLogin({
    onSuccess: (tokenResponse) => {
      loginMutation.mutate(tokenResponse.access_token);
    },

    onError: () => {
      setLoginError("구글 로그인에 실패했습니다. 다시 시도해주세요.");
    },
  });

  return (
    <PageContainer width="auth" className="pt-4!">
      <section className="flex min-w-0 flex-col gap-6" aria-labelledby="login-title">
        <Link to="/" className="ui-button ui-button-ghost w-fit"><ArrowLeft className="h-4 w-4" aria-hidden="true" />홈으로</Link>
        <ThemeLogo alt="클럽허브" className="theme-logo h-14 w-auto self-start sm:h-16" />
        <header>
          <h1 id="login-title" className="ui-page-title">로그인</h1>
          <p className="mt-3 break-keep text-base leading-6 text-theme-secondary">같은 학교, 더 가까운 연결</p>
          <p className="ui-help mt-2 break-keep">Google 계정으로 로그인한 후 학교 이메일 인증을 진행해주세요.</p>
        </header>
        {location.state?.message && <InlineNotice type="warning">{location.state.message}</InlineNotice>}
        {loginError && <InlineNotice type="error">{loginError}</InlineNotice>}
        <Button variant="secondary" size="form" className="w-full" disabled={authLoading} pending={loginMutation.isPending}
          onClick={() => { setLoginError(""); startGoogleLogin(); }}>
          <img className="h-5 w-5 shrink-0" src="https://www.svgrepo.com/show/475656/google-color.svg" alt="" aria-hidden="true" />
          <span>{authLoading ? "로그인 정보 확인 중..." : loginMutation.isPending ? "로그인 중..." : "Google로 로그인"}</span>
        </Button>
        <p className="sr-only" role="status">{loginMutation.isPending ? "로그인 중입니다." : ""}</p>
        <details className="border-t border-theme-border pt-4">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-control text-sm font-semibold text-theme-secondary">
            CoffeeChat<ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          </summary>
          <p className="ui-help mt-2">동아리 관리와 커피챗을 통한 협업 제안을 더 쉽게 해보세요</p>
          <p className="ui-help mt-2">쉽게 접근할 수 있는 커피챗을 활용해보세요!</p>
          <div className="mt-4 flex flex-col gap-3">
            <ChatBubble>안녕하세요~ 프로필 보고 연락드렸습니다~</ChatBubble>
            <ChatBubble align="right">안녕하세요! 어떤 부분이 궁금하신가요?</ChatBubble>
            <ChatBubble>혹시 웹 서비스 프로젝트에 관심 있으신가요??</ChatBubble>
          </div>
        </details>
      </section>
    </PageContainer>
  );
}

function ChatBubble({ children, align = "left" }) {
  return (
    <div className={`flex ${align === "right" ? "justify-end" : "justify-start"}`}>
      <div className="max-w-[90%] break-keep rounded-control bg-theme-accent px-3 py-3 text-sm leading-6 text-theme-secondary">{children}</div>
    </div>
  );
}
