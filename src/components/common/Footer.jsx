import { GitFork, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import AnalyticsConsent from "./AnalyticsConsent";
import ThemeLogo from "./ThemeLogo.jsx";

export default function Footer() {
  return (
    <footer className="w-full border-t" style={{ backgroundColor: "var(--theme-footer)", borderColor: "var(--theme-footer-border)" }}>
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
        <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
          <div className="flex min-w-0 items-center gap-4 lg:flex-col lg:items-start lg:gap-2">
            <Link to="/" aria-label="클럽허브 홈" className="theme-footer-link inline-flex min-h-11 shrink-0 items-center rounded-control">
              <ThemeLogo alt="클럽허브" className="theme-logo h-8 w-auto" />
            </Link>
            <p className="max-w-56 text-sm leading-5" style={{ color: "var(--theme-footer-secondary)" }}>
              대학생을 위한 동아리·협업 커뮤니티
            </p>
          </div>

          <div className="flex min-w-0 flex-col lg:items-end">
            <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 lg:justify-end">
              <a href="mailto:clubhubb.noreply@gmail.com" className="theme-footer-link inline-flex min-h-11 min-w-0 items-center gap-2 rounded text-sm leading-5">
                <Mail size={16} aria-hidden="true" className="shrink-0" />
                <span className="[overflow-wrap:anywhere]">clubhubb.noreply@gmail.com</span>
              </a>
              <a href="https://github.com/skhu-capstone" target="_blank" rel="noopener noreferrer" className="theme-footer-link inline-flex min-h-11 items-center gap-2 rounded text-sm leading-5">
                <GitFork size={16} aria-hidden="true" className="shrink-0" />
                GitHub<span className="sr-only"> (새 탭)</span>
              </a>
            </div>
            <nav aria-label="정책 및 개인정보 설정" className="flex flex-wrap items-center gap-x-4 gap-y-1 lg:justify-end">
              <Link to="/terms" className="theme-footer-link inline-flex min-h-11 items-center rounded text-sm leading-5">이용약관</Link>
              <Link to="/privacy" className="theme-footer-link inline-flex min-h-11 items-center rounded text-sm font-semibold leading-5">개인정보처리방침</Link>
              <AnalyticsConsent />
            </nav>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t pt-3" style={{ borderColor: "var(--theme-footer-divider)" }}>
          <p className="text-xs leading-5" style={{ color: "var(--theme-footer-muted)" }}>
            © 2026 SKHU Capstone. All rights reserved.
          </p>
          <p className="text-xs leading-5" style={{ color: "var(--theme-footer-caption)" }}>
            성공회대학교 캡스톤디자인 프로젝트
          </p>
        </div>
      </div>
    </footer>
  );
}
