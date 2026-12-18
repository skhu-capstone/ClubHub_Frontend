import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Heart, MessageCircle, ImageOff } from "lucide-react";
import { getContentImageUrl } from "../../utils/imageUtils";
import SafeImage from "../../components/common/SafeImage";
import PageContainer from "../../components/common/PageContainer";
import BrowseState from "../../components/common/BrowseState";
import ListPagination from "../../components/common/ListPagination";

const POSTS_PER_PAGE = 6;
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const SORT_OPTIONS = [
  { key: "likes_desc", label: "좋아요 많은순" },
  { key: "likes_asc", label: "좋아요 적은순" },
  { key: "comments_desc", label: "댓글 많은순" },
  { key: "comments_asc", label: "댓글 적은순" },
];

function PostCard({ post }) {
  const path = post.clubId ? `/clubs/${post.clubId}/posts/${post.postId}` : `/club/posts/${post.postId}`;
  return (
    <Link to={path} className="browse-card flex h-full flex-col gap-4" aria-label={`${post.clubName || "동아리"} 게시글: ${String(post.content || post.title || post.postId).slice(0, 60)}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="browse-card-title min-w-0 flex-1">{post.clubName || "동아리 게시글"}</h2>
        {post.postType === "NOTICE" && <span className="rounded-full bg-theme-warning-bg px-2 text-xs font-semibold leading-5 text-theme-warning">공지</span>}
      </div>
      {post.content && <p className="line-clamp-4 text-base leading-6 text-theme-secondary [overflow-wrap:anywhere]">{post.content}</p>}
      {post.imageUrls?.[0] && <SafeImage src={post.imageUrls[0]} getSrc={getContentImageUrl} loading="lazy" alt={`${post.clubName || "동아리"} 첨부 이미지`}
        className="aspect-[4/3] w-full rounded object-cover"
        fallback={<span role="img" aria-label="첨부 이미지를 불러오지 못했습니다" className="flex aspect-[4/3] w-full items-center justify-center rounded bg-theme-subtle text-theme-secondary"><ImageOff className="h-5 w-5" aria-hidden="true" /></span>} />}
      <div className="mt-auto flex items-center gap-4 border-t border-theme-border pt-3 text-sm leading-5 text-theme-secondary tabular-nums">
        <span className="inline-flex items-center gap-2"><Heart className="h-4 w-4" aria-hidden="true" /><span className="sr-only">좋아요 </span>{post.likeCount ?? 0}</span>
        <span className="inline-flex items-center gap-2"><MessageCircle className="h-4 w-4" aria-hidden="true" /><span className="sr-only">댓글 </span>{post.commentCount ?? 0}</span>
      </div>
    </Link>
  );
}

function sortPosts(posts, sortKey) {
  const sorted = [...posts];
  switch (sortKey) {
    case "likes_desc":
      return sorted.sort((a, b) => (b.likeCount ?? 0) - (a.likeCount ?? 0));
    case "likes_asc":
      return sorted.sort((a, b) => (a.likeCount ?? 0) - (b.likeCount ?? 0));
    case "comments_desc":
      return sorted.sort(
        (a, b) => (b.commentCount ?? 0) - (a.commentCount ?? 0),
      );
    case "comments_asc":
      return sorted.sort(
        (a, b) => (a.commentCount ?? 0) - (b.commentCount ?? 0),
      );
    default:
      return sorted;
  }
}

export default function ClubPostPage() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [sortKey, setSortKey] = useState("likes_desc");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const frame = window.requestAnimationFrame(() => {
      setLoading(true);
      setError("");
    });

    const token = localStorage.getItem("accessToken");
    const params = new URLSearchParams({
      page: page - 1,
      size: POSTS_PER_PAGE,
    });

    fetch(`${API_BASE_URL}/api/posts?${params}`, {
      signal: controller.signal,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data.success) {
          setError("");
          setPosts(data.data.content ?? []);
          setTotalPages(data.data.totalPages ?? 1);
        } else {
          setError(data.message || "게시글을 불러오지 못했습니다.");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("네트워크 오류가 발생했습니다. 다시 시도해주세요.");
      })
      .finally(() => {
        window.cancelAnimationFrame(frame);
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      window.cancelAnimationFrame(frame);
      controller.abort();
    };
  }, [page, retryCount]);

  const filteredPosts = sortPosts(posts, sortKey);

  function handleSortChange(key) {
    setSortKey(key);
  }

  return (
    <PageContainer width="browse">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-theme-border pb-6">
        <div>
          <h1 className="ui-page-title">동아리 게시판</h1>
          <p className="mt-2 text-base leading-6 text-theme-secondary">동아리 활동 내역을 기록하고 추억하세요</p>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="feed-sort" className="ui-label">현재 페이지 내 정렬</label>
          <select id="feed-sort" aria-describedby="feed-sort-help" className="ui-input w-auto" value={sortKey} onChange={(event) => handleSortChange(event.target.value)}>
            {SORT_OPTIONS.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
          </select>
          <p id="feed-sort-help" className="ui-help">현재 페이지의 게시글만 정렬합니다.</p>
        </div>
      </header>
      {loading ? <BrowseState loading count={6} title="게시글을 불러오는 중입니다." />
        : error ? <BrowseState error={error} onRetry={() => setRetryCount((count) => count + 1)} />
        : filteredPosts.length > 0 ? <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
          {filteredPosts.map((post) => <PostCard key={post.postId} post={post} />)}
        </div> : <BrowseState title="게시물이 없습니다." />}
      {!loading && !error && totalPages > 1 && <ListPagination label="동아리 게시글 페이지" page={page} totalPages={totalPages} onChange={setPage} />}
    </PageContainer>
  );
}
