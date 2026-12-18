import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, Building2 } from "lucide-react";
import { getClubs } from "../../services/clubService";
import useMyClubs from "../../hooks/useMyClubs";
import usePendingClubJoins from "../../hooks/usePendingClubJoins";
import SafeImage from "../../components/common/SafeImage";
import PageContainer from "../../components/common/PageContainer";
import BrowseState from "../../components/common/BrowseState";
import InlineNotice from "../../components/common/InlineNotice";
import Button from "../../components/common/Button";

function ClubCard({ club, isMember, isApplied, canReapply, membershipUnavailable }) {
  const unavailable = isMember || membershipUnavailable;
  const Root = unavailable ? "article" : Link;
  const props = unavailable ? { "aria-disabled": true } : { to: `/club/apply/${club.id}` };
  return (
    <Root {...props} className="browse-card flex h-full flex-col gap-4">
      <SafeImage src={club.imageUrl} alt={`${club.clubName} 대표 이미지`} loading="lazy" className="aspect-[16/9] w-full rounded object-cover"
        fallback={<div className="flex aspect-[16/9] items-center justify-center gap-2 rounded bg-theme-subtle text-sm text-theme-secondary"><Building2 className="h-5 w-5" aria-hidden="true" />{club.imageUrl ? "이미지를 불러오지 못했습니다" : "등록된 이미지 없음"}</div>} />
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="browse-card-title min-w-0 flex-1">{club.clubName}</h2>
        {club.category && <span className="rounded-full bg-theme-accent px-2 text-xs font-semibold leading-5 text-theme-link">{club.category}</span>}
      </div>
      <p className="line-clamp-2 text-base leading-6 text-theme-secondary [overflow-wrap:anywhere]">{club.shortDescription || "동아리 소개가 아직 등록되지 않았습니다."}</p>
      <span className={`ui-button mt-auto w-full ${unavailable ? "bg-theme-disabled-bg text-theme-disabled" : "ui-button-primary"}`}>
        {isMember ? "이미 소속된 동아리 입니다." : isApplied ? "승인 대기 · 신청 관리" : membershipUnavailable ? "소속 확인 중" : canReapply ? "다시 신청하기" : "신청하기"}
        {!unavailable && <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />}
      </span>
    </Root>
  );
}

export default function ClubApplicationPage() {
  const { getJoinState, isChecking: checkingJoins, hasError: joinsError, refetch: refetchJoins } = usePendingClubJoins();
  const { clubs: myClubs, isChecking: checkingMembership, hasError: membershipError, refetch: refetchMyClubs } = useMyClubs();
  const isChecking = checkingMembership || checkingJoins;
  const hasError = membershipError || joinsError;
  const joinedClubIds = new Set(myClubs.map((club) => String(club.clubId)));
  const {
    data: clubData,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["clubs"],
    queryFn: () =>
      getClubs({
        page: 0,
        size: 100,
      }),
  });

  const clubs = clubData?.content ?? [];

  return (
    <PageContainer width="browse">
      <header className="mb-8 border-b border-theme-border pb-6">
        <h1 className="ui-page-title">동아리 신청</h1>
        <p className="mt-2 text-base leading-6 text-theme-secondary">관심 있는 동아리를 살펴보고 나에게 맞는 활동을 찾아보세요.</p>
      </header>
      {hasError && <InlineNotice type="error" className="mb-6"><p>소속 또는 가입 신청 상태를 확인하지 못했습니다.</p><Button className="mt-3" variant="secondary" onClick={() => { refetchMyClubs(); refetchJoins(); }}>다시 시도</Button></InlineNotice>}
      {isLoading ? <BrowseState loading title="동아리 목록을 불러오는 중입니다." />
        : isError ? <BrowseState title="동아리 목록을 불러오지 못했습니다." error="연결을 확인한 후 다시 시도해주세요." onRetry={() => refetch()} />
        : clubs.length === 0 ? <BrowseState title="현재 등록된 동아리가 없습니다." description="새로운 동아리가 등록되면 이곳에 표시됩니다." />
        : <>
          <p className="mb-4 text-sm leading-5 text-theme-muted tabular-nums">총 <span className="font-semibold text-theme-text">{clubData?.totalElements ?? clubs.length}</span>개의 동아리</p>
          <section aria-label="동아리 목록" className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
            {clubs.map((club) => {
              const state = getJoinState(club.id, joinedClubIds.has(String(club.id)));
              return <ClubCard key={club.id} club={club} isMember={state.joined} isApplied={state.pending} canReapply={state.canReapply} membershipUnavailable={isChecking || hasError} />;
            })}
          </section>
        </>}
    </PageContainer>
  );
}
