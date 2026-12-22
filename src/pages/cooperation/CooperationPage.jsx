import { useState, useEffect, useCallback, useRef, useSyncExternalStore } from "react";
import AccessibleDialog from "../../components/common/AccessibleDialog";
import EditInputLabel from "../../components/card/EditInputLabel";
import FormFeedback from "../../components/common/FormFeedback";
import ImageFilePicker from "../../components/common/ImageFilePicker";
import { uploadProjectRecruitmentImage, uploadClubCollaborationImage } from "../../services/recruitmentService";
import {
  Plus,
  X,
} from "lucide-react";
import PageContainer from "../../components/common/PageContainer";
import Button from "../../components/common/Button";
import BrowseState from "../../components/common/BrowseState";
import InlineNotice from "../../components/common/InlineNotice";
import SearchField from "../../components/common/SearchField";
import ListPagination from "../../components/common/ListPagination";
import CollaboCard from "../../components/card/CollaboCard";
import { useNavigate, useLocation } from "react-router-dom";
import useMyClubs from "../../hooks/useMyClubs";
import { useAuth } from "../../context/AuthContext";
import { trackEvent } from "../../utils/analytics";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

function authHeader() {
  const token = localStorage.getItem("accessToken");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// ─── 협업 모집 모달 ───────────────────────────────────────────────────────────
function CreateClubCollabModal({ onClose: closeModal, onSuccess }) {
  const [imageFile, setImageFile] = useState(null);
  const [createdPost, setCreatedPost] = useState(null);
  const submitting = useRef(false);
  const onClose = () => {
    if (submitting.current) return;
    if (createdPost) onSuccess(createdPost);
    else closeModal();
  };
  const { clubs, isAuthenticated, isChecking, hasError, refetch } = useMyClubs();
  const [form, setForm] = useState({
    clubId: "",
    title: "",
    contestName: "",
    contestDate: "",
    content: "",
    deadline: "",
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const selectedClubId = form.clubId || (clubs.length === 1 ? String(clubs[0].clubId) : "");
  const selectedClub = clubs.find((club) => String(club.clubId) === selectedClubId);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  function setField(key, val) {
    setForm((f) => ({ ...f, [key]: val }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setApiError("");
  }

  function validate() {
    const e = {};
    if (!selectedClub) e.clubId = "소속 동아리를 선택해주세요.";
    if (!form.title.trim()) e.title = "제목을 입력해주세요.";
    if (!form.contestName.trim()) e.contestName = "대회명을 입력해주세요.";
    if (!form.contestDate) e.contestDate = "대회 날짜를 선택해주세요.";
    if (!form.content.trim()) e.content = "내용을 입력해주세요.";
    if (!form.deadline) e.deadline = "마감일을 선택해주세요.";
    return e;
  }

  async function handleSubmit() {
    if (submitting.current || !isAuthenticated || (!createdPost && (isChecking || hasError))) return;
    const e = createdPost ? {} : validate();
    if (Object.keys(e).length) {
      setErrors(e);
      return;
    }

    const payload = {
      clubId: selectedClub?.clubId,
      title: form.title.trim(),
      contestName: form.contestName.trim(),
      contestDate: form.contestDate,
      content: form.content.trim(),
      deadline: form.deadline,
    };

    submitting.current = true;
    setLoading(true);
    setApiError("");
    let savedPost = createdPost;
    try {
      if (!savedPost) {
        const res = await fetch(`${API_BASE_URL}/api/club-collaborations`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeader() },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || "등록에 실패했습니다.");
        savedPost = data.data;
        setCreatedPost(savedPost);
        trackEvent("recruitment_created", { recruitment_type: "club" });
      }
      if (imageFile) {
        if (!savedPost?.collabId) throw new Error("모집글 번호를 확인할 수 없습니다. 목록에서 확인해주세요.");
        await uploadClubCollaborationImage(savedPost.collabId, imageFile);
      }
      onSuccess(savedPost);
    } catch (error) {
      setApiError(savedPost
        ? `모집글은 등록되었지만 사진 업로드를 완료하지 못했습니다. ${error.message} 사진 업로드를 다시 시도하거나 목록으로 이동해주세요.`
        : error.message || "네트워크 오류가 발생했습니다. 다시 시도해주세요.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  const requestClose = () => {
    if (submitting.current) return;
    if (!createdPost && (imageFile || Object.values(form).some((value) => String(value).trim())) && !window.confirm("작성 중인 내용을 취소하시겠습니까? 입력한 내용은 저장되지 않습니다.")) return;
    onClose();
  };
  useEffect(() => {
    const key = Object.keys(errors).find((field) => errors[field]);
    if (key) document.getElementById(`club-collab-${key}`)?.focus();
  }, [errors]);

  return (
    <AccessibleDialog className="flex items-center justify-center" labelledBy="club-collab-heading" onClose={requestClose} isPending={loading} initialFocus="#club-collab-clubId">
      <form className="flex min-w-0 flex-col" onSubmit={(event) => { event.preventDefault(); handleSubmit(); }} aria-busy={loading}>
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-theme-border p-4 lg:p-6">
          <div>
            <h2 id="club-collab-heading" className="ui-section-title">새 협업 모집하기</h2>
            <p className="mt-2 text-sm leading-5 text-theme-muted">동아리 협업 팀원을 모집해보세요</p>
          </div>
          <Button variant="ghost" size="icon" onClick={requestClose} disabled={loading} aria-label="작성 취소" title="작성 취소"><X className="h-5 w-5" aria-hidden="true" /></Button>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-4 lg:p-6">
          <FormFeedback message={apiError} className="mb-6" />
          <fieldset disabled={loading || !!createdPost} className="flex min-w-0 flex-col gap-6">
            <legend className="sr-only">모집 정보 입력</legend>
            <div className="flex min-w-0 flex-col gap-2">
              <label htmlFor="club-collab-clubId" className="ui-label">소속 동아리</label>
              <select id="club-collab-clubId" value={selectedClubId} onChange={(event) => setField("clubId", event.target.value)}
                disabled={loading || isChecking || hasError || clubs.length === 0 || !!createdPost}
                className="ui-input" aria-required="true" aria-invalid={!!errors.clubId} aria-describedby={errors.clubId ? "club-collab-club-error" : undefined}>
                <option value="">{isChecking ? "소속 동아리 불러오는 중..." : "동아리를 선택해주세요"}</option>
                {clubs.map((club) => <option key={club.clubId} value={String(club.clubId)}>{club.clubName}</option>)}
              </select>
              {errors.clubId && <p id="club-collab-club-error" className="text-sm text-theme-danger-foreground">{errors.clubId}</p>}
            </div>
          <EditInputLabel id="club-collab-title" label="제목" value={form.title} onChange={(event) => setField("title", event.target.value)} placeholder="예) 간지톤 같이 나갈 기획자 구해요" maxLength={100} disabled={loading || !!createdPost} error={errors.title} aria-required={true} />
          <EditInputLabel id="club-collab-contestName" label="대회명" value={form.contestName} onChange={(event) => setField("contestName", event.target.value)} placeholder="예) 간지톤" disabled={loading || !!createdPost} error={errors.contestName} aria-required={true} />
          <EditInputLabel id="club-collab-contestDate" label="대회 날짜" value={form.contestDate} onChange={(event) => setField("contestDate", event.target.value)} type="date" min={today} disabled={loading || !!createdPost} error={errors.contestDate} aria-required={true} />
          <EditInputLabel id="club-collab-deadline" label="마감일" value={form.deadline} onChange={(event) => setField("deadline", event.target.value)} type="date" min={today} disabled={loading || !!createdPost} error={errors.deadline} aria-required={true} />
          <EditInputLabel id="club-collab-content" label="내용" value={form.content} onChange={(event) => setField("content", event.target.value)} placeholder="모집 내용, 우대 조건 등을 자유롭게 작성해주세요" textarea rows={6} disabled={loading || !!createdPost} error={errors.content} aria-required={true} />
          </fieldset>
          {!isAuthenticated && <InlineNotice type="warning" className="mt-6">로그인 후 모집글을 등록해주세요.</InlineNotice>}
          {isAuthenticated && !isChecking && !hasError && clubs.length === 0 && <p className="mt-6 text-sm leading-5 text-theme-muted">소속된 동아리가 있어야 협업 모집을 등록할 수 있습니다.</p>}
          {hasError && <InlineNotice type="error" className="mt-6"><p>소속 동아리를 불러오지 못했습니다.</p><Button variant="secondary" className="mt-3" onClick={() => refetch()}>다시 시도</Button></InlineNotice>}
          <div className="mt-6"><ImageFilePicker file={imageFile} onChange={setImageFile} disabled={loading} /></div>
          {createdPost && <InlineNotice className="mt-6">모집글은 이미 등록되었습니다. 사진 업로드를 재시도하거나 목록으로 이동할 수 있습니다.</InlineNotice>}
        </div>
        <footer className="grid shrink-0 grid-cols-2 gap-3 border-t border-theme-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex sm:justify-end lg:p-6">
          <Button variant="secondary" onClick={requestClose} disabled={loading}>취소</Button>
          <Button type="submit" pending={loading} disabled={!isAuthenticated || (!createdPost && (isChecking || hasError || !selectedClub))}>
            {loading ? "등록 중..." : createdPost ? (imageFile ? "사진 업로드 재시도" : "완료") : "모집 등록"}
          </Button>
        </footer>
      </form>
    </AccessibleDialog>
  );
}

// ─── 프로젝트 모집 모달 ───────────────────────────────────────────────────────
function CreateProjectModal({ onClose: closeModal, onSuccess }) {
  const [imageFile, setImageFile] = useState(null);
  const [createdPost, setCreatedPost] = useState(null);
  const submitting = useRef(false);
  const onClose = () => {
    if (submitting.current) return;
    if (createdPost) onSuccess(createdPost);
    else closeModal();
  };
  const [form, setForm] = useState({
    title: "",
    writerStack: "",
    positions: "",
    content: "",
    deadline: "",
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState("");

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  function setField(key, val) {
    setForm((f) => ({ ...f, [key]: val }));
    setErrors((e) => ({ ...e, [key]: undefined }));
    setApiError("");
  }

  function validate() {
    const e = {};
    if (!form.title.trim()) e.title = "제목을 입력해주세요.";
    if (!form.content.trim()) e.content = "내용을 입력해주세요.";
    if (!form.deadline) e.deadline = "마감일을 선택해주세요.";
    return e;
  }

  async function handleSubmit() {
    const e = validate();
    if (Object.keys(e).length) {
      setErrors(e);
      return;
    }

    if (submitting.current) return;
    submitting.current = true;
    const payload = {
      title: form.title.trim(),
      writerStack: form.writerStack.trim() || undefined,
      positions: form.positions.trim() || undefined,
      content: form.content.trim(),
      deadline: form.deadline,
    };

    setLoading(true);
    setApiError("");
    let savedPost = createdPost;
    try {
      if (!savedPost) {
        const res = await fetch(`${API_BASE_URL}/api/project-recruitments`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...authHeader() },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || "등록에 실패했습니다.");
        savedPost = data.data;
        setCreatedPost(savedPost);
        trackEvent("recruitment_created", { recruitment_type: "project" });
      }
      if (imageFile) {
        if (!savedPost?.projectRecruitmentId) throw new Error("모집글 번호를 확인할 수 없습니다. 목록에서 확인해주세요.");
        await uploadProjectRecruitmentImage(savedPost.projectRecruitmentId, imageFile);
      }
      onSuccess(savedPost);
    } catch (error) {
      setApiError(savedPost
        ? `모집글은 등록되었지만 사진 업로드를 완료하지 못했습니다. ${error.message} 사진 업로드를 다시 시도하거나 목록으로 이동해주세요.`
        : error.message || "네트워크 오류가 발생했습니다. 다시 시도해주세요.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  const requestClose = () => {
    if (submitting.current) return;
    if (!createdPost && (imageFile || Object.values(form).some((value) => String(value).trim())) && !window.confirm("작성 중인 내용을 취소하시겠습니까? 입력한 내용은 저장되지 않습니다.")) return;
    onClose();
  };
  useEffect(() => {
    const key = Object.keys(errors).find((field) => errors[field]);
    if (key) document.getElementById(`project-recruitment-${key}`)?.focus();
  }, [errors]);

  return (
    <AccessibleDialog className="flex items-center justify-center" labelledBy="project-recruitment-heading" onClose={requestClose} isPending={loading} initialFocus="#project-recruitment-title">
      <form className="flex min-w-0 flex-col" onSubmit={(event) => { event.preventDefault(); handleSubmit(); }} aria-busy={loading}>
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-theme-border p-4 lg:p-6">
          <div>
            <h2 id="project-recruitment-heading" className="ui-section-title">새 팀원 모집하기</h2>
            <p className="mt-2 text-sm leading-5 text-theme-muted">프로젝트 팀원을 모집해보세요</p>
          </div>
          <Button variant="ghost" size="icon" onClick={requestClose} disabled={loading} aria-label="작성 취소" title="작성 취소"><X className="h-5 w-5" aria-hidden="true" /></Button>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-4 lg:p-6">
          <FormFeedback message={apiError} className="mb-6" />
          <fieldset disabled={loading || !!createdPost} className="flex min-w-0 flex-col gap-6">
            <legend className="sr-only">모집 정보 입력</legend>
          <EditInputLabel id="project-recruitment-title" label="제목" value={form.title} onChange={(event) => setField("title", event.target.value)} placeholder="예) 포폴용 앱 프로젝트 같이하실분" maxLength={100} disabled={loading || !!createdPost} error={errors.title} aria-required={true} />
          <EditInputLabel id="project-recruitment-writerStack" label="내 스택/분야 (선택)" value={form.writerStack} onChange={(event) => setField("writerStack", event.target.value)} placeholder="예) 백엔드, 프론트엔드, 디자인" disabled={loading || !!createdPost} error={errors.writerStack} aria-required={false} />
          <EditInputLabel id="project-recruitment-positions" label="모집 포지션 (선택)" value={form.positions} onChange={(event) => setField("positions", event.target.value)} placeholder="예) 프론트 2명, 백엔드 1명" disabled={loading || !!createdPost} error={errors.positions} aria-required={false} />
          <EditInputLabel id="project-recruitment-deadline" label="마감일" value={form.deadline} onChange={(event) => setField("deadline", event.target.value)} type="date" min={today} disabled={loading || !!createdPost} error={errors.deadline} aria-required={true} />
          <EditInputLabel id="project-recruitment-content" label="내용" value={form.content} onChange={(event) => setField("content", event.target.value)} placeholder="어떤 프로젝트인지, 어떤 팀원을 원하는지 자유롭게 작성해주세요" textarea rows={6} disabled={loading || !!createdPost} error={errors.content} aria-required={true} />
          </fieldset>
          <div className="mt-6"><ImageFilePicker file={imageFile} onChange={setImageFile} disabled={loading} /></div>
          {createdPost && <InlineNotice className="mt-6">모집글은 이미 등록되었습니다. 사진 업로드를 재시도하거나 목록으로 이동할 수 있습니다.</InlineNotice>}
        </div>
        <footer className="grid shrink-0 grid-cols-2 gap-3 border-t border-theme-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex sm:justify-end lg:p-6">
          <Button variant="secondary" onClick={requestClose} disabled={loading}>취소</Button>
          <Button type="submit" pending={loading}>
            {loading ? "등록 중..." : createdPost ? (imageFile ? "사진 업로드 재시도" : "완료") : "모집 등록"}
          </Button>
        </footer>
      </form>
    </AccessibleDialog>
  );
}

// ─── 메인 ─────────────────────────────────────────────────────────────────────
const tablet = globalThis.matchMedia?.("(min-width: 48rem)");
const desktop = globalThis.matchMedia?.("(min-width: 64rem)");

function subscribeToWidth(update) {
  tablet?.addEventListener("change", update);
  desktop?.addEventListener("change", update);
  return () => {
    tablet?.removeEventListener("change", update);
    desktop?.removeEventListener("change", update);
  };
}

function getPageSize() {
  return desktop?.matches ? 6 : tablet?.matches ? 4 : 2;
}

export default function CooperationPage() {
  const pageSize = useSyncExternalStore(subscribeToWidth, getPageSize, () => 6);
  const location = useLocation();
  const [tab, setTab] = useState(location.state?.tab === "project" ? "project" : "club");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [showClubModal, setShowClubModal] = useState(false);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const navigate = useNavigate();
  const { user: authUser } = useAuth();
  const isAuthenticated = !!authUser && !!localStorage.getItem("accessToken");

  const [clubPosts, setClubPosts] = useState([]);
  const [clubLoading, setClubLoading] = useState(false);
  const [clubError, setClubError] = useState("");

  const [projectPosts, setProjectPosts] = useState([]);
  const [projectLoading, setProjectLoading] = useState(false);
  const [projectError, setProjectError] = useState("");

  const isClub = tab === "club";
  const [paging, setPaging] = useState({ club: { page: 0, next: false }, project: { page: 0, next: false } });
  const requests = useRef({ club: 0, project: 0 });

  const fetchPosts = useCallback(async (type, keyword = "", page = 0) => {
    const club = type === "club";
    const setLoading = club ? setClubLoading : setProjectLoading;
    const setError = club ? setClubError : setProjectError;
    const setPosts = club ? setClubPosts : setProjectPosts;
    const request = ++requests.current[type];
    setPaging((previous) => ({ ...previous, [type]: { ...previous[type], page } }));
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ page, size: pageSize });
      if (keyword) params.set("keyword", keyword);
      const res = await fetch(`${API_BASE_URL}/api/${club ? "club-collaborations" : "project-recruitments"}?${params}`, { headers: authHeader() });
      const data = await res.json();
      if (!res.ok || !data.success || !Array.isArray(data.data?.content)) {
        throw new Error(data.message || "목록을 불러오지 못했습니다.");
      }
      if (request !== requests.current[type]) return;
      const result = data.data;
      const total = Number.isInteger(result.totalPages) && result.totalPages >= 0 ? result.totalPages : null;
      const next = total !== null ? page + 1 < total
        : typeof result.last === "boolean" ? !result.last
        : result.content.length >= pageSize;
      setPosts(result.content);
      setPaging((previous) => ({ ...previous, [type]: { page, next, total } }));
    } catch (error) {
      if (request === requests.current[type]) setError(error.message || "네트워크 오류가 발생했습니다.");
    } finally {
      if (request === requests.current[type]) setLoading(false);
    }
  }, [pageSize]);

  const fetchClubPosts = useCallback((keyword = "", page = 0) => fetchPosts("club", keyword, page), [fetchPosts]);
  const fetchProjectPosts = useCallback((keyword = "", page = 0) => fetchPosts("project", keyword, page), [fetchPosts]);

  useEffect(() => {
    const counters = requests.current;
    fetchPosts(tab, search);
    return () => { counters[tab] += 1; };
  }, [tab, search, fetchPosts]);

  function handleSearch() {
    if (searchInput.trim()) trackEvent("recruitment_search", { recruitment_type: tab });
    if (search === searchInput) fetchPosts(tab, search);
    else setSearch(searchInput);
  }

  function resetSearch() {
    setSearchInput("");
    if (search) setSearch("");
    else fetchPosts(tab);
  }

  function handleTabChange(newTab) {
    setTab(newTab);
    setSearchInput("");
    setSearch("");
  }

  function handleCreateClick() {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: "/cooperation" } });
      return;
    }

    trackEvent("recruitment_form_opened", { recruitment_type: tab });
    if (isClub) setShowClubModal(true);
    else setShowProjectModal(true);
  }

  const posts = isClub ? clubPosts : projectPosts;
  const loading = isClub ? clubLoading : projectLoading;
  const error = isClub ? clubError : projectError;
  const tabs = [{ key: "club", label: "동아리 협업모집" }, { key: "project", label: "프로젝트 팀원 모집" }];

  return (
    <>
      <PageContainer width="browse">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-theme-border pb-6">
          <h1 className="ui-page-title">협업 및 모집</h1>
          <Button onClick={handleCreateClick}><Plus className="h-5 w-5" aria-hidden="true" />{isClub ? "새 협업 모집하기" : "새 팀원 모집하기"}</Button>
        </header>
        <div role="tablist" aria-label="모집 유형" className="mb-6 flex border-b border-theme-border">
          {tabs.map((item, index) => <button key={item.key} type="button" role="tab" id={`recruitment-tab-${item.key}`} aria-controls="recruitment-results" aria-selected={tab === item.key} tabIndex={tab === item.key ? 0 : -1}
            className={`min-h-11 flex-1 border-b-2 px-3 py-3 text-sm font-semibold leading-5 sm:flex-none sm:px-6 ${tab === item.key ? "border-theme-link text-theme-link" : "border-transparent text-theme-secondary hover:bg-theme-hover"}`}
            onClick={() => handleTabChange(item.key)}
            onKeyDown={(event) => {
              const nextIndex = event.key === "ArrowRight" ? (index + 1) % 2 : event.key === "ArrowLeft" ? (index + 1) % 2 : event.key === "Home" ? 0 : event.key === "End" ? 1 : null;
              if (nextIndex === null) return;
              event.preventDefault();
              handleTabChange(tabs[nextIndex].key);
              document.getElementById(`recruitment-tab-${tabs[nextIndex].key}`)?.focus();
            }}>{item.label}</button>)}
        </div>
        <SearchField className="mb-6 w-full sm:max-w-lg" value={searchInput} onChange={setSearchInput} onSubmit={handleSearch}
          label="모집글 검색" pending={loading} canReset={Boolean(searchInput || search)}
          onReset={resetSearch} />
        <section id="recruitment-results" role="tabpanel" aria-labelledby={`recruitment-tab-${tab}`} tabIndex={0} aria-busy={loading} className="min-w-0">
          {loading && posts.length > 0 && <p role="status" className="sr-only">최신 목록을 불러오는 중입니다. 이전 결과를 표시합니다.</p>}
          {error && posts.length > 0 && <InlineNotice type="error" className="mb-6"><p>{error} 이전 결과를 표시합니다.</p><Button variant="secondary" className="mt-3" onClick={() => fetchPosts(tab, search, paging[tab].page)}>다시 시도</Button></InlineNotice>}
          {loading && posts.length === 0 ? <BrowseState loading count={pageSize} title="모집글을 불러오는 중입니다." />
            : error && posts.length === 0 ? <BrowseState error={error} onRetry={() => fetchPosts(tab, search, paging[tab].page)} />
            : posts.length === 0 ? <BrowseState title={search ? "검색 결과가 없습니다." : "모집글이 없습니다."}
              action={search ? <Button variant="ghost" onClick={resetSearch}>검색 초기화</Button> : undefined} />
            : <div className="grid grid-cols-1 grid-rows-[repeat(2,minmax(22.5rem,auto))] gap-4 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
              {posts.slice(0, pageSize).map((post) => <CollaboCard key={isClub ? post.collabId : post.projectRecruitmentId} type={tab}
                id={isClub ? post.collabId : post.projectRecruitmentId}
                title={post.title} author={isClub ? post.clubName : post.writerName} content={post.content}
                deadline={post.deadline} dDay={isClub ? post.dDayText : post.dDay} contestName={isClub ? post.contestName : undefined} actionLabel={isClub ? undefined : "지원하기"} />)}
            </div>}
        </section>
        {(posts.length > 0 || paging[tab].page > 0) && <ListPagination label="모집글 페이지" page={paging[tab].page + 1}
          totalPages={paging[tab].total} hasNext={paging[tab].next} pending={loading || Boolean(error)}
          onChange={(page) => fetchPosts(tab, search, page - 1)} />}
      </PageContainer>

      {showClubModal && (
        <CreateClubCollabModal
          onClose={() => setShowClubModal(false)}
          onSuccess={() => {
            setShowClubModal(false);
            fetchClubPosts(search);
          }}
        />
      )}
      {showProjectModal && (
        <CreateProjectModal
          onClose={() => setShowProjectModal(false)}
          onSuccess={() => {
            setShowProjectModal(false);
            fetchProjectPosts(search);
          }}
        />
      )}
    </>
  );
}
