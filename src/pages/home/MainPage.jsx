import CoffeeChatCard from "../../components/card/CoffeeChatCard";
import CollaboCard from "../../components/card/CollaboCard";
import FeedCard from "../../components/card/FeedCard";
import { useQuery } from "@tanstack/react-query";
import { getMain } from "../../services/mainService";
import { useAuth } from "../../context/AuthContext";
import { createElement, useMemo } from "react";
import { Link } from "react-router-dom";
import { getProfileImageUrl } from "../../utils/imageUtils";
import { ArrowRight, Coffee, Handshake, Newspaper, RotateCw } from "lucide-react";
import PageContainer from "../../components/common/PageContainer";
import Button from "../../components/common/Button";
import InlineNotice from "../../components/common/InlineNotice";

const getRandomSortValue = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return String(Date.now());
};

const isOpenCollaboration = (collabo) => {
  const dDayText = String(
    collabo.ddayText ?? collabo.dDayText ?? collabo.dDay ?? collabo.dday ?? ""
  ).trim();

  if (dDayText.includes("마감")) return false;
  if (/D\s*\+\s*\d+/i.test(dDayText)) return false;

  const deadline = collabo.deadline ?? collabo.endDate ?? collabo.endAt;
  if (!deadline) return true;

  const deadlineDate = new Date(deadline);
  if (Number.isNaN(deadlineDate.getTime())) return true;

  deadlineDate.setHours(23, 59, 59, 999);
  return deadlineDate >= new Date();
};

const getFeedClubId = (feed) => {
  return [
    feed.clubId,
    feed.clubID,
    feed.club_id,
    feed.club?.clubId,
    feed.club?.clubID,
    feed.club?.club_id,
    feed.club?.id,
    feed.clubInfo?.clubId,
    feed.clubInfo?.id,
  ].find((id) => id !== undefined && id !== null && String(id).trim() !== "");
};

export default function MainPage() {
  const { user } = useAuth();
  const currentUserId = user?.userId ?? user?.id;

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["main"],
    queryFn: getMain,
  });

  const collaborations = useMemo(() => {
    const clubCollaborations = data?.clubCollaborations ?? [];
    const projectRecruitments = data?.projectRecruitments ?? [];

    const openCollaborations = [
      ...clubCollaborations.map((collabo) => ({ ...collabo, type: "club" })),
      ...projectRecruitments.map((project) => ({
        ...project,
        type: "project",
      })),
    ].filter(isOpenCollaboration);

    return openCollaborations
      .map((collabo) => ({
        ...collabo,
        sortValue: getRandomSortValue(),
      }))
      .sort((a, b) => a.sortValue.localeCompare(b.sortValue));
  }, [data?.clubCollaborations, data?.projectRecruitments]);

  const coffeeChats = useMemo(
    () =>
      (data?.recommendedCoffeeChats ?? [])
        .filter((coffeeChat) => String(coffeeChat.userId) !== String(currentUserId))
        .map((coffeeChat) => ({
          ...coffeeChat,
          sortValue: getRandomSortValue(),
        }))
        .sort((a, b) => a.sortValue.localeCompare(b.sortValue))
        .slice(0, 3),
    [data?.recommendedCoffeeChats, currentUserId]
  );

  const visibleCollaborations = useMemo(
    () => collaborations.slice(0, 6),
    [collaborations]
  );

  const feeds = useMemo(
    () => (data?.clubFeeds ?? []).slice(0, 4),
    [data?.clubFeeds]
  );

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

  // 메인 협업 목록에는 동아리 협업 글과 프로젝트 모집 글이 섞여 들어올 수 있음
  const getCollaborationType = (collabo) => {
    if (collabo.type === "project" || collabo.type === "PROJECT") return "project";
    if (collabo.type === "club" || collabo.type === "CLUB") return "club";
    return collabo.projectRecruitmentId ? "project" : "club";
  };

  // 글 타입에 따라 사용하는 상세 조회 id가 다름
  const getCollaborationId = (collabo) => (
    collabo.projectRecruitmentId ?? collabo.collabId
  );

  return (
    <PageContainer width="browse">
      <div className="flex min-w-0 flex-col gap-8 lg:gap-10">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-theme-border pb-6">
          <div>
            <h1 className="ui-page-title">클럽허브</h1>
            <p className="mt-2 text-base leading-6 text-theme-secondary">동아리 활동부터 협업까지, 함께할 사람을 만나보세요.</p>
          </div>
          <Link to="/club/apply" className="ui-button ui-button-secondary">
            동아리 둘러보기<ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </header>

        {isError && !data ? (
          <div className="flex flex-col items-start gap-4 py-8" role="alert">
            <h2 className="text-xl font-bold text-theme-text">메인 정보를 불러오지 못했습니다.</h2>
            <p className="text-base text-theme-secondary">연결을 확인한 후 다시 시도해주세요.</p>
            <Button onClick={() => refetch()} pending={isFetching}>
              <RotateCw className="h-4 w-4" aria-hidden="true" />{isFetching ? "불러오는 중..." : "다시 시도"}
            </Button>
            <Link to="/cooperation" className="inline-flex min-h-11 items-center text-sm font-semibold text-theme-link underline underline-offset-4">협업·모집 목록 보기</Link>
          </div>
        ) : (
          <div className="flex min-w-0 flex-col gap-8 lg:gap-10" aria-busy={isFetching}>
            {isError && <InlineNotice type="error"><p>최신 정보를 불러오지 못했습니다. 이전 정보를 표시합니다.</p><Button variant="secondary" className="mt-3" onClick={() => refetch()} pending={isFetching}>다시 시도</Button></InlineNotice>}
            {isLoading && <p className="sr-only" role="status">활동과 추천 정보를 불러오는 중입니다.</p>}
            <section aria-labelledby="home-coffee" className="flex min-w-0 flex-col gap-4 lg:gap-6">
              <SectionHeading id="home-coffee" icon={Coffee} title="추천 커피챗" description="새로운 관심사를 나눌 멤버를 만나보세요." to="/coffee-chat/user-list" />
              {isLoading ? <SectionSkeleton count={3} /> : coffeeChats.length > 0 ? (
                <div className={CARD_LIST}>
                  {coffeeChats.map((coffeeChat) => (
                    <CoffeeChatCard key={coffeeChat.coffeeChatProfileId ?? coffeeChat.userId} compact
                      id={coffeeChat.userId} name={coffeeChat.name} profileImage={coffeeChat}
                      interestTopics={coffeeChat.interestTopics} meetingType={coffeeChat.meetingType}
                      headline={coffeeChat.headline ?? coffeeChat.coffeeChatProfile?.headline} />
                  ))}
                </div>
              ) : <EmptySection text="추천 커피챗이 없습니다." to="/coffee-chat/user-list" action="커피챗 멤버 찾아보기" />}
            </section>

            <section aria-labelledby="home-collaboration" className="flex min-w-0 flex-col gap-4 border-t border-theme-border pt-8 lg:gap-6 lg:pt-10">
              <SectionHeading id="home-collaboration" icon={Handshake} title="협업 및 모집" description="진행 중인 프로젝트와 동아리 협업을 찾아보세요." to="/cooperation" />
              {isLoading ? <SectionSkeleton count={3} /> : visibleCollaborations.length > 0 ? (
                <div className={CARD_LIST}>
                  {visibleCollaborations.map((collabo) => {
                    const type = getCollaborationType(collabo);
                    const id = getCollaborationId(collabo);
                    return <CollaboCard key={`${type}-${id}`} compact id={id} type={type}
                      title={collabo.title} author={collabo.clubName ?? collabo.writerName ?? "프로젝트 모집"}
                      content={collabo.content} deadline={collabo.deadline ?? collabo.endDate ?? collabo.endAt} dDay={collabo.ddayText ?? collabo.dDayText ?? collabo.dDay ?? collabo.dday} />;
                  })}
                </div>
              ) : <EmptySection text="표시할 협업·모집 글이 없습니다." to="/cooperation" action="모집 목록 살펴보기" />}
            </section>

            <section aria-labelledby="home-feeds" className="flex min-w-0 flex-col gap-4 border-t border-theme-border pt-8 lg:gap-6 lg:pt-10">
              <SectionHeading id="home-feeds" icon={Newspaper} title="동아리 피드" description="동아리에서 전하는 새로운 활동 소식을 확인하세요." to="/club/post" />
              {isLoading ? <SectionSkeleton count={4} feeds /> : feeds.length > 0 ? (
                <div className={FEED_LIST}>
                  {feeds.map((feed) => <FeedCard key={feed.postId} compact id={feed.postId}
                    clubId={getFeedClubId(feed)} author={feed.writerName} date={feed.createdAt}
                    profileImage={getWriterProfileImage(feed)} postType={feed.postType} image={feed.imageUrls?.[0]} content={feed.content} />)}
                </div>
              ) : <EmptySection text="표시할 동아리 피드가 없습니다." to="/club/apply" action="동아리 둘러보기" />}
            </section>
          </div>
        )}
      </div>
    </PageContainer>
  );
}

const CARD_LIST = "grid min-w-0 auto-cols-[88%] grid-flow-col snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-2 [&>*]:min-w-0 [&>*]:snap-start md:auto-cols-auto md:grid-flow-row md:grid-cols-2 md:gap-6 md:overflow-visible lg:grid-cols-3";
const FEED_LIST = CARD_LIST.replace("lg:grid-cols-3", "lg:grid-cols-2");

function SectionHeading({ id, icon, title, description, to }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
      <div className="min-w-0 flex-1">
        <h2 id={id} className="flex items-center gap-2 text-xl font-bold leading-7 text-theme-text lg:text-2xl lg:leading-8">
          {createElement(icon, { className: "h-5 w-5 shrink-0 text-theme-link", "aria-hidden": true })}{title}
        </h2>
        <p className="mt-2 text-sm leading-5 text-theme-muted">{description}</p>
      </div>
      <Link to={to} aria-label={`${title} 전체 보기`} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md text-sm font-semibold text-theme-link hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-theme-primary">
        전체 보기<ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

function EmptySection({ text, to, action }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-y border-dashed border-theme-border py-6">
      <p className="text-base text-theme-secondary">{text}</p>
      <Link to={to} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-theme-link underline underline-offset-4">
        {action}<ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

function SectionSkeleton({ count, feeds = false }) {
  return (
    <div className={feeds ? FEED_LIST : CARD_LIST} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="h-44 rounded-lg border border-theme-border bg-theme-surface motion-safe:animate-pulse" />
      ))}
    </div>
  );
}
