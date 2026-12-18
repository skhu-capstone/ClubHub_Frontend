import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import {
  resendSchoolEmailCode,
  sendSchoolEmailCode,
  verifySchoolEmailCode,
} from "../services/authService";
import { useAuth } from "../context/AuthContext";
import { trackEvent } from "../utils/analytics";
import Button from "../components/common/Button";
import InlineNotice from "../components/common/InlineNotice";
import PageContainer from "../components/common/PageContainer";

const CODE_LENGTH = 5;
const RESEND_COOLDOWN_SECONDS = 60;
const CODE_VALIDITY_MS = 10 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const MAX_SENDS = 10;

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

export default function EmailVerifyPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading, setAuthenticatedUser } = useAuth();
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

  const [schoolEmail, setSchoolEmail] = useState("");
  const [code, setCode] = useState(() => Array(CODE_LENGTH).fill(""));
  const [isCodeSent, setIsCodeSent] = useState(false);
  const [verification, setVerification] = useState({ sends: [], retryAt: 0, expiresAt: 0, attempts: 0 });
  const [now, setNow] = useState(Date.now);
  const [restoredKey, setRestoredKey] = useState(null);
  const storageKey = user ? `school-email-verification:${user.userId ?? user.id ?? user.email}` : null;
  const cooldown = Math.max(0, Math.ceil((verification.retryAt - now) / 1000));
  const remainingSeconds = Math.max(0, Math.ceil((verification.expiresAt - now) / 1000));
  const activeSends = verification.sends.filter((time) => time > now - DAY_MS);
  const sendLimitReached = activeSends.length >= MAX_SENDS;
  const codeBlocked = verification.attempts >= MAX_ATTEMPTS || remainingSeconds === 0;
  const [notice, setNotice] = useState(null);
  const inputRefs = useRef([]);

  const isCodeComplete = code.every((digit) => digit !== "");
  const normalizedSchoolEmail = schoolEmail.trim().toLowerCase();
  const isValidSchoolEmail = /^[a-z0-9._%+-]+@office\.skhu\.ac\.kr$/.test(
    normalizedSchoolEmail,
  );

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate("/login", { replace: true, state: { from: returnPath } });
      return;
    }

    if (!authLoading && user?.isVerified) {
      navigate(returnPath, { replace: true });
    }
  }, [authLoading, isAuthenticated, navigate, returnPath, user?.isVerified]);

  useEffect(() => {
    if (!storageKey) return;
    let saved;
    try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch { /* Ignore unavailable storage. */ }
    const frame = window.requestAnimationFrame(() => {
    if (saved && Array.isArray(saved.sends)) {
      setVerification({ ...saved, sends: saved.sends.filter(Number.isFinite) });
      if (saved.email) {
        setSchoolEmail(saved.email);
        setIsCodeSent(true);
      }
    }
    setRestoredKey(storageKey);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [storageKey]);

  useEffect(() => {
    if (!storageKey || restoredKey !== storageKey) return;
    try { localStorage.setItem(storageKey, JSON.stringify(verification)); } catch { /* Server limits still apply. */ }
  }, [storageKey, restoredKey, verification]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const recordSend = () => {
    const sentAt = Date.now();
    setNow(sentAt);
    setVerification((prev) => ({
      email: normalizedSchoolEmail,
      sends: [...prev.sends.filter((time) => time > sentAt - DAY_MS), sentAt],
      retryAt: sentAt + RESEND_COOLDOWN_SECONDS * 1000,
      expiresAt: sentAt + CODE_VALIDITY_MS,
      attempts: 0,
    }));
    setCode(Array(CODE_LENGTH).fill(""));
  };

  const handleSendError = (error, fallback) => {
    const message = getErrorMessage(error, fallback);
    const dailyLimit = /24시간|10회|daily|day.*limit/i.test(message);
    const retryAfter = Number(error.response?.headers?.["retry-after"]);
    if (dailyLimit || error.response?.status === 429 || /1분|60초/.test(message)) {
      const delay = Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000 : RESEND_COOLDOWN_SECONDS * 1000;
      setVerification((prev) => ({ ...prev, retryAt: Date.now() + delay }));
    }
    setNotice({ type: "error", text: dailyLimit
      ? "24시간 내 발송 한도 10회를 모두 사용했습니다. 발송 한도가 복구된 후 다시 시도해주세요."
      : message });
  };

  const sendCodeMutation = useMutation({
    mutationFn: sendSchoolEmailCode,
    onMutate: () => setNotice(null),
    onSuccess: () => {
      setIsCodeSent(true);
      recordSend();
      setNotice({ type: "success", text: "인증번호를 전송했습니다. 이메일을 확인해주세요." });
      window.requestAnimationFrame(() => inputRefs.current[0]?.focus());
    },
    onError: (error) => {
      console.error(error);
      handleSendError(error, "인증번호 발송에 실패했습니다. 잠시 후 다시 시도해주세요.");
    },
  });

  const verifyCodeMutation = useMutation({
    mutationFn: verifySchoolEmailCode,
    onMutate: () => setNotice(null),
    onSuccess: () => {
      trackEvent("school_email_verified");
      if (storageKey) {
        try { localStorage.removeItem(storageKey); } catch { /* Ignore unavailable storage. */ }
      }
      if (user) {
        setAuthenticatedUser({
          ...user,
          schoolEmail: normalizedSchoolEmail,
          isVerified: true,
        });
      }

      navigate(returnPath, { replace: true });
    },
    onError: (error) => {
      console.error(error);
      const message = String(error.response?.data?.message ?? "");
      const errorCode = String(error.response?.data?.code ?? "");
      const exhausted = /attempt.*(limit|exceed)|too_many_attempt/i.test(errorCode) || /횟수.*(초과|소진)|5회/.test(message);
      const expired = /expir/i.test(errorCode) || /만료/.test(message);
      const mismatch = /mismatch|invalid.*code|incorrect/i.test(errorCode) || /일치하지|올바르지|틀렸|불일치/.test(message);
      if (exhausted || expired || mismatch) {
        setVerification((prev) => ({ ...prev,
          attempts: exhausted ? MAX_ATTEMPTS : prev.attempts + (mismatch ? 1 : 0),
          expiresAt: expired ? 0 : prev.expiresAt,
        }));
      }
      setNotice({
        type: "error",
        text: getErrorMessage(error, "인증번호가 올바르지 않거나 만료되었습니다."),
      });
    },
  });

  const resendCodeMutation = useMutation({
    mutationFn: resendSchoolEmailCode,
    onMutate: () => setNotice(null),
    onSuccess: () => {
      setCode(Array(CODE_LENGTH).fill(""));
      recordSend();
      setNotice({ type: "success", text: "인증번호를 다시 전송했습니다." });
      window.requestAnimationFrame(() => inputRefs.current[0]?.focus());
    },
    onError: (error) => {
      console.error(error);
      handleSendError(error, "인증번호 재전송에 실패했습니다. 잠시 후 다시 시도해주세요.");
    },
  });

  const handleCodeChange = (index, value) => {
    if (!isCodeSent || !/^\d?$/.test(value)) return;

    const nextCode = [...code];
    nextCode[index] = value;
    setCode(nextCode);
    setNotice(null);

    if (value && index < CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleCodeKeyDown = (index, event) => {
    if (!isCodeSent) return;

    if (event.key === "Backspace" && !code[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }

    if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      inputRefs.current[index - 1]?.focus();
    }

    if (event.key === "ArrowRight" && index < CODE_LENGTH - 1) {
      event.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleCodePaste = (event) => {
    if (!isCodeSent) return;

    const pastedCode = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, CODE_LENGTH);

    if (!pastedCode) return;

    event.preventDefault();
    const nextCode = Array(CODE_LENGTH).fill("");
    pastedCode.split("").forEach((digit, index) => {
      nextCode[index] = digit;
    });
    setCode(nextCode);
    setNotice(null);
    inputRefs.current[Math.min(pastedCode.length, CODE_LENGTH) - 1]?.focus();
  };

  const handleSendCode = (event) => {
    event.preventDefault();
    if (!isAuthenticated || !isValidSchoolEmail || sendCodeMutation.isPending || isCodeSent || cooldown > 0 || sendLimitReached || restoredKey !== storageKey) return;
    sendCodeMutation.mutate(normalizedSchoolEmail);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!isAuthenticated || !isCodeSent || !isCodeComplete || codeBlocked || verifyCodeMutation.isPending || resendCodeMutation.isPending) return;

    verifyCodeMutation.mutate({
      schoolEmail: normalizedSchoolEmail,
      code: code.join(""),
    });
  };

  const handleResendCode = () => {
    if (!isAuthenticated || cooldown > 0 || sendLimitReached || resendCodeMutation.isPending || verifyCodeMutation.isPending) return;
    resendCodeMutation.mutate(normalizedSchoolEmail);
  };

  const handleChangeEmail = () => {
    setIsCodeSent(false);
    setCode(Array(CODE_LENGTH).fill(""));
    setVerification((prev) => ({ ...prev, email: null, expiresAt: 0, attempts: 0 }));
    setNotice(null);
    sendCodeMutation.reset();
    resendCodeMutation.reset();
    verifyCodeMutation.reset();
  };

  if (authLoading) {
    return (
      <PageContainer width="auth">
        <div className="flex min-h-[40dvh] items-center justify-center" role="status">
          <p className="text-base text-theme-secondary">인증 정보를 확인하는 중입니다...</p>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer width="auth">
      <header>
        <h1 className="ui-page-title">학교 이메일 인증</h1>
        <p className="mt-3 break-keep text-base leading-6 text-theme-secondary">학생 인증을 위해 성공회대학교 이메일을 입력해주세요.</p>
      </header>

      <form className="mt-8 flex flex-col gap-2" onSubmit={handleSendCode} noValidate>
        <label htmlFor="school-email" className="ui-label">학교 이메일</label>
        <input id="school-email" type="email" inputMode="email" autoComplete="email" value={schoolEmail}
          onChange={(event) => { setSchoolEmail(event.target.value); setNotice(null); }}
          placeholder="student@office.skhu.ac.kr"
          disabled={isCodeSent || sendCodeMutation.isPending}
          aria-describedby="school-email-help" aria-invalid={schoolEmail.length > 0 && !isValidSchoolEmail}
          className="ui-input min-h-12" />
        <p id="school-email-help" className="ui-help"><span className="font-medium">@office.skhu.ac.kr</span>로 끝나는 학교 이메일만 사용할 수 있습니다.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button type="submit" size="form" className="min-w-0 flex-1"
            pending={sendCodeMutation.isPending}
            disabled={!isValidSchoolEmail || isCodeSent || cooldown > 0 || sendLimitReached || restoredKey !== storageKey}>
            {sendCodeMutation.isPending ? "전송 중..." : isCodeSent ? "전송 완료" : cooldown > 0 ? `발송 가능까지 ${cooldown}초` : "인증번호 발송"}
          </Button>
          {isCodeSent && <Button size="form" variant="secondary" onClick={handleChangeEmail}
            disabled={verifyCodeMutation.isPending || resendCodeMutation.isPending}>이메일 변경</Button>}
        </div>
      </form>

      <form onSubmit={handleSubmit} className="mt-8 border-t border-theme-border pt-8">
        <h2 className="ui-section-title">인증번호</h2>
        <p id="code-help" className="mt-2 text-sm leading-6 text-theme-secondary">이메일로 전송된 {CODE_LENGTH}자리 숫자를 입력해주세요. 유효시간은 10분입니다.</p>
        {isCodeSent && (codeBlocked ? (
          <InlineNotice type="warning" className="mt-4">
            {verification.attempts >= MAX_ATTEMPTS ? "입력 가능 횟수를 모두 사용했습니다. 인증번호를 다시 발송해주세요." : "인증번호가 만료되었습니다. 다시 발송해주세요."}
          </InlineNotice>
        ) : (
          <p className="mt-4 flex flex-wrap justify-between gap-2 text-sm leading-5 tabular-nums text-theme-secondary" aria-live="off">
            <span>남은 시간 <strong className="text-theme-link">{Math.floor(remainingSeconds / 60)}:{String(remainingSeconds % 60).padStart(2, "0")}</strong></span>
            <span>남은 확인 횟수 {MAX_ATTEMPTS - verification.attempts}회</span>
          </p>
        ))}
        <fieldset className="mt-4" disabled={!isCodeSent || codeBlocked || verifyCodeMutation.isPending || resendCodeMutation.isPending}>
          <legend className="sr-only">{CODE_LENGTH}자리 인증번호</legend>
          <div className="grid w-full grid-cols-5 gap-2" onPaste={handleCodePaste}>
            {code.map((digit, index) => (
              <input key={index} ref={(element) => { inputRefs.current[index] = element; }}
                value={digit} onChange={(event) => handleCodeChange(index, event.target.value)}
                onKeyDown={(event) => handleCodeKeyDown(index, event)}
                maxLength={1} inputMode="numeric" pattern="[0-9]*"
                autoComplete={index === 0 ? "one-time-code" : "off"} aria-describedby="code-help"
                aria-label={`인증번호 ${index + 1}번째 숫자`}
                className="ui-input min-h-12 text-center text-xl font-semibold tabular-nums" />
            ))}
          </div>
        </fieldset>
        {notice && <InlineNotice type={notice.type} className="mt-4">{notice.text}</InlineNotice>}
        <Button type="submit" size="form" className="mt-6 w-full" pending={verifyCodeMutation.isPending}
          disabled={!isCodeSent || !isCodeComplete || codeBlocked || resendCodeMutation.isPending}>
          {verifyCodeMutation.isPending ? "인증 중..." : "인증 완료"}
        </Button>
      </form>

      {isCodeSent && <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="ui-help">메일을 받지 못하셨나요?</p>
        <Button variant="ghost" onClick={handleResendCode} pending={resendCodeMutation.isPending}
          disabled={cooldown > 0 || sendLimitReached || verifyCodeMutation.isPending}>
          {resendCodeMutation.isPending ? "재전송 중..." : cooldown > 0 ? `인증번호 재전송 (${cooldown}초)` : "인증번호 재전송"}
        </Button>
      </div>}

      {sendLimitReached && <InlineNotice type="error" className="mt-4">
        24시간 내 발송 한도 10회를 모두 사용했습니다. {new Date(activeSends[0] + DAY_MS).toLocaleString("ko-KR")} 이후 다시 시도해주세요.
      </InlineNotice>}
      <details className="mt-6 border-t border-theme-border pt-4">
        <summary className="min-h-11 cursor-pointer rounded-control text-sm font-semibold leading-6 text-theme-secondary">인증번호 이용 안내</summary>
        <ul className="ui-help list-inside list-disc space-y-2">
          <li>인증번호 유효시간은 10분입니다.</li>
          <li>재발송은 1분 후 가능합니다.</li>
          <li>인증번호당 최대 5회 확인할 수 있습니다.</li>
          <li>24시간 내 발송은 최대 10회입니다.</li>
        </ul>
      </details>
    </PageContainer>
  );
}
