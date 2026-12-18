import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, ImagePlus, X } from "lucide-react";
import {
  createClubPost,
  getClubDetail,
  getClubMembers,
  uploadPostImage,
} from "../../services/clubService";
import { useAuth } from "../../context/AuthContext";
import PageContainer from "../../components/common/PageContainer";
import Button from "../../components/common/Button";
import FormFeedback from "../../components/common/FormFeedback";
import InlineNotice from "../../components/common/InlineNotice";
import PostNoticeCheckbox from "../../components/common/PostNoticeCheckbox";
import { trackEvent } from "../../utils/analytics";

const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg"];
const MAX_IMAGE_SIZE = 20 * 1024 * 1024;
const MAX_IMAGE_COUNT = 5;
const MAX_TITLE_LENGTH = 50;
const MAX_CONTENT_LENGTH = 1000;

function ImagePreview({ file, index, onRemove, disabled }) {
  const [previewUrl] = useState(() => URL.createObjectURL(file));

  useEffect(() => {
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  return (
    <div className="relative aspect-square overflow-hidden rounded border border-theme-border bg-theme-subtle">
      {previewUrl && (
        <img
          src={previewUrl}
          alt={`첨부 이미지 ${index + 1}`}
          className="h-full w-full object-cover"
        />
      )}
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        aria-label={`첨부 이미지 ${index + 1} 삭제`}
        title="이미지 삭제"
        className="ui-button ui-button-secondary ui-button-icon absolute right-2 top-2"
      >
        <X size={17} aria-hidden="true" />
      </button>
      {index === 0 && (
        <span className="absolute bottom-2 left-2 rounded bg-theme-primary px-2 py-1 text-xs font-semibold leading-5 text-theme-on-action">
          대표 이미지
        </span>
      )}
    </div>
  );
}

export default function ClubPostCreatePage() {
  const navigate = useNavigate();
  const { clubId } = useParams();
  const targetClubId = Number(clubId);
  const isValidClubId = Number.isInteger(targetClubId) && targetClubId > 0;
  const { user: authUser, loading: authLoading } = useAuth();
  const accessToken = localStorage.getItem("accessToken");
  const isAuthenticated = !!authUser && !!accessToken;
  const currentUserId = Number(authUser?.userId ?? authUser?.id);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isNotice, setIsNotice] = useState(false);
  const [imageFiles, setImageFiles] = useState([]);
  const [formError, setFormError] = useState("");
  const [uploadProgress, setUploadProgress] = useState(null);

  const {
    data: members = [],
    isLoading: isMembersLoading,
    isError: isMembersError,
  } = useQuery({
    queryKey: ["clubMembers", targetClubId],
    queryFn: () => getClubMembers(targetClubId),
    enabled: isAuthenticated && isValidClubId,
  });

  const {
    data: clubDetail,
    isLoading: isClubDetailLoading,
    isError: isClubDetailError,
  } = useQuery({
    queryKey: ["clubDetail", targetClubId],
    queryFn: () => getClubDetail(targetClubId),
    enabled: isAuthenticated && isValidClubId,
  });

  const myRole = members
    .find((member) => Number(member.userId ?? member.id) === currentUserId)
    ?.role?.trim()
    .toUpperCase();
  const canCreatePost = ["PRESIDENT", "STAFF"].includes(myRole);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate("/login", { replace: true });
    }
  }, [authLoading, isAuthenticated, navigate]);

  useEffect(() => {
    if (!isValidClubId) {
      alert("잘못된 동아리 주소입니다.");
      navigate("/club/main", { replace: true });
    }
  }, [isValidClubId, navigate]);

  useEffect(() => {
    if (!isAuthenticated || !isValidClubId || isMembersLoading) return;

    if (isMembersError || isClubDetailError || !canCreatePost) {
      alert("게시물 작성 권한이 없습니다.");
      navigate(`/club/main/${targetClubId}`, { replace: true });
    }
  }, [
    canCreatePost,
    isAuthenticated,
    isClubDetailError,
    isValidClubId,
    isMembersError,
    isMembersLoading,
    navigate,
    targetClubId,
  ]);

  const handleCreatePost = (event) => {
    event?.preventDefault();
    setFormError("");

    if (!isAuthenticated) {
      navigate("/login", { replace: true });
      return;
    }

    if (!isValidClubId) {
      alert("잘못된 동아리 주소입니다.");
      navigate("/club/main", { replace: true });
      return;
    }

    if (!canCreatePost) {
      alert("게시물 작성 권한이 없습니다.");
      navigate(`/club/main/${targetClubId}`, { replace: true });
      return;
    }

    if (!title.trim() || !content.trim()) {
      setFormError("제목과 내용을 입력해주세요.");
      return;
    }

    if (title.trim().length > MAX_TITLE_LENGTH) {
      setFormError(`제목은 ${MAX_TITLE_LENGTH}자 이하로 입력해주세요.`);
      return;
    }

    if (content.trim().length > MAX_CONTENT_LENGTH) {
      setFormError(`내용은 ${MAX_CONTENT_LENGTH}자 이하로 입력해주세요.`);
      return;
    }
    
    createPostMutation.mutate({
      clubId: targetClubId,
      title: title.trim(),
      content: content.trim(),
      imageUrls: [],
      postType: isNotice ? "NOTICE" : "GENERAL",
    });
  };

  const handleImageChange = (event) => {
    const selectedFiles = Array.from(event.target.files ?? []);
    event.target.value = "";

    if (selectedFiles.length === 0) return;

    setFormError("");

    const invalidTypeFile = selectedFiles.find(
      (file) => !ALLOWED_IMAGE_TYPES.includes(file.type)
    );
    if (invalidTypeFile) {
      setFormError("PNG 또는 JPG 이미지만 업로드할 수 있습니다.");
      return;
    }

    const oversizedFile = selectedFiles.find(
      (file) => file.size > MAX_IMAGE_SIZE
    );
    if (oversizedFile) {
      setFormError("각 이미지는 20MB 이하만 업로드할 수 있습니다.");
      return;
    }

    setImageFiles((currentFiles) => {
      const uniqueFiles = selectedFiles.filter(
        (selectedFile) =>
          !currentFiles.some(
            (currentFile) =>
              currentFile.name === selectedFile.name &&
              currentFile.size === selectedFile.size &&
              currentFile.lastModified === selectedFile.lastModified
          )
      );
      const availableCount = MAX_IMAGE_COUNT - currentFiles.length;

      if (uniqueFiles.length > availableCount) {
        setFormError(`이미지는 최대 ${MAX_IMAGE_COUNT}장까지 첨부할 수 있습니다.`);
      }

      return [...currentFiles, ...uniqueFiles.slice(0, availableCount)];
    });
  };

  const removeImage = (targetIndex) => {
    setImageFiles((currentFiles) =>
      currentFiles.filter((_, index) => index !== targetIndex)
    );
  };

  const createPostMutation = useMutation({
    mutationFn: createClubPost,

    onSuccess: async (createdPost) => {
      trackEvent("club_post_created");
      if (imageFiles.length > 0) {
        let uploadedCount = 0;
        setUploadProgress({ uploaded: 0, total: imageFiles.length });

        for (const imageFile of imageFiles) {
          try {
            await uploadPostImage(createdPost.postId, imageFile);
            uploadedCount += 1;
            setUploadProgress({ uploaded: uploadedCount, total: imageFiles.length });
          } catch (error) {
            console.error(error);
            alert(`게시물은 등록되었지만 이미지 ${uploadedCount}/${imageFiles.length}장만 업로드됐습니다. 게시물 상세에서 이미지를 다시 추가해주세요.`);
            navigate(`/club/main/${targetClubId}`);
            return;
          }
        }
      }

      alert("게시물이 등록되었습니다.");
      navigate(`/club/main/${targetClubId}`);
    },

    onError: (error) => {
      console.error(error);
      setUploadProgress(null);
      setFormError(error.response?.data?.message || "게시물 등록에 실패했습니다. 잠시 후 다시 시도해주세요.");
    },
  });

  const isSubmitting = createPostMutation.isPending;
  const requestBack = (destination) => {
    if (isSubmitting) return;
    if ((title || content || isNotice || imageFiles.length > 0) && !window.confirm("작성 중인 내용을 취소하시겠습니까? 입력한 내용은 저장되지 않습니다.")) return;
    navigate(destination);
  };

  if (authLoading || (isValidClubId && (isMembersLoading || isClubDetailLoading))) {
    return <PageContainer><p role="status" className="py-8 text-base text-theme-secondary">게시물 작성 권한을 확인하는 중입니다...</p></PageContainer>;
  }

  return (
    <PageContainer>
      <header className="mb-8 border-b border-theme-border pb-6">
        <Button variant="ghost" onClick={() => requestBack(`/club/main/${targetClubId}`)} className="mb-4" disabled={isSubmitting}><ArrowLeft className="h-5 w-5" aria-hidden="true" />동아리로 돌아가기</Button>
        <h1 className="ui-page-title">게시물 작성</h1>
        <p className="mt-2 text-base leading-6 text-theme-secondary">{clubDetail?.clubName ?? "동아리"} 피드에 공유할 게시물을 작성해주세요.</p>
      </header>
      <form onSubmit={handleCreatePost} className="flex flex-col gap-6" aria-busy={isSubmitting}>
        <PostNoticeCheckbox checked={isNotice} onChange={setIsNotice} disabled={isSubmitting} />
        <div className="flex flex-col gap-2">
          <label htmlFor="club-post-title" className="ui-label">제목</label>
          <input id="club-post-title" value={title} onChange={(event) => { setTitle(event.target.value); setFormError(""); }}
            disabled={isSubmitting} maxLength={MAX_TITLE_LENGTH} placeholder="게시물 제목을 입력해주세요" className="ui-input"
            aria-describedby="club-post-title-count" aria-required="true" />
          <p id="club-post-title-count" className="text-right text-xs leading-5 text-theme-muted tabular-nums">{title.length}/{MAX_TITLE_LENGTH}</p>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="club-post-content" className="ui-label">내용</label>
          <textarea id="club-post-content" value={content} onChange={(event) => { setContent(event.target.value); setFormError(""); }}
            disabled={isSubmitting} maxLength={MAX_CONTENT_LENGTH} placeholder="동아리원들에게 공유할 내용을 작성해주세요"
            className="ui-input min-h-64 resize-y" aria-describedby="club-post-content-count" aria-required="true" />
          <p id="club-post-content-count" className="text-right text-xs leading-5 text-theme-muted tabular-nums">{content.length}/{MAX_CONTENT_LENGTH}</p>
        </div>
        <section aria-labelledby="club-post-images-title">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id="club-post-images-title" className="ui-label">이미지 첨부</h2>
            <span className="text-xs font-semibold leading-5 text-theme-secondary tabular-nums">{imageFiles.length}/{MAX_IMAGE_COUNT}장</span>
          </div>
          <label className={`relative flex min-h-24 items-center gap-3 rounded-lg border border-dashed border-theme-control-border p-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-theme-focus ${isSubmitting || imageFiles.length >= MAX_IMAGE_COUNT ? "bg-theme-disabled-bg text-theme-disabled" : "bg-theme-surface text-theme-secondary hover:bg-theme-hover"}`}>
            <ImagePlus className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold leading-5">{imageFiles.length >= MAX_IMAGE_COUNT ? "이미지 5장을 모두 선택했습니다" : "첨부 파일 선택"}</span>
              <span className="mt-2 block text-sm leading-5">PNG, JPG · 각 20MB 이하 · 최대 {MAX_IMAGE_COUNT}장</span>
            </span>
            <input id="club-post-images" type="file" aria-label="첨부 이미지 선택" accept="image/png, image/jpeg" multiple
              disabled={isSubmitting || imageFiles.length >= MAX_IMAGE_COUNT} onChange={handleImageChange} className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed" />
          </label>
          {imageFiles.length > 0 && <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
            {imageFiles.map((file, index) => <ImagePreview key={`${file.name}-${file.size}-${file.lastModified}`} file={file} index={index} onRemove={() => removeImage(index)} disabled={isSubmitting} />)}
          </div>}
        </section>
        <FormFeedback message={formError} id="club-post-error" />
        {uploadProgress && <InlineNotice><div className="flex flex-wrap items-center justify-between gap-3"><span>이미지를 업로드하는 중입니다</span><span className="tabular-nums">{uploadProgress.uploaded}/{uploadProgress.total}장</span></div>
          <progress className="mt-3 block h-2 w-full accent-theme-primary" value={uploadProgress.uploaded} max={uploadProgress.total} aria-label="이미지 업로드 진행" />
        </InlineNotice>}
        <div className="grid grid-cols-2 gap-3 border-t border-theme-border pt-6 sm:flex sm:justify-end">
          <Button size="form" variant="secondary" disabled={isSubmitting} onClick={() => requestBack(-1)}>취소</Button>
          <Button size="form" type="submit" pending={isSubmitting} disabled={!isAuthenticated || !canCreatePost}>{isSubmitting ? "등록 중..." : "등록"}</Button>
        </div>
      </form>
    </PageContainer>
  );
}
