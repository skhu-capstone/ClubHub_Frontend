import { createElement, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Mail,
  MapPin,
  Users,
} from "lucide-react";
import {
  getClubDetail,
  requestClubJoin,
  cancelClubJoin,
} from "../../services/clubService";
import useMyClubs from "../../hooks/useMyClubs";
import usePendingClubJoins from "../../hooks/usePendingClubJoins";
import PageContainer from "../../components/common/PageContainer";
import Button from "../../components/common/Button";
import InlineNotice from "../../components/common/InlineNotice";
import BrowseState from "../../components/common/BrowseState";
import { trackEvent } from "../../utils/analytics";

function InfoItem({ icon: Icon, label, value }) {
  return <dl className="min-w-0">
    <dt className="flex items-center gap-2 text-sm font-semibold leading-5 text-theme-secondary">{createElement(Icon, { className: "h-4 w-4 shrink-0", "aria-hidden": true })}{label}</dt>
    <dd className="mt-2 text-base leading-6 text-theme-text [overflow-wrap:anywhere]">{value || "정보 없음"}</dd>
  </dl>;
}

export default function ClubDetailPage() {
  const { clubId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [joinMessage, setJoinMessage] = useState("");
  const [hasImageError, setHasImageError] = useState(false);
  const numericClubId = Number(clubId);
  const {
    clubs: myClubs,
    isAuthenticated,
    isChecking: checkingMembership,
    hasError: membershipError,
    refetch: refetchMyClubs,
  } = useMyClubs();
  const {
    getJoinState,
    recordResult,
    isChecking: checkingJoins,
    hasError: joinsError,
    refetch: refetchJoins,
  } = usePendingClubJoins();
  const isChecking = checkingMembership || checkingJoins;
  const hasError = membershipError || joinsError;
  const joinState = getJoinState(
    numericClubId,
    myClubs.some((club) => Number(club.clubId) === numericClubId),
  );
  const isMember = joinState.joined;
  const isApplied = joinState.pending;
  const cannotJoin = joinState.blocked || isChecking || hasError;

  const {
    data: club,
    isLoading,
    isError,
    error: clubError,
    refetch,
  } = useQuery({
    queryKey: ["clubDetail", numericClubId],
    queryFn: () => getClubDetail(numericClubId),
    enabled: Number.isInteger(numericClubId) && numericClubId > 0,
  });

  const joinMutation = useMutation({
    mutationFn: () => requestClubJoin(numericClubId, joinMessage.trim()),

    onSuccess: async (result) => {
      trackEvent("club_join_requested");
      await recordResult(numericClubId, result.clubJoinStatus);
      queryClient.invalidateQueries({ queryKey: ["myClubs"] });
      queryClient.invalidateQueries({ queryKey: ["clubs"] });
      queryClient.invalidateQueries({
        queryKey: ["clubDetail", numericClubId],
      });
      alert("동아리 가입 신청이 완료되었습니다.");

      setJoinMessage("");

      navigate("/club/apply");
    },

    onError: (error) => {
      console.error(error);

      alert(
        error.response?.data?.message ||
          error.message ||
          "동아리 가입 신청에 실패했습니다.",
      );
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelClubJoin(numericClubId),
    onSuccess: async () => {
      // DELETE 응답의 PENDING은 취소 대상 상태일 수 있어 대기 상태로 다시 저장하지 않는다.
      await recordResult(numericClubId, null);
      queryClient.invalidateQueries({ queryKey: ["myClubs"] });
      queryClient.invalidateQueries({ queryKey: ["clubs"] });
      queryClient.invalidateQueries({
        queryKey: ["clubDetail", numericClubId],
      });
      alert("가입 신청이 취소되었습니다.");
    },
    onError: (error) => {
      alert(
        error.response?.data?.message ||
          error.message ||
          "가입 신청 취소에 실패했습니다.",
      );
    },
  });

  const handleJoin = () => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    if (cannotJoin || joinMutation.isPending || cancelMutation.isPending)
      return;
    if (!Number.isInteger(numericClubId) || numericClubId <= 0) {
      alert("잘못된 동아리 주소입니다.");
      return;
    }

    if (!joinMessage.trim()) {
      alert("가입 신청 메시지를 입력해주세요.");
      return;
    }

    joinMutation.mutate();
  };

  if (isLoading) return <PageContainer><BrowseState loading count={1} title="동아리 정보를 불러오는 중입니다." className="md:grid-cols-1 lg:grid-cols-1" /></PageContainer>;
  if (isError || !club) return <PageContainer>
    <BrowseState title={clubError?.response?.status === 404 ? "삭제된 동아리입니다." : "동아리 정보를 불러오지 못했습니다."} error="동아리 목록에서 다시 선택하거나 재시도해주세요." onRetry={() => refetch()} />
    <Button className="mt-4" variant="ghost" onClick={() => navigate(-1)}><ArrowLeft className="h-5 w-5" aria-hidden="true" />돌아가기</Button>
  </PageContainer>;

  return (
    <PageContainer>
      <Button variant="ghost" onClick={() => navigate(-1)} className="mb-6"><ArrowLeft className="h-5 w-5" aria-hidden="true" />동아리 목록으로</Button>
      <article className="flex min-w-0 flex-col gap-8 lg:gap-10">
        <header>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <h1 className="ui-page-title min-w-0">{club.clubName}</h1>
            <div className="flex flex-wrap items-center gap-3">
              {club.category && <span className="rounded-full bg-theme-accent px-3 py-1 text-xs font-semibold leading-5 text-theme-link">{club.category}</span>}
              <span className="inline-flex items-center gap-2 text-sm leading-5 text-theme-secondary tabular-nums"><Users className="h-4 w-4" aria-hidden="true" />{club.memberCount ?? 0}명</span>
            </div>
          </div>
          <p className="mt-3 text-base leading-6 text-theme-secondary">{club.shortDescription || "동아리 소개가 아직 등록되지 않았습니다."}</p>
        </header>
        {club.imageUrl && !hasImageError ? <img src={club.imageUrl} alt={`${club.clubName} 대표 이미지`} className="block h-auto w-full rounded-lg" onError={() => setHasImageError(true)} />
          : hasImageError && <InlineNotice>대표 이미지를 불러오지 못했습니다.</InlineNotice>}
        <section>
          <h2 className="ui-section-title">동아리 소개</h2>
          <p className="mt-4 whitespace-pre-wrap text-base leading-7 text-theme-secondary [overflow-wrap:anywhere]">{club.detailDescription || "상세 소개가 아직 등록되지 않았습니다."}</p>
        </section>
        <section aria-label="동아리 활동 정보" className="grid grid-cols-1 gap-6 border-y border-theme-border py-6 sm:grid-cols-3">
          <InfoItem icon={CalendarDays} label="정기 모임" value={club.regularMeetingTime} />
          <InfoItem icon={MapPin} label="활동 장소" value={club.activityLocation} />
          <InfoItem icon={Mail} label="연락처" value={club.contact} />
        </section>
        <section aria-labelledby="join-title">
          <h2 id="join-title" className="ui-section-title">동아리 가입 신청</h2>
          <p id="join-help" className="mt-2 text-sm leading-5 text-theme-muted">가입하고 싶은 이유나 간단한 자기소개를 작성해주세요.</p>
          <label htmlFor="join-message" className="ui-label mb-2 mt-6">가입 신청 메시지</label>
          <textarea id="join-message" value={joinMessage} onChange={(event) => setJoinMessage(event.target.value)} rows={5}
            placeholder="예) 웹 개발에 관심이 많고 동아리 프로젝트에 적극적으로 참여하고 싶습니다."
            disabled={cannotJoin || joinMutation.isPending} aria-describedby="join-help" className="ui-input resize-y" />
          {hasError && <InlineNotice className="mt-4" type="error"><p>소속 또는 가입 신청 상태를 확인하지 못했습니다.</p><Button className="mt-3" variant="secondary" onClick={() => { refetchMyClubs(); refetchJoins(); }}>다시 시도</Button></InlineNotice>}
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            {isApplied && !isMember && <Button variant="danger" size="form" pending={cancelMutation.isPending}
              disabled={isChecking || hasError || joinMutation.isPending}
              onClick={() => {
                if (isAuthenticated && !isChecking && !hasError && !cancelMutation.isPending && !joinMutation.isPending && window.confirm("가입 신청을 취소하시겠습니까?")) cancelMutation.mutate();
              }}>{cancelMutation.isPending ? "취소 중..." : "가입 신청 취소"}</Button>}
            <Button size="form" pending={joinMutation.isPending} disabled={cannotJoin || !joinMessage.trim() || cancelMutation.isPending} onClick={handleJoin} className="w-full sm:w-auto">
              {isMember ? "이미 소속된 동아리 입니다." : isApplied ? "신청 완료 · 승인 대기" : isChecking || hasError ? "소속 확인 중" : joinState.blocked ? "신청 불가" : joinMutation.isPending ? "신청 중..." : joinState.canReapply ? "다시 가입 신청하기" : "가입 신청하기"}
            </Button>
          </div>
        </section>
      </article>
    </PageContainer>
  );
}
