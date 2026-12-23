import { useEffect, useRef, useState } from "react";
import Button from "../../components/common/Button";
import ContentTabs from "../../components/common/ContentTabs";
import InlineNotice from "../../components/common/InlineNotice";
import ListPagination from "../../components/common/ListPagination";
import FeedCard from "../../components/card/FeedCard";
import ClubPostOrderEditor from "../../components/card/ClubPostOrderEditor";
import ClubCalendar from "../../components/card/ClubCalendar";
import SafeImage from "../../components/common/SafeImage";
import { useQuery } from "@tanstack/react-query";
import { getMyClubs, getClubMembers, getClubPosts } from "../../services/clubService";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  DEFAULT_FEED_IMAGE,
  getContentImageUrl,
  getProfileImageUrl,
} from "../../utils/imageUtils";
import { useAuth } from "../../context/AuthContext";
import { ChevronDown, FilePenLine, Settings } from "lucide-react";

const VALID_TABS = ["feeds", "members", "calendar"];

export default function ClubMainPage() {
  const [currentFeedPage, setCurrentFeedPage] = useState(1); // 피드 페이지 번호
  const [currentMemberPage, setCurrentMemberPage] = useState(1); // 멤버 페이지 번호
  const [isClubMenuOpen, setIsClubMenuOpen] = useState(false);
  const [orderingClubId, setOrderingClubId] = useState(null);
  const clubMenuRef = useRef(null);
  const navigate = useNavigate();
  const { clubId } = useParams();
  const { user: authUser, loading: authLoading } = useAuth();
  const accessToken = localStorage.getItem("accessToken");
  const isAuthenticated = !!authUser && !!accessToken;
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab = VALID_TABS.includes(tabParam) ? tabParam : "feeds";

  const getImageUrl = (url) => {
    return getContentImageUrl(url, DEFAULT_FEED_IMAGE);
  };

  const getMemberProfileImage = (member) => {
    return getProfileImageUrl(
      {
        coffeeChatProfileImageUrl: member.coffeeChatProfileImageUrl,
        profileImage: member.profileImage,
      },
      ""
    );
  };

  const getWriterProfileImage = (feed) => {
    return getProfileImageUrl(
      {
        coffeeChatProfileImageUrl:
          feed.writerCoffeeChatProfileImageUrl ??
          feed.writer?.coffeeChatProfileImageUrl,
        googleProfileImageUrl:
          feed.writerGoogleProfileImageUrl ?? feed.writer?.googleProfileImageUrl,
        profileImageUrl:
          feed.writerProfileImageUrl ??
          feed.profileImageUrl ??
          feed.writer?.profileImageUrl,
        profileImage:
          feed.writerProfileImage ?? feed.profileImage ?? feed.writer?.profileImage,
      },
      ""
    );
  };

  const getMemberInitial = (name = "") => name.trim().slice(0, 1) || "?";

  const getFeedWriterId = (feed) =>
    [
      feed.writerId,
      feed.writerUserId,
      feed.userId,
      feed.writer?.userId,
      feed.writer?.id,
    ].find((id) => id !== undefined && id !== null && String(id).trim() !== "");

  const {
    data: clubs = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["myClubs"],
    queryFn: getMyClubs,
    enabled: isAuthenticated,
  });

  const hasClub = clubs.length > 0;
  const routeClubId = Number(clubId);
  const hasRouteClubId = Number.isInteger(routeClubId) && routeClubId > 0;

  const selectedClub = hasRouteClubId
    ? clubs.find((club) => Number(club.clubId) === routeClubId)
    : clubs[0];

  const selectedClubId = selectedClub?.clubId;
  const loginUser = authUser ?? parseStoredUser();

  useEffect(() => {
    if (isLoading || !hasClub) return;

    if (!hasRouteClubId) {
      navigate(`/club/main/${clubs[0].clubId}?tab=${activeTab}`, { replace: true });
      return;
    }

  }, [activeTab, clubs, hasClub, hasRouteClubId, isLoading, navigate]);

  useEffect(() => {
    if (tabParam && !VALID_TABS.includes(tabParam)) {
      setSearchParams({ tab: "feeds" }, { replace: true });
    }
  }, [setSearchParams, tabParam]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (clubMenuRef.current && !clubMenuRef.current.contains(event.target)) {
        setIsClubMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const {
    data: members = [],
    isLoading: isMembersLoading,
    isError: isMembersError,
    refetch: refetchMembers,
  } = useQuery({
    queryKey: ["clubMembers", selectedClubId],
    queryFn: () => getClubMembers(selectedClubId),
    enabled: isAuthenticated && !!selectedClubId,
  });

  const roleMap = {
    PRESIDENT: "대표",
    STAFF: "운영진",
    MEMBER: "부원",
  };

  const loginUserId = Number(loginUser?.userId ?? loginUser?.id);
  const myRole = members
    .find((member) => Number(member.userId ?? member.id) === loginUserId)
    ?.role?.trim()
    .toUpperCase();

  const isRoleResolved = !isMembersLoading && !isMembersError;
  const isPresident = isRoleResolved && myRole === "PRESIDENT";
  const canManageClub = isRoleResolved && ["PRESIDENT", "STAFF"].includes(myRole);
  const isOrderingPosts = canManageClub && orderingClubId === selectedClubId && activeTab === "feeds";

  const {
    data: postsData,
    isLoading: isPostsLoading,
    isError: isPostsError,
    refetch: refetchPosts,
  } = useQuery({
    queryKey: ["clubPosts", selectedClubId, currentFeedPage],
    queryFn: () =>
      getClubPosts({
        clubId: selectedClubId,
        page: currentFeedPage - 1,
        size: 4,
      }),
    enabled: isAuthenticated && !!selectedClubId,
  });

  const feeds = Array.isArray(postsData)
    ? postsData
    : Array.isArray(postsData?.content)
      ? postsData.content
      : postsData
        ? [postsData]
        : [];

  const membersById = Object.fromEntries(
    members
      .map((member) => [member.userId ?? member.id, member])
      .filter(([id]) => id !== undefined && id !== null)
      .map(([id, member]) => [String(id), member])
  );
  const membersByName = Object.fromEntries(
    members.map((member) => [member.name, member])
  );

  const totalFeedPages = postsData?.totalPages ?? 0;
  const clubListErrorStatus = error?.response?.status;
  const isAuthError =
    clubListErrorStatus === 401 || clubListErrorStatus === 403;

  if (authLoading || isLoading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center bg-slate-50 px-4 dark:bg-theme-page">
        <p className="text-sm font-medium text-slate-500 dark:text-theme-muted sm:text-base">동아리 정보를 불러오는 중입니다...</p>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="flex justify-center bg-slate-50 px-4 pt-4 dark:bg-theme-page sm:px-6">
        <section className="flex w-full max-w-xl flex-col items-start gap-6 pb-10">
          <div>
            <h1 className="ui-page-title">
              로그인이 필요합니다.
            </h1>
            <p className="mt-4 text-base leading-7 text-theme-muted">
              내 동아리 정보를 확인하려면 먼저 로그인해주세요.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate("/login")}
            className="ui-button ui-button-primary"
          >
            로그인하기
          </button>
        </section>
      </main>
    );
  }

  if (isError) {
    if (isAuthError) {
      return (
        <main className="flex min-h-[70vh] items-center justify-center bg-slate-50 px-4 dark:bg-theme-page sm:px-6">
          <section className="flex w-full max-w-xl flex-col items-start gap-6 py-10">
            <div>
              <h1 className="ui-page-title">
                로그인이 만료되었습니다.
              </h1>
              <p className="mt-4 text-base leading-7 text-theme-muted">
                다시 로그인한 뒤 내 동아리 정보를 확인해주세요.
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate("/login")}
              className="ui-button ui-button-primary"
            >
              로그인하기
            </button>
          </section>
        </main>
      );
    }

    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-slate-50 px-4 dark:bg-theme-page sm:px-6">
        <section className="flex w-full max-w-xl flex-col items-center gap-6 rounded-2xl bg-white px-5 py-10 text-center shadow-[0px_4px_12px_0px_rgba(0,0,0,0.08)] dark:bg-theme-surface dark:shadow-theme-shadow sm:px-12 sm:py-14">
          <h1 className="ui-page-title">
            동아리 정보를 불러오지 못했습니다.
          </h1>
          <p className="text-base leading-7 text-theme-muted">
            잠시 후 다시 시도해주세요.
          </p>
        </section>
      </main>
    );
  }

  if (!hasClub) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-slate-50 px-4 dark:bg-theme-page sm:px-6">
        <section className="flex w-full max-w-2xl flex-col items-center gap-7 sm:gap-10">
          <h1 className="text-center text-2xl font-bold leading-9 text-black dark:text-theme-text sm:text-4xl sm:leading-tight">
            소속된 동아리가 없습니다. 동아리에 참여하거나 만들어보세요!
          </h1>
          <div className="grid w-full grid-cols-1 gap-3 sm:flex sm:w-auto sm:items-center sm:gap-8">
            <button
              type="button"
              onClick={() => navigate("/club/create")}
              className="ui-button ui-button-primary"
            >
              동아리 생성하기
            </button>
          </div>
        </section>
      </main>
    );
  }

  if (!selectedClub) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center bg-slate-50 px-4 dark:bg-theme-page sm:px-6">
        <section className="flex w-full max-w-xl flex-col items-start gap-6 py-10">
          <div>
            <h1 className="ui-page-title">
              접근할 수 없는 동아리입니다.
            </h1>
            <p className="mt-4 text-base leading-7 text-theme-muted">
              존재하지 않는 동아리이거나, 현재 계정으로 가입되어 있지 않은
              동아리입니다.
            </p>
          </div>

          <div className="grid w-full grid-cols-1 gap-3 sm:flex sm:w-auto sm:items-center">
            <button
              type="button"
              onClick={() => navigate(`/club/main/${clubs[0].clubId}`, { replace: true })}
              className="ui-button ui-button-primary"
            >
              내 동아리로 이동
            </button>
            <button
              type="button"
              onClick={() => navigate("/club/apply")}
              className="ui-button ui-button-secondary"
            >
              동아리 신청하기
            </button>
          </div>
        </section>
      </main>
    );
  }

  // 한 페이지의 최대 요소 개수
  const memberPerPage = 20;

  // 위에 있는 멤버 프리뷰
  const previewMembers = members.slice(0, 4);
  const previewMemberNames = members.slice(0, 2).map((member) => member.name).filter(Boolean);
  const hiddenMemberCount = members.length - previewMemberNames.length;

  // 전체 페이지 수 계산한 거
  const totalMemberPages = Math.ceil(members.length / memberPerPage);
  const safeTotalMemberPages = Math.max(totalMemberPages, 1);
  const safeCurrentMemberPage = Math.min(
    Math.max(currentMemberPage, 1),
    safeTotalMemberPages
  );

  const currentMembers = members.slice(
    (safeCurrentMemberPage - 1) * memberPerPage,
    safeCurrentMemberPage * memberPerPage,
  );

  // 현재 탭 기준으로 페이지 정보 결정 (피드랑 멤버)
  const safeTotalFeedPages = Math.max(totalFeedPages, 1);
  const safeCurrentFeedPage = Math.min(
    Math.max(currentFeedPage, 1),
    safeTotalFeedPages
  );
  const currentPage =
    activeTab === "feeds" ? safeCurrentFeedPage : safeCurrentMemberPage;
  const totalPages =
    activeTab === "feeds" ? safeTotalFeedPages : safeTotalMemberPages;
  const paginationPages = Array.from(
    { length: Math.min(totalPages, 5) },
    (_, index) => {
      const firstPage = Math.min(
        Math.max(currentPage - 2, 1),
        Math.max(totalPages - 4, 1)
      );
      return firstPage + index;
    }
  );

  const handlePrevPage = () => {
    if (activeTab === "feeds") {
      setCurrentFeedPage((prev) => Math.max(prev - 1, 1));
    } else {
      setCurrentMemberPage((prev) => Math.max(prev - 1, 1));
    }
  };

  const handleNextPage = () => {
    if (activeTab === "feeds") {
      setCurrentFeedPage((prev) => Math.min(prev + 1, safeTotalFeedPages));
    } else {
      setCurrentMemberPage((prev) => Math.min(prev + 1, safeTotalMemberPages));
    }
  };

  const handleSelectClub = (nextClubId) => {
    setOrderingClubId(null);
    setIsClubMenuOpen(false);
    setCurrentFeedPage(1);
    setCurrentMemberPage(1);
    navigate(`/club/main/${nextClubId}?tab=${activeTab}`);
  };

  const handlePresidentManageClick = () => {
    if (!isPresident) {
      alert("대표만 접근할 수 있습니다.");
      return;
    }

    navigate(`/club/president/${selectedClubId}`);
  };

  const handlePostCreateClick = () => {
    if (!canManageClub) {
      alert("대표 또는 운영진만 게시물을 작성할 수 있습니다.");
      return;
    }

    navigate(`/clubs/${selectedClubId}/posts/create`);
  };

  const handleTabChange = (nextTab) => {
    setOrderingClubId(null);
    setSearchParams({ tab: nextTab });
  };

  return (
    <main className="ui-page">
      <section className="ui-container ui-width-browse flex flex-col">
        <header className="flex flex-col gap-6">
          <div className="flex w-full flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative min-w-0" ref={clubMenuRef} onKeyDown={(event) => { if (event.key === "Escape" && isClubMenuOpen) { setIsClubMenuOpen(false); clubMenuRef.current?.querySelector("button")?.focus(); } }}>
              <button
                type="button"
                onClick={() => setIsClubMenuOpen((prev) => !prev)}
                className="flex min-h-11 max-w-full items-center gap-2 rounded-lg py-1 pr-2 text-left hover:bg-theme-hover"
                aria-expanded={isClubMenuOpen}
                aria-controls="club-switcher"
              >
                <h1 className="ui-page-title break-keep">
                  {selectedClub.clubName}
                </h1>
                <ChevronDown className={`h-5 w-5 shrink-0 text-slate-500 transition-transform dark:text-theme-muted ${isClubMenuOpen ? "rotate-180" : ""}`} />
              </button>

              {isClubMenuOpen && (
                <div
                  className="ui-menu absolute left-0 top-full z-30 mt-2 max-h-80 w-[min(18rem,calc(100vw-2rem))] overflow-y-auto py-2"
                  id="club-switcher"
                >
                  {clubs.map((club) => {
                    const isSelected = Number(club.clubId) === Number(selectedClubId);

                    return (
                      <button
                        key={club.clubId}
                        type="button"
                        onClick={() => handleSelectClub(club.clubId)}
                        className={`flex w-full flex-col px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-theme-hover ${
                          isSelected ? "bg-sky-50 dark:bg-theme-accent" : ""
                        }`}
                      >
                        <span
                          className={`text-sm font-bold ${
                            isSelected ? "text-theme-link" : "text-theme-text"
                          }`}
                        >
                          {club.clubName}
                        </span>
                        {club.category && (
                          <span className="mt-1 text-xs text-theme-muted">
                            {club.category}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-3">
              {isPresident && (
                <button
                  onClick={handlePresidentManageClick}
                  className="ui-button ui-button-secondary"
                >
                  <Settings className="h-4 w-4" aria-hidden="true" />
                  대표 관리
                </button>
              )}

              {canManageClub && (
                <button
                  onClick={handlePostCreateClick}
                  className="ui-button ui-button-primary"
                >
                  <FilePenLine className="h-4 w-4" aria-hidden="true" />
                  게시물 작성
                </button>
              )}
            </div>
          </div>

          <div className="flex min-w-0 items-center gap-3">
            <div className="flex items-center">
              {previewMembers.map((member, index) => {
                const profileImage = getMemberProfileImage(member);

                return (
                  <SafeImage
                    key={member.userId}
                    src={profileImage}
                    alt="멤버 프로필"
                    className={`h-8 w-8 rounded-full border-2 border-slate-50 dark:border-theme-border object-cover ${
                      index !== 0 ? "-ml-2" : ""
                    }`}
                    referrerPolicy="no-referrer"
                    fallback={
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-slate-50 dark:border-theme-border bg-slate-300 dark:bg-theme-disabled-bg text-xs font-bold text-slate-600 dark:text-theme-secondary ${
                          index !== 0 ? "-ml-2" : ""
                        }`}
                      >
                        {getMemberInitial(member.name)}
                      </div>
                    }
                  />
                );
              })}
            </div>

            <p className="min-w-0 text-sm leading-5 text-theme-muted [overflow-wrap:anywhere]">
              {previewMemberNames.join(", ")}
              {hiddenMemberCount > 0 && (
                <span> 외 {hiddenMemberCount}명</span>
              )}
            </p>
          </div>

          <ContentTabs idPrefix="club-tab" panelId="club-panel" label="동아리 페이지 메뉴" value={activeTab}
            items={[{ key: "feeds", label: "피드" }, { key: "members", label: "멤버" }, { key: "calendar", label: "캘린더" }]} onChange={handleTabChange} />
        </header>

        <div id="club-panel" role="tabpanel" aria-labelledby={`club-tab-${activeTab}`} tabIndex={0} className="min-w-0">
        {activeTab === "feeds" && canManageClub && !isOrderingPosts && (
          <div className="mt-4 flex justify-end sm:mt-5">
            <button type="button" onClick={() => setOrderingClubId(selectedClubId)}
              className="ui-button ui-button-secondary w-full sm:w-auto">
              게시물 순서 편집
            </button>
          </div>
        )}
        {isOrderingPosts ? (
          <ClubPostOrderEditor key={selectedClubId} clubId={selectedClubId}
            onClose={() => setOrderingClubId(null)}
            onSaved={() => { setCurrentFeedPage(1); setOrderingClubId(null); }} />
        ) : activeTab === "feeds" ? (
          <section className="grid min-w-0 grid-cols-1 gap-4 py-6 md:grid-cols-2 md:gap-6">
            {isPostsLoading ? (
              <p role="status" className="text-theme-secondary">게시글을 불러오는 중입니다...</p>
            ) : isPostsError ? (
              <InlineNotice type="error"><p>게시글을 불러오지 못했습니다.</p><Button variant="secondary" className="mt-3" onClick={() => refetchPosts()}>다시 시도</Button></InlineNotice>
            ) : feeds.length === 0 ? (
              <div className="flex min-h-48 items-center justify-center text-base text-theme-secondary md:col-span-2">
                아직 작성된 게시글이 없습니다.
              </div>
            ) : (
              feeds.map((feed) => {
                const writerId = getFeedWriterId(feed);
                const matchedMember =
                  writerId !== undefined && writerId !== null
                    ? membersById[String(writerId)]
                    : membersByName[feed.writerName];

                return (
                  <FeedCard
                    key={feed.postId}
                    id={feed.postId}
                    clubId={selectedClubId}
                    author={feed.writerName}
                    date={feed.createdAt}
                    profileImage={
                      getWriterProfileImage(feed) ??
                      getMemberProfileImage(matchedMember ?? {})
                    }
                    image={getImageUrl(feed.imageUrls?.[0])}
                    content={feed.content}
                    postType={feed.postType}
                  />
                );
              })
            )}
          </section>
        ) : activeTab === "members" ? (
          <section className="py-5 sm:py-7">
            {isMembersLoading ? (
              <p role="status" className="text-theme-secondary">멤버 정보를 불러오는 중입니다...</p>
            ) : isMembersError ? (
              <InlineNotice type="error"><p>멤버 정보를 불러오지 못했습니다.</p><Button variant="secondary" className="mt-3" onClick={() => refetchMembers()}>다시 시도</Button></InlineNotice>
            ) : members.length === 0 ? (
              <div className="flex min-h-48 items-center justify-center text-base text-theme-secondary">
                아직 표시할 멤버가 없습니다.
              </div>
            ) : (
              <ul aria-label="동아리 멤버" className="relative grid min-w-0 grid-cols-1 gap-x-8 md:grid-cols-2 before:pointer-events-none before:absolute before:inset-y-0 before:left-1/2 before:hidden before:w-0.5 before:-translate-x-1/2 before:bg-theme-border md:before:block">
              {currentMembers.map((member) => {
                const profileImage = getMemberProfileImage(member);

                return (
                  <li
                    key={member.userId}
                    className="flex min-h-16 min-w-0 items-center gap-4 border-b border-theme-border py-4"
                  >
                    <SafeImage
                      src={profileImage}
                      alt={`${member.name} 프로필`}
                      className="h-10 w-10 shrink-0 rounded-full object-cover"
                      referrerPolicy="no-referrer"
                      fallback={
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-300 dark:bg-theme-disabled-bg text-sm font-bold text-slate-600 dark:text-theme-secondary">
                          {getMemberInitial(member.name)}
                        </div>
                      }
                    />
                    <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
                      <div className="min-w-0">
                      <span className="text-sm font-bold text-theme-text [overflow-wrap:anywhere]">
                        {member.name}
                      </span>
                      </div>
                      <span className="shrink-0 rounded-full bg-theme-accent px-2 py-1 text-xs font-semibold leading-5 text-theme-link">
                        {roleMap[member.role] ?? member.role}
                      </span>
                    </div>
                  </li>
                );
              })}
              </ul>
            )}
          </section>
        ) : (
          <ClubCalendar clubId={selectedClubId} canManage={canManageClub} />
        )}

        </div>
        {/* 페이지 이동 섹션 */}
        {activeTab !== "calendar" && !isOrderingPosts && totalPages > 1 && <ListPagination label={activeTab === "feeds" ? "동아리 피드 페이지" : "동아리 멤버 페이지"}
          page={currentPage} totalPages={totalPages} pageNumbers={paginationPages}
          onChange={(page) => { if (page === currentPage - 1) handlePrevPage(); else if (page === currentPage + 1) handleNextPage(); else if (activeTab === "feeds") setCurrentFeedPage(page); else setCurrentMemberPage(page); }} />}
      </section>
    </main>
  );
}

const parseStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user"));
  } catch {
    localStorage.removeItem("user");
    return null;
  }
};
