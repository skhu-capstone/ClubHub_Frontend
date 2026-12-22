import { createElement, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ClipboardCheck,
  Coffee,
  Globe,
  Home,
  LogOut,
  Menu,
  Plus,
  User,
  Users,
  X,
} from "lucide-react";
import { matchPath, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../context/AuthContext";
import { getMyPage } from "../../services/myPageService";
import { getProfileImageUrl } from "../../utils/imageUtils";
import ThemeLogo from "./ThemeLogo.jsx";
import ThemeSwitcher from "./ThemeSwitcher.jsx";
import NotificationBell from "./NotificationBell.jsx";
import { isUsableAccessToken } from "../../utils/authUtils";

const NAV_ITEMS = [
  { label: "홈", icon: Home, href: "/" },
  {
    label: "동아리",
    icon: Users,
    children: [
      { label: "내 동아리", icon: Users, href: "/club/main" },
      { label: "동아리 신청", icon: ClipboardCheck, href: "/club/apply" },
      { label: "동아리 생성", icon: Plus, href: "/club/create" },
    ],
  },
  { label: "협업/모집", icon: Globe, href: "/cooperation" },
  {
    label: "커피챗",
    icon: Coffee,
    children: [
      { label: "커피챗", icon: Coffee, href: "/coffee-chat" },
      { label: "유저 리스트", icon: Users, href: "/coffee-chat/user-list" },
    ],
  },
  { label: "마이페이지", icon: User, href: "/my-page" },
];

export default function Header() {
  const [profileOpen, setProfileOpen] = useState(false);
  const [openMenuLabel, setOpenMenuLabel] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [failedProfileImageUrl, setFailedProfileImageUrl] = useState("");
  const profileRef = useRef(null);
  const mobileMenuButtonRef = useRef(null);
  const navMenuRef = useRef(null);
  const mobileNavMenuRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const clubPostMatch = matchPath("/clubs/:clubId/posts/:postId", location.pathname)
    ?? matchPath("/club/posts/:id", location.pathname);
  const isClubPostDetail = !!clubPostMatch && /^\d+$/.test(clubPostMatch.params.postId ?? clubPostMatch.params.id ?? "");
  const queryClient = useQueryClient();

  const { user, loading: authLoading, logout } = useAuth();
  const accessToken = localStorage.getItem("accessToken");
  const hasUsableToken = isUsableAccessToken(accessToken);
  const isLoggedIn = !authLoading && !!user && hasUsableToken;

  const { data: myPageData } = useQuery({
    queryKey: ["myPage"],
    queryFn: getMyPage,
    enabled: isLoggedIn,
  });

  const profileImageUrl = isLoggedIn
    ? getProfileImageUrl(
        {
          coffeeChatProfileImageUrl: myPageData?.coffeeChatProfile?.profileImageUrl,
          coffeeChatProfileImage: myPageData?.coffeeChatProfile?.profileImage,
          profileImageUrl: myPageData?.profileImageUrl ?? user?.profileImageUrl,
          profileImage: myPageData?.profileImage ?? user?.profileImage,
        },
        ""
      )
    : null;

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
      if (
        !navMenuRef.current?.contains(event.target) &&
        !mobileNavMenuRef.current?.contains(event.target)
      ) {
        setOpenMenuLabel(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const latestToken = localStorage.getItem("accessToken");

    if (!authLoading && user && !isUsableAccessToken(latestToken)) {
      logout();
      queryClient.clear();
    }
  }, [location.pathname, authLoading, user, logout, queryClient]);

  const handleAddAccount = () => {
    logout();
    queryClient.clear();
    setProfileOpen(false);
    setMobileMenuOpen(false);
    setOpenMenuLabel(null);
    navigate("/login", { replace: true });
  };

  const handleLogout = () => {
    logout();
    queryClient.clear();
    alert("로그아웃 완료");
    navigate("/");
  };

  const handleNavClick = (href) => {
    setMobileMenuOpen(false);
    setOpenMenuLabel(null);

    const isPublicPage = href === "/" || href === "/cooperation";

    if (!isLoggedIn && !isPublicPage) {
      navigate("/login", { state: { from: href } });
      return;
    }

    if (isLoggedIn && user?.isVerified !== true) {
      navigate("/email-verify", { state: { from: href } });
      return;
    }

    navigate(href);
  };

  const handlePostBack = () => {
    setMobileMenuOpen(false);
    setOpenMenuLabel(null);
    setProfileOpen(false);
    if (window.history.state?.idx > 0) {
      navigate(-1);
    } else {
      navigate(clubPostMatch?.params.clubId ? `/club/main/${clubPostMatch.params.clubId}` : "/club/post");
    }
  };

  const isNavItemActive = ({ href, children }) => {
    if (children) {
      return children.some(
        (item) =>
          location.pathname === item.href ||
          location.pathname.startsWith(`${item.href}/`)
      );
    }

    return location.pathname === href;
  };

  const handleHeaderKeyDown = (event) => {
    if (event.key !== "Escape") return;
    if (profileOpen) {
      setProfileOpen(false);
      profileRef.current?.querySelector("button")?.focus();
    } else if (openMenuLabel) {
      const container = mobileMenuOpen ? mobileNavMenuRef.current : navMenuRef.current;
      const trigger = container?.querySelector('button[aria-expanded="true"]');
      setOpenMenuLabel(null);
      trigger?.focus();
    } else if (mobileMenuOpen) {
      setMobileMenuOpen(false);
      mobileMenuButtonRef.current?.focus();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <header className="relative z-20 w-full" onKeyDown={handleHeaderKeyDown} style={{ backgroundColor: "var(--theme-header)", color: "var(--theme-header-text)" }}>
      <div className="mx-auto grid min-h-16 max-w-7xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-4 sm:px-6 lg:min-h-18 lg:gap-4 lg:px-8">
        {isClubPostDetail ? (
          <button
            type="button"
            onClick={handlePostBack}
            aria-label="뒤로가기"
            className="ui-header-control" title="뒤로가기"
          >
            <ArrowLeft size={24} aria-hidden="true" />
          </button>
        ) : (
        <button
          type="button"
          className="flex min-h-11 cursor-pointer items-center rounded-control"
          onClick={() => handleNavClick("/")}
          aria-label="홈으로 이동"
        >
          <ThemeLogo alt="클럽허브" className="theme-logo h-8 w-auto lg:h-10" />
        </button>
        )}

        <div className="hidden justify-end pr-2 lg:flex" ref={navMenuRef}>
          <div className="rounded-control bg-theme-surface p-1.5">
            <nav aria-label="주 메뉴" className="flex items-center gap-1">
              {NAV_ITEMS.map((item, index) => {
                const { label, icon: Icon, href, children } = item;
                const isActive = isNavItemActive(item);

                if (children) {
                  return (
                    <div key={label} className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenMenuLabel((openLabel) =>
                            openLabel === label ? null : label
                          )
                        }
                        aria-expanded={openMenuLabel === label}
                        aria-controls={`header-desktop-menu-${index}`}
                        style={{ color: isActive ? "var(--theme-nav-active)" : "var(--theme-nav-text)" }}
                        className={[
                          "flex min-h-11 cursor-pointer items-center gap-2 rounded-control px-4 py-2 text-sm whitespace-nowrap transition-colors duration-150",
                          isActive
                            ? "bg-theme-accent font-semibold"
                            : "font-normal hover:bg-theme-hover",
                        ].join(" ")}
                      >
                        {createElement(Icon, {
                          size: 20,
                          "aria-hidden": true,
                          strokeWidth: 2,
                          className: "shrink-0 opacity-90",
                        })}
                        {label}
                        <ChevronDown
                          aria-hidden="true"
                          size={14}
                          className={`transition-transform ${
                            openMenuLabel === label ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {openMenuLabel === label && (
                        <div
                          id={`header-desktop-menu-${index}`}
                          className="ui-menu absolute left-0 top-full z-30 mt-2 w-44 overflow-hidden py-1"
                        >
                          {children.map(
                            ({
                              label: childLabel,
                              icon: ChildIcon,
                              href: childHref,
                            }) => (
                              <button
                                key={childLabel}
                                type="button"
                                onClick={() => handleNavClick(childHref)}
                                className="ui-menu-item text-left" aria-current={location.pathname === childHref ? "page" : undefined}
                              >
                                {createElement(ChildIcon ?? Icon, {
                                  size: 16,
                                  "aria-hidden": true,
                                  strokeWidth: 2,
                                })}
                                {childLabel}
                              </button>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => handleNavClick(href)}
                    aria-current={isActive ? "page" : undefined}
                    style={{ color: isActive ? "var(--theme-nav-active)" : "var(--theme-nav-text)" }}
                    className={[
                      "flex min-h-11 cursor-pointer items-center gap-2 rounded-control px-4 py-2 text-sm whitespace-nowrap transition-colors duration-150",
                      isActive
                        ? "bg-theme-accent font-semibold"
                        : "font-normal hover:bg-theme-hover",
                    ].join(" ")}
                  >
                    <Icon
                      size={20}
                      aria-hidden="true"
                      strokeWidth={2}
                      className="shrink-0 opacity-90"
                    />
                    {label}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="col-start-3 flex items-center justify-self-end gap-2">
          {isLoggedIn && user.isVerified && <NotificationBell key={user.userId ?? user.id} userId={user.userId ?? user.id} onOpen={() => handleNavClick("/notifications")} />}
          <div className="hidden lg:flex">
            <ThemeSwitcher />
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="ui-header-control lg:hidden"
            ref={mobileMenuButtonRef}
            aria-label="메뉴" title="메뉴"
            aria-expanded={mobileMenuOpen} aria-controls="header-mobile-nav"
          >
            {mobileMenuOpen ? (
              <X size={20} strokeWidth={2} aria-hidden="true" />
            ) : (
              <Menu size={20} strokeWidth={2} aria-hidden="true" />
            )}
          </button>

          <div className="relative flex items-center" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileOpen((prev) => !prev)}
              className="ui-header-control overflow-hidden border-current/30"
              aria-label="프로필" title="프로필"
              aria-expanded={profileOpen} aria-controls="header-profile-panel"
            >
              {isLoggedIn &&
              profileImageUrl &&
              profileImageUrl !== failedProfileImageUrl ? (
                <img
                  src={profileImageUrl}
                  alt="프로필"
                  className="h-full w-full rounded-full object-cover"
                  referrerPolicy="no-referrer"
                  onError={() => setFailedProfileImageUrl(profileImageUrl)}
                />
              ) : (
                <User size={20} strokeWidth={2} aria-hidden="true" />
              )}
            </button>

            {profileOpen && (
              <div id="header-profile-panel" className="ui-menu absolute top-full right-0 z-30 mt-2 w-60 max-w-[calc(100vw-32px)] overflow-hidden">
                {isLoggedIn ? (
                  <>
                    <div className="border-b border-gray-100 dark:border-theme-border px-4 py-3">
                      {user.name && (
                        <p className="mb-0.5 text-xs text-gray-500 dark:text-theme-muted">
                          {user.name}
                        </p>
                      )}
                      <p className="truncate text-sm font-medium text-gray-800 dark:text-theme-text">
                        {user.email}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddAccount}
                      className="ui-menu-item border-b border-theme-border"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-gray-400 dark:border-theme-border-strong">
                        <Plus
                          size={12}
                          strokeWidth={2.5}
                          className="text-gray-500 dark:text-theme-muted"
                        />
                      </span>
                      다른 계정으로 로그인
                    </button>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="ui-menu-item text-theme-danger"
                    >
                      <LogOut size={15} strokeWidth={2} />
                      로그아웃
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleAddAccount}
                    className="ui-menu-item"
                  >
                    <User size={15} strokeWidth={2} />
                    로그인
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {mobileMenuOpen && (
        <div
          ref={mobileNavMenuRef} id="header-mobile-nav"
          className="border-t border-theme-border bg-theme-surface text-theme-text lg:hidden"
        >
          <nav aria-label="모바일 주 메뉴" className="mx-auto flex max-w-7xl flex-col px-4 py-2 sm:px-6">
            {NAV_ITEMS.map((item, index) => {
              const { label, icon: Icon, href, children } = item;
              const isActive = isNavItemActive(item);

              if (children) {
                return (
                  <div key={label}>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenMenuLabel((openLabel) =>
                          openLabel === label ? null : label
                        )
                      }
                      aria-expanded={openMenuLabel === label}
                      aria-controls={`header-mobile-menu-${index}`}
                      className={[
                        "flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-control px-4 py-3 text-left text-sm",
                        isActive
                          ? "bg-theme-accent font-semibold text-theme-link"
                          : "text-theme-secondary hover:bg-theme-hover",
                      ].join(" ")}
                    >
                      {createElement(Icon, { size: 20,
                          "aria-hidden": true, strokeWidth: 2 })}
                      <span className="flex-1">{label}</span>
                      <ChevronDown
                          aria-hidden="true"
                        size={16}
                        className={`transition-transform ${
                          openMenuLabel === label ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {openMenuLabel === label && (
                      <div id={`header-mobile-menu-${index}`} className="ml-7 flex flex-col border-l border-theme-border pl-2">
                        {children.map(
                          ({
                            label: childLabel,
                            icon: ChildIcon,
                            href: childHref,
                          }) => (
                            <button
                              key={childLabel}
                              type="button"
                              onClick={() => handleNavClick(childHref)}
                              className="ui-menu-item rounded-control text-left" aria-current={location.pathname === childHref ? "page" : undefined}
                            >
                              {createElement(ChildIcon ?? Icon, {
                                size: 16,
                                  "aria-hidden": true,
                                strokeWidth: 2,
                              })}
                              {childLabel}
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => handleNavClick(href)}
                  aria-current={isActive ? "page" : undefined}
                  className={[
                    "flex min-h-11 cursor-pointer items-center gap-2 rounded-control px-4 py-3 text-left text-sm transition-colors duration-150",
                    isActive
                      ? "bg-theme-accent font-semibold text-theme-link"
                      : "font-normal text-theme-secondary hover:bg-theme-hover",
                  ].join(" ")}
                >
                  <Icon size={20} strokeWidth={2} className="shrink-0" aria-hidden="true" />
                  {label}
                </button>
              );
            })}
            <div className="mt-2 flex min-h-12 items-center justify-between border-t border-theme-border px-4 pt-3">
              <span className="text-sm font-medium text-theme-secondary">화면 테마</span>
              <ThemeSwitcher onSurface />
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
