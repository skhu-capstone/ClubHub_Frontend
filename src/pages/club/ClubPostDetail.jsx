import { useState, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import PageContainer from "../../components/common/PageContainer";
import Button from "../../components/common/Button";
import FormFeedback from "../../components/common/FormFeedback";
import InlineNotice from "../../components/common/InlineNotice";
import PostNoticeCheckbox from "../../components/common/PostNoticeCheckbox";
import {
  Heart,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Pencil,
  Send,
  Trash2,
  X,
} from "lucide-react";
import {
  deleteClubPost,
  deleteClubComment,
  createClubComment,
  getClubPostDetail,
  toggleClubPostLike,
  updateClubPost,
  uploadPostImage,
} from "../../services/clubService";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../context/AuthContext";
import { canEditClubPost, canDeletePost } from "../../utils/postPermissions";
import { getPostActionErrorMessage } from "../../utils/postActionErrors";
import {
  getContentImageUrl,
  isValidImageUrl,
} from "../../utils/imageUtils";

const MAX_POST_IMAGE_COUNT = 5;
const MAX_POST_IMAGE_SIZE = 20 * 1024 * 1024;

function SelectedImagePreview({ file, index }) {
  const [url] = useState(() => URL.createObjectURL(file));
  useEffect(() => {
    return () => URL.revokeObjectURL(url);
  }, [url]);
  return <img src={url} alt={`새로 선택한 이미지 ${index + 1}`} className="h-full w-full object-cover" />;
}

function PostEditor({ post, postId, onClose }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [title, setTitle] = useState(post.title ?? "");
  const [content, setContent] = useState(post.content ?? "");
  const [isNotice, setIsNotice] = useState(post.postType === "NOTICE");
  const [imageUrls, setImageUrls] = useState(() => [...(post.imageUrls ?? [])]);
  const [imageFiles, setImageFiles] = useState([]);
  const [imageError, setImageError] = useState("");
  const [hasUploadedImage, setHasUploadedImage] = useState(false);
  const uploadedImages = useRef(new Map());
  const fileInputRef = useRef(null);
  const updateMutation = useMutation({
    mutationFn: async (values) => {
      const uploadedImageUrls = [];

      for (const imageFile of values.imageFiles) {
        let url = uploadedImages.current.get(imageFile);

        if (!url) {
          url = await uploadPostImage(postId, imageFile);
          if (!url) throw new Error("업로드한 이미지 주소를 확인할 수 없습니다. 게시글을 새로고침해 확인해주세요.");
          uploadedImages.current.set(imageFile, url);
          setHasUploadedImage(true);
        }

        uploadedImageUrls.push(url);
      }

      return updateClubPost({
        ...values,
        imageUrls: [...values.imageUrls, ...uploadedImageUrls],
      });
    },
    onError: () => {
      // 이미지 업로드 API가 게시글에 이미지를 연결했을 수 있으므로 서버 상태를 다시 조회한다.
      queryClient.invalidateQueries({ queryKey: ["clubPostDetail", postId] });
      queryClient.invalidateQueries({ queryKey: ["clubPosts"] });
    },
    onSuccess: async (updatedPost, values) => {
      await queryClient.cancelQueries({ queryKey: ["clubPostDetail", postId] });
      queryClient.setQueryData(["clubPostDetail", postId], (old) => ({ ...old, ...updatedPost, postType: values.postType }));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["clubPostDetail", postId] }),
        queryClient.invalidateQueries({ queryKey: ["clubPosts"] }),
      ]);
      onClose();
    },
  });
  const isValid = title.trim().length > 0 && title.trim().length <= 50
    && content.trim().length > 0 && content.trim().length <= 1000;
  const error = updateMutation.error;
  const errorMessage = error?.response?.status === 403
    ? "게시글 작성자만 수정할 수 있습니다."
    : error?.response?.status === 401
      ? "로그인이 만료되었습니다. 다시 로그인해주세요."
      : error?.response?.data?.message || error?.message || "게시글 수정에 실패했습니다. 다시 시도해주세요.";
  const selectedImageCount = imageUrls.length + imageFiles.length;
  const canAddImage = selectedImageCount < MAX_POST_IMAGE_COUNT;

  const handleImageChange = (event) => {
    const selectedFiles = Array.from(event.target.files ?? []);
    event.target.value = "";

    if (selectedFiles.length === 0) return;

    if (selectedFiles.some((file) => !["image/png", "image/jpeg"].includes(file.type))) {
      setImageError("PNG 또는 JPG 이미지만 선택해주세요.");
      return;
    }

    if (selectedFiles.some((file) => file.size > MAX_POST_IMAGE_SIZE)) {
      setImageError("각 이미지는 20MB 이하만 선택해주세요.");
      return;
    }

    const uniqueFiles = selectedFiles.filter(
      (selectedFile) =>
        !imageFiles.some(
          (currentFile) =>
            currentFile.name === selectedFile.name &&
            currentFile.size === selectedFile.size &&
            currentFile.lastModified === selectedFile.lastModified
        )
    );
    const availableCount = MAX_POST_IMAGE_COUNT - selectedImageCount;

    if (uniqueFiles.length > availableCount) {
      setImageError(`이미지는 기존 사진과 합쳐 최대 ${MAX_POST_IMAGE_COUNT}장까지 추가할 수 있습니다.`);
    } else {
      setImageError("");
    }

    setImageFiles((currentFiles) => [
      ...currentFiles,
      ...uniqueFiles.slice(0, availableCount),
    ]);
  };

  const removeSelectedImage = (targetIndex) => {
    setImageFiles((currentFiles) =>
      currentFiles.filter((_, index) => index !== targetIndex)
    );
  };
  const requestCancel = () => {
    if (updateMutation.isPending) return;
    const dirty = title !== (post.title ?? "") || content !== (post.content ?? "")
      || isNotice !== (post.postType === "NOTICE") || imageFiles.length > 0
      || JSON.stringify(imageUrls) !== JSON.stringify(post.imageUrls ?? []);
    if (dirty && !window.confirm("수정 중인 내용을 취소하시겠습니까? 변경 내용은 저장되지 않습니다.")) return;
    onClose();
  };

  return (
    <form className="flex flex-col gap-6" aria-busy={updateMutation.isPending} onSubmit={(event) => {
      event.preventDefault();
      if (!isValid || updateMutation.isPending
        || !canEditClubPost(post, user, localStorage.getItem("accessToken"))) return;
      updateMutation.mutate({
        postId,
        title: title.trim(),
        content: content.trim(),
        imageUrls,
        imageFiles,
        postType: isNotice ? "NOTICE" : "GENERAL",
      });
    }}>
      <h2 className="ui-section-title">게시글 수정</h2>
      <PostNoticeCheckbox checked={isNotice} onChange={setIsNotice} disabled={updateMutation.isPending} />
      <label className="flex min-w-0 flex-col gap-2 text-sm font-semibold leading-5 text-theme-secondary">
        제목
        <input autoFocus required maxLength={50} value={title}
          onChange={(event) => setTitle(event.target.value)} disabled={updateMutation.isPending}
          className="ui-input" />
        <span className="text-right text-xs text-theme-muted">{title.length}/50</span>
      </label>
      <label className="flex min-w-0 flex-col gap-2 text-sm font-semibold leading-5 text-theme-secondary">
        내용
        <textarea required maxLength={1000} rows={8} value={content}
          onChange={(event) => setContent(event.target.value)} disabled={updateMutation.isPending}
          className="ui-input min-h-48 resize-y" />
        <span className="text-right text-xs text-theme-muted">{content.length}/1000</span>
      </label>
      <fieldset
        disabled={updateMutation.isPending}
        className="min-w-0 border-y border-theme-border py-6"
      >
        <legend className="sr-only">첨부 이미지</legend>
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-theme-text">첨부 이미지</h3>
            <p className="mt-2 text-sm leading-5 text-theme-muted">
              PNG, JPG · 각 20MB 이하 · 최대 {MAX_POST_IMAGE_COUNT}장
            </p>
          </div>
          <span className="shrink-0 text-xs font-semibold leading-5 text-theme-secondary tabular-nums">
            {selectedImageCount}/{MAX_POST_IMAGE_COUNT}장
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {imageUrls.map((url, index) => (
            <div
              key={`${index}-${url}`}
              className="group relative aspect-square overflow-hidden rounded-lg bg-theme-surface ring-1 ring-theme-border"
            >
              <img
                src={getContentImageUrl(url)}
                alt={`기존 이미지 ${index + 1}`}
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-1 text-xs font-medium text-white">
                {index + 1}
              </span>
              <button
                type="button"
                onClick={() => setImageUrls((urls) => urls.filter((_, i) => i !== index))}
                aria-label={`기존 이미지 ${index + 1} 삭제`}
                title="이미지 삭제"
                className="ui-button ui-button-secondary ui-button-icon absolute right-2 top-2"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          ))}
          {imageFiles.map((file, index) => (
            <div
              key={`${file.name}-${file.size}-${file.lastModified}`}
              className="relative aspect-square overflow-hidden rounded-lg bg-theme-surface ring-2 ring-theme-focus ring-offset-2 ring-offset-theme-page"
            >
              <SelectedImagePreview file={file} index={index} />
              <span className="absolute bottom-2 left-2 max-w-[calc(100%-1rem)] truncate rounded bg-theme-primary px-2 py-1 text-xs font-medium text-white">
                새 이미지 {index + 1}
              </span>
              <button
                type="button"
                onClick={() => removeSelectedImage(index)}
                aria-label={`새 이미지 ${index + 1} 선택 취소`}
                title="선택 취소"
                className="ui-button ui-button-secondary ui-button-icon absolute right-2 top-2"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          ))}
          {canAddImage && (
            <label className="relative flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-theme-control-border bg-theme-surface text-theme-secondary hover:bg-theme-hover focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-theme-focus">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 dark:bg-theme-subtle">
                <ImagePlus size={20} aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold">
                사진 추가
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg"
                multiple
                onChange={handleImageChange}
                aria-label="첨부 이미지 추가"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
          )}
        </div>
        <FormFeedback message={imageError} className="mt-4" />
      </fieldset>
      <FormFeedback message={updateMutation.isError ? errorMessage : ""} />
      {updateMutation.isError && hasUploadedImage && (
        <p role="alert" className="text-sm leading-5 text-theme-warning">사진은 업로드되었지만 수정 저장에 실패했습니다. 저장을 다시 눌러 완료해주세요. 취소해도 업로드된 사진은 남아 있을 수 있습니다.</p>
      )}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        <button type="button" onClick={requestCancel} disabled={updateMutation.isPending}
          className="ui-button ui-button-secondary">취소</button>
        <button type="submit" disabled={!isValid || updateMutation.isPending}
          className="ui-button ui-button-primary">
          {updateMutation.isPending ? "저장 중..." : "저장"}
        </button>
      </div>
    </form>
  );
}

// ─── 이미지 캐러셀 ────────────────────────────────────────────────────────────
function ImageCarousel({ images }) {
  const [idx, setIdx] = useState(0);
  const [brokenImageIndexes, setBrokenImageIndexes] = useState([]);
  const validImages = Array.isArray(images) ? images.filter(isValidImageUrl) : [];
  if (validImages.length === 0) return null;
  const multiple = validImages.length > 1;
  const arrowClass = "absolute top-1/2 -translate-y-1/2 grid size-11 place-items-center rounded-full bg-white/90 text-blue-700 shadow-md dark:bg-slate-900/85 dark:text-white disabled:opacity-35 enabled:cursor-pointer enabled:hover:bg-blue-50 dark:enabled:hover:bg-slate-700 motion-safe:transition motion-safe:duration-200 motion-safe:ease-out motion-safe:enabled:hover:scale-110 motion-safe:enabled:active:scale-95";
  return <section aria-label="첨부 이미지" className="min-w-0">
    <div className={multiple ? "relative flex aspect-square max-h-[70svh] w-full items-center rounded-lg bg-theme-surface sm:aspect-[4/3]" : undefined}>
      {brokenImageIndexes.includes(idx) ? <div className={multiple ? "px-16" : undefined}><InlineNotice>이미지 {idx + 1}을 불러오지 못했습니다. 다른 첨부 이미지를 확인해주세요.</InlineNotice></div>
        : <img key={idx} src={getContentImageUrl(validImages[idx], "")} alt={`첨부 이미지 ${idx + 1}`} className="block h-auto w-full max-h-full rounded-lg object-contain"
          onError={() => setBrokenImageIndexes((previous) => previous.includes(idx) ? previous : [...previous, idx])} />}
      {multiple && <>
        <button type="button" className={`${arrowClass} left-2 sm:left-4`} aria-label="이전 이미지" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>
          <ChevronLeft size={26} aria-hidden="true" />
        </button>
        <button type="button" className={`${arrowClass} right-2 sm:right-4`} aria-label="다음 이미지" disabled={idx === validImages.length - 1} onClick={() => setIdx(idx + 1)}>
          <ChevronRight size={26} aria-hidden="true" />
        </button>
      </>}
    </div>
    {multiple && <div className="mt-4 flex flex-wrap justify-center gap-2" role="group" aria-label="이미지 선택">
        {validImages.map((_, index) => <Button key={index} variant={index === idx ? "primary" : "ghost"} size="icon" aria-label={`이미지 ${index + 1} 보기`} aria-pressed={index === idx} onClick={() => setIdx(index)}>{index + 1}</Button>)}
    </div>}
  </section>;
}

function Skeleton() {
  return <PageContainer><div role="status" aria-busy="true"><p className="sr-only">게시글을 불러오는 중입니다.</p><div aria-hidden="true" className="flex flex-col gap-6 motion-safe:animate-pulse"><div className="h-8 w-2/3 rounded bg-theme-raised" /><div className="aspect-[3/2] w-full rounded-lg bg-theme-subtle" /></div></div></PageContainer>;
}

// ─── 댓글 아이템 ─────────────────────────────────────────────────────────────
function CommentItem({ comment, canDelete, onDelete, isDeleting, isDeletePending, deleteError }) {
  function formatDate(iso) {
    if (!iso) return "";
    return iso.slice(0, 10).replace(/-/g, ".");
  }

  return (
    <div className="flex items-start gap-2.5">
      <div className="w-7 h-7 rounded-full bg-indigo-100 dark:bg-theme-accent flex items-center justify-center text-xs font-semibold text-indigo-600 dark:text-theme-link shrink-0">
        {comment.writerName?.[0] ?? "?"}
      </div>
      <div className="min-w-0 flex flex-col gap-0.5 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="break-words [overflow-wrap:anywhere] text-sm font-semibold leading-5 text-theme-secondary">
            {comment.writerName}
          </span>
          <span className="text-xs text-theme-muted">
            {formatDate(comment.createdAt)}
          </span>
          {canDelete && (
            <button
              type="button"
              onClick={onDelete}
              disabled={isDeletePending}
              aria-label={`${comment.writerName ?? "사용자"}님의 댓글 삭제`}
              className="ui-button ui-button-ghost ml-auto shrink-0"
            >
              {isDeleting ? "삭제 중..." : "삭제"}
            </button>
          )}
        </div>
        <p className="whitespace-pre-wrap text-base leading-6 text-theme-secondary [overflow-wrap:anywhere]">
          {comment.content}
        </p>
        {deleteError && <p role="alert" className="text-sm leading-5 text-theme-danger-foreground">{deleteError}</p>}
      </div>
    </div>
  );
}

// ─── 메인 ─────────────────────────────────────────────────────────────────────
export default function ClubPostDetail() {
  const { clubId, postId, id } = useParams();
  const currentPostId = postId ?? id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const commentInputRef = useRef(null);
  const [commentText, setCommentText] = useState("");
  const [editingPostId, setEditingPostId] = useState(null);

  const deleteCommentMutation = useMutation({
    mutationFn: deleteClubComment,
    onSuccess: async (_, commentId) => {
      await queryClient.cancelQueries({ queryKey: ["clubPostDetail", currentPostId] });
      queryClient.setQueryData(["clubPostDetail", currentPostId], (old) => {
        if (!old) return old;
        const comments = (old.comments || old.postComments || []).filter(
          (comment) => String(comment.commentId) !== String(commentId),
        );
        return { ...old, comments, ...(old.postComments ? { postComments: comments } : {}) };
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["clubPostDetail", currentPostId] }),
        queryClient.invalidateQueries({ queryKey: ["clubPosts"] }),
      ]);
    },
  });

  const handleDeleteComment = (commentId) => {
    const comment = (post?.comments || post?.postComments || []).find(
      (item) => String(item.commentId) === String(commentId),
    );
    if (commentId == null || deleteCommentMutation.isPending
      || !canDeletePost(comment, user, localStorage.getItem("accessToken"))) return;
    if (window.confirm("이 댓글을 삭제하시겠습니까?")) {
      deleteCommentMutation.mutate(commentId);
    }
  };

  const deleteCommentError = deleteCommentMutation.isError
    ? deleteCommentMutation.error.response?.status === 403
      ? "본인이 작성한 댓글만 삭제할 수 있습니다."
      : deleteCommentMutation.error.response?.status === 401
        ? "로그인이 만료되었습니다. 다시 로그인해주세요."
        : getPostActionErrorMessage(deleteCommentMutation.error, "댓글 삭제에 실패했습니다. 다시 시도해주세요.")
    : "";

  // ── 게시글 조회 (React Query) ──────────────────────────────────────────
  const {
    data: post,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["clubPostDetail", currentPostId],
    queryFn: () => getClubPostDetail(currentPostId),
    enabled: !!currentPostId,
    refetchOnWindowFocus: true,
  });

  // ── 좋아요 토글 (React Query) ──────────────────────────────────────────
  const likeMutation = useMutation({
    mutationFn: () => toggleClubPostLike(currentPostId),
    onSuccess: async (data) => {
      // 서버 응답으로 캐시 즉시 업데이트
      queryClient.setQueryData(["clubPostDetail", currentPostId], (old) => {
        if (!old) return old;
        return {
          ...old,
          liked: data?.liked ?? data?.isLiked ?? !(old.liked ?? old.isLiked ?? false),
          likeCount: data?.likeCount ?? data?.likes ?? old.likeCount,
        };
      });
      // 혹시 모르니 서버에서 다시 불러오기 예약
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["clubPostDetail", currentPostId] }),
        queryClient.invalidateQueries({ queryKey: ["clubPosts"] }),
      ]);
    },
    onError: (err) => {
      console.error("[ClubPostDetail] Like mutation error:", err);
    },
  });

  // ── 댓글 작성 (React Query) ────────────────────────────────────────────
  const commentMutation = useMutation({
    mutationFn: (content) => createClubComment({ postId: currentPostId, content }),
    onSuccess: async (newComment) => {
      setCommentText("");
      // 캐시 즉시 업데이트
      queryClient.setQueryData(["clubPostDetail", currentPostId], (old) => {
        if (!old || !newComment) return old;
        const currentComments = old.comments || old.postComments || [];
        return {
          ...old,
          comments: [...currentComments, newComment],
          ...(old.postComments ? { postComments: [...currentComments, newComment] } : {}),
        };
      });
      // 서버에서 다시 불러오기 예약
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["clubPostDetail", currentPostId] }),
        queryClient.invalidateQueries({ queryKey: ["clubPosts"] }),
      ]);
      commentInputRef.current?.focus();
    },
    onError: (err) => {
      console.error("[ClubPostDetail] Comment mutation error:", err);
    },
  });

  // ── 게시글 삭제 (React Query) ──────────────────────────────────────────
  const deleteMutation = useMutation({
    mutationFn: deleteClubPost,
    onSuccess: () => {
      alert("게시글이 삭제되었습니다.");
      queryClient.invalidateQueries({ queryKey: ["clubPosts"] });
      navigate(clubId ? `/club/main/${clubId}` : "/club/main");
    },
    onError: (err) => {
      console.error(err);
      if (err.response?.status === 403) {
        alert("게시글을 삭제할 권한이 없습니다.");
      } else {
        alert("게시글 삭제에 실패했습니다.");
      }
    },
  });

  const handleDeletePost = () => {
    if (deleteMutation.isPending || !canDeletePost(post, user, localStorage.getItem("accessToken"))) return;
    if (window.confirm("정말 게시글을 삭제하시겠습니까?")) {
      deleteMutation.mutate(currentPostId);
    }
  };

  const handleLike = () => {
    if (!likeMutation.isPending) {
      likeMutation.mutate();
    }
  };

  // ── 댓글 작성 ────────────────────────────────────────────────────────────
  async function handleCommentSubmit() {
    const trimmed = commentText.trim();
    if (!trimmed || commentMutation.isPending) return;
    commentMutation.mutate(trimmed);
  }

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      if (e.nativeEvent.isComposing) return;
      e.preventDefault();
      handleCommentSubmit();
    }
  };

  function formatDate(iso) {
    if (!iso) return "";
    return iso.slice(0, 10).replace(/-/g, ".");
  }

  if (isLoading) return <Skeleton />;

  if (isError || !post) {
    return (
      <PageContainer><InlineNotice type="error">{error?.response?.status === 404 ? "삭제된 게시글입니다." : error?.message || "게시글을 찾을 수 없어요."}</InlineNotice></PageContainer>
    );
  }

  // 필드명 유연하게 대응
  const comments = post.comments || post.postComments || [];
  const liked = post.liked ?? post.isLiked ?? false;
  const likeCount = post.likeCount ?? post.likes ?? 0;
  const canEdit = canEditClubPost(post, user, localStorage.getItem("accessToken"));
  const canDelete = canDeletePost(post, user, localStorage.getItem("accessToken"));
  const isEditing = canEdit && editingPostId === currentPostId;

  return (
    <PageContainer>
      <article className="flex min-w-0 flex-col gap-6">
        <header className="border-b border-theme-border pb-6">
          <h1 className="ui-page-title break-keep">{post.title || "동아리 게시글"}</h1>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-theme-accent text-xs font-semibold text-theme-link">{post.writerName?.[0] ?? "?"}</span>
              <span className="text-sm font-semibold leading-5 text-theme-secondary [overflow-wrap:anywhere]">{post.writerName}</span>
              <span className="text-xs leading-5 text-theme-muted tabular-nums">{formatDate(post.createdAt)}</span>
              {post.postType === "NOTICE" && <span className="rounded-full border border-theme-warning-border bg-theme-warning-bg px-2 text-xs font-semibold leading-5 text-theme-warning">공지</span>}
            </div>
            <div className="flex flex-wrap gap-3">
              {canEdit && !isEditing && <Button variant="secondary" onClick={() => setEditingPostId(currentPostId)} disabled={deleteMutation.isPending}><Pencil className="h-4 w-4" aria-hidden="true" />수정</Button>}
              {canDelete && <Button variant="danger" onClick={handleDeletePost} pending={deleteMutation.isPending} disabled={isEditing}><Trash2 className="h-4 w-4" aria-hidden="true" />{deleteMutation.isPending ? "삭제 중..." : "삭제"}</Button>}
            </div>
          </div>
        </header>
        {isEditing ? <PostEditor key={currentPostId} post={post} postId={currentPostId} onClose={() => setEditingPostId(null)} />
          : <>
            <p className="whitespace-pre-wrap text-base leading-7 text-theme-text [overflow-wrap:anywhere]">{post.content}</p>
            <ImageCarousel key={JSON.stringify(post.imageUrls)} images={post.imageUrls} />
          </>}
        <div className="flex items-center gap-4 border-y border-theme-border py-3">
          <Button variant="ghost" onClick={handleLike} pending={likeMutation.isPending} aria-pressed={liked} aria-label={liked ? "좋아요 취소" : "좋아요"}>
            <Heart className="h-5 w-5" fill={liked ? "currentColor" : "none"} aria-hidden="true" /><span className="tabular-nums">{likeCount}</span>
          </Button>
          <span className="inline-flex items-center gap-2 text-sm text-theme-secondary"><MessageCircle className="h-5 w-5" aria-hidden="true" /><span className="sr-only">댓글</span><span className="tabular-nums">{comments.length}</span></span>
        </div>
        {likeMutation.isError && <InlineNotice type="error">{getPostActionErrorMessage(likeMutation.error, "좋아요 변경에 실패했습니다. 다시 시도해주세요.")}</InlineNotice>}
      </article>
      <section className="mt-8 flex min-w-0 flex-col gap-6 lg:mt-10" aria-labelledby="comments-title">
        <h2 id="comments-title" className="ui-section-title">댓글 <span className="text-base font-normal text-theme-muted tabular-nums">{comments.length}</span></h2>
        {comments.length === 0 ? <p className="text-base leading-6 text-theme-secondary">아직 댓글이 없어요. 첫 댓글을 남겨보세요!</p>
          : <div className="flex flex-col gap-6">
            {comments.map((c, idx) => <CommentItem key={`${currentPostId}-${c.commentId ?? idx}`} comment={c}
              canDelete={canDeletePost(c, user, localStorage.getItem("accessToken")) && c.commentId != null} onDelete={() => handleDeleteComment(c.commentId)}
              isDeletePending={deleteCommentMutation.isPending} isDeleting={deleteCommentMutation.isPending && deleteCommentMutation.variables === c.commentId}
              deleteError={deleteCommentMutation.variables === c.commentId ? deleteCommentError : ""} />)}
          </div>}
        <FormFeedback message={commentMutation.isError ? getPostActionErrorMessage(commentMutation.error, "댓글 작성에 실패했습니다. 다시 시도해주세요.") : ""} />
        <div className="flex flex-col gap-2">
          <label htmlFor="post-comment" className="ui-label">댓글 작성</label>
          <div className="flex min-w-0 items-start gap-2">
            <input id="post-comment" ref={commentInputRef} type="text" value={commentText} onChange={(event) => setCommentText(event.target.value)} onKeyDown={handleKeyDown} placeholder="댓글을 입력하세요..." disabled={commentMutation.isPending} className="ui-input min-w-0 flex-1" />
            <Button size="icon" onClick={handleCommentSubmit} pending={commentMutation.isPending} disabled={!commentText.trim()} aria-label="댓글 등록" title="댓글 등록"><Send className="h-5 w-5" aria-hidden="true" /></Button>
          </div>
        </div>
      </section>
    </PageContainer>
  );
}
