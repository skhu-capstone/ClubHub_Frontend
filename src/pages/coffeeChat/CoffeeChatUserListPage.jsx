import { useEffect, useRef, useState } from "react";
import CoffeeChatListCard from "../../components/card/CoffeeChatListCard";
import { useQuery } from "@tanstack/react-query";
import { getCoffeeChatUserList } from "../../services/coffeeChatProfileService";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import PageContainer from "../../components/common/PageContainer";
import SearchField from "../../components/common/SearchField";
import BrowseState from "../../components/common/BrowseState";
import ListPagination from "../../components/common/ListPagination";
import Button from "../../components/common/Button";

export default function CoffeeChatUserListPage() {
  const [page, setPage] = useState(1); // 페이지
  const [keyword, setKeyword] = useState(""); // 검색
  const [inputKeyword, setInputKeyword] = useState(""); // 입력창
  const navigate = useNavigate(); // 라우터
  const { user: authUser, loading: authLoading } = useAuth();
  const accessToken = localStorage.getItem("accessToken");
  const isAuthenticated = !!authUser && !!accessToken;
  const currentUserId = Number(authUser?.userId ?? authUser?.id);
  const listTopRef = useRef(null);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate("/login", { replace: true });
    }
  }, [authLoading, isAuthenticated, navigate]);

  const handleSearch = () => {
    setKeyword(inputKeyword);
    setPage(1);
  };

  const handleResetSearch = () => {
    setInputKeyword("");
    setKeyword("");
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    setPage(nextPage);
    window.requestAnimationFrame(() => {
      listTopRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    });
  };

  const handleProfileClick = (userId) => {
    const targetUserId = Number(userId);

    if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
      return;
    }

    navigate(`/coffee-chat/profile/${targetUserId}`);
  };

  const { data, isLoading, isFetching, isError, refetch } = useQuery({
    queryKey: ["coffeeChatProfiles", keyword, page],
    queryFn: () => getCoffeeChatUserList({
      keyword,
      page: page - 1,
      size: 10,
    }),
    enabled: isAuthenticated,
  })

  const users = (data?.content ?? []).filter(
    (user) => Number(user.userId) !== currentUserId,
  );
  const totalPage = data?.totalPages ?? 0;
  const pageNumbers = Array.from({ length: totalPage }, (_, index) => index + 1)
    .filter(
      (pageNumber) =>
        pageNumber === 1 ||
        pageNumber === totalPage ||
        Math.abs(pageNumber - page) <= 1,
    );

  return (
    <PageContainer width="browse">
      <header ref={listTopRef} className="mb-8 flex scroll-mt-24 flex-col gap-6 border-b border-theme-border pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="ui-page-title">Coffee Chat User List</h1>
          <p className="mt-2 text-base leading-6 text-theme-secondary">관심사가 맞는 학우를 찾아 커피챗을 시작해보세요.</p>
        </div>
        <SearchField className="w-full lg:max-w-md" value={inputKeyword} onChange={setInputKeyword} onSubmit={handleSearch} onReset={handleResetSearch} canReset={Boolean(inputKeyword || keyword)} pending={isFetching} label="이름, 관심 분야 검색" />
      </header>
      {(authLoading || isLoading) ? <BrowseState loading title="커피챗 사용자를 불러오는 중입니다." className="md:grid-cols-2 lg:grid-cols-3" count={6} />
        : isError ? <BrowseState error="연결을 확인한 후 다시 시도해주세요." title="커피챗 목록을 불러오지 못했습니다." onRetry={() => refetch()} pending={isFetching} />
        : users.length === 0 ? <BrowseState title={keyword ? "검색 결과가 없습니다." : "표시할 커피챗 사용자가 없습니다."} description={keyword ? "다른 이름이나 관심 분야로 검색해보세요." : "공개된 프로필이 등록되면 이곳에 표시됩니다."} action={keyword ? <Button variant="ghost" onClick={handleResetSearch}>검색 초기화</Button> : undefined} />
        : <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6 lg:grid-cols-3" aria-busy={isFetching}>
          {users.map((user) => <CoffeeChatListCard key={user.coffeeChatProfileId} name={user.name} headline={user.headline} interest={user.interestTopics} clubs={user.clubs} image={user}
            to={`/coffee-chat/profile/${Number(user.userId)}`}
            disabled={!Number.isInteger(Number(user.userId)) || Number(user.userId) <= 0}
            onClick={() => handleProfileClick(user.userId)} />)}
        </div>}
      {!isLoading && !isError && totalPage > 0 && <ListPagination label="커피챗 사용자 페이지" page={page} totalPages={totalPage} pageNumbers={pageNumbers} pending={isFetching} onChange={handlePageChange} />}
    </PageContainer>
  );
}
