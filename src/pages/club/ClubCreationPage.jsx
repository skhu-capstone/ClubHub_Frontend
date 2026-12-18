import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import PageContainer from "../../components/common/PageContainer";
import Button from "../../components/common/Button";
import EditInputLabel from "../../components/card/EditInputLabel";
import FormFeedback from "../../components/common/FormFeedback";
import { createClub, uploadClubImage } from "../../services/clubService";
import ImageFilePicker from "../../components/common/ImageFilePicker";
import { trackEvent } from "../../utils/analytics";
import { useAuth } from "../../context/AuthContext";
import { readClubCreationDraft, saveClubCreationDraft, clearClubCreationDraft } from "../../utils/clubCreationDraft";
import AccessibleDialog from "../../components/common/AccessibleDialog";
import InlineNotice from "../../components/common/InlineNotice";

const INITIAL_FORM = {
  clubName: "",
  category: "",
  shortDescription: "",
  detailDescription: "",
  regularMeetingTime: "",
  activityLocation: "",
  contact: "",
};

export default function ClubCreationPage() {
  const { user } = useAuth();
  const account = String(user?.userId ?? user?.id ?? user?.email ?? "");
  return <ClubCreationForm key={account} account={account} />;
}

function ClubCreationForm({ account }) {
  const navigate = useNavigate();
  const [draft] = useState(() => readClubCreationDraft(account));
  const completedRef = useRef(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const [form, setForm] = useState(draft?.form ?? INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [imageFile, setImageFile] = useState(draft?.file ?? null);
  const [submitting, setSubmitting] = useState(false);
  const dirty = Object.values(form).some((value) => value !== "") || !!imageFile;
  useEffect(() => {
    if (completedRef.current) return;
    if (dirty) saveClubCreationDraft(account, form, imageFile);
    else clearClubCreationDraft(account);
  }, [account, form, imageFile, dirty]);
  useEffect(() => {
    if (!dirty && !submitting) return;
    const warnBeforeUnload = (event) => {
      if (completedRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [dirty, submitting]);
  const discardDraft = () => {
    completedRef.current = true;
    clearClubCreationDraft(account);
    navigate("/club/apply");
  };
  useEffect(() => {
    const key = Object.keys(errors).find((field) => errors[field]);
    if (key) document.getElementById(`club-create-${key}`)?.focus();
  }, [errors]);

  const setField = (key, value) => {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));

    setErrors((current) => ({
      ...current,
      [key]: undefined,
    }));

    setApiError("");

  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextErrors = {};

    if (!form.clubName.trim()) {
      nextErrors.clubName = "동아리명을 입력해주세요.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      clubName: form.clubName.trim(),
      category: form.category.trim(),
      shortDescription: form.shortDescription.trim(),
      detailDescription: form.detailDescription.trim(),
      imageUrl: "",
      regularMeetingTime: form.regularMeetingTime.trim(),
      activityLocation: form.activityLocation.trim(),
      contact: form.contact.trim(),
    };

    setSubmitting(true);
    setApiError("");

    try {
      const createdClub = await createClub(payload);
      completedRef.current = true;
      clearClubCreationDraft(account);
      trackEvent("club_created");

      let imageUploadFailed = false;
      if (imageFile) {
        try {
          await uploadClubImage(createdClub.id, imageFile);
        } catch (error) {
          console.error(error);
          imageUploadFailed = true;
        }
      }

      alert(
        imageUploadFailed
          ? "동아리가 생성되었지만 대표 이미지 업로드에 실패했습니다. 동아리 관리에서 이미지를 다시 등록해주세요."
          : "동아리가 생성되었습니다.",
      );

      navigate(`/club/main/${createdClub.id}`);
    } catch (error) {
      console.error(error);

      setApiError(
        error.response?.data?.message ||
          "동아리 생성에 실패했습니다. 입력 내용을 확인해주세요.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const fields = [
    {
      key: "clubName",
      label: "동아리명",
      placeholder: "예) SKHU 개발 동아리",
      required: true,
    },
    {
      key: "category",
      label: "카테고리",
      placeholder: "예) 학술, 봉사, 문화, 체육",
    },
    {
      key: "shortDescription",
      label: "한 줄 소개",
      placeholder: "동아리를 한 문장으로 소개해주세요.",
    },
    {
      key: "regularMeetingTime",
      label: "정기 모임 시간",
      placeholder: "예) 매주 목요일 오후 6시",
    },
    {
      key: "activityLocation",
      label: "활동 장소",
      placeholder: "예) 미가엘관 M301",
    },
    {
      key: "contact",
      label: "연락처",
      placeholder: "이메일, 오픈채팅 링크 등",
    },
  ];

  return (
    <PageContainer>
      <header className="mb-8 border-b border-theme-border pb-6">
        <h1 className="ui-page-title">동아리 생성</h1>
        <p className="mt-2 text-base leading-6 text-theme-secondary">새로운 동아리를 생성하기 위한 정보를 입력해주세요.</p>
      </header>
      {draft && <InlineNotice className="mb-6" type={draft.hadImage && !draft.file ? "warning" : "info"}>
        {draft.hadImage && !draft.file ? "작성 중인 정보를 복원했습니다. 대표 이미지는 다시 선택해주세요." : "작성 중인 동아리 정보를 복원했습니다."}
      </InlineNotice>}
      <form onSubmit={handleSubmit} className="flex flex-col gap-6" aria-busy={submitting}>
        <div>
          <h2 className="ui-section-title">동아리 정보</h2>
          <p className="mt-2 text-sm leading-5 text-theme-muted">입력한 정보로 새로운 동아리가 즉시 생성됩니다.</p>
        </div>
        <FormFeedback message={apiError} id="club-create-error" />
        <fieldset disabled={submitting} className="grid min-w-0 grid-cols-1 gap-6 sm:grid-cols-2">
          <legend className="sr-only">동아리 정보 입력</legend>
          {fields.map((field) => <EditInputLabel key={field.key} id={`club-create-${field.key}`} label={`${field.label}${field.required ? " (필수)" : ""}`}
            className={field.key === "shortDescription" ? "sm:col-span-2" : ""}
            value={form[field.key]} onChange={(event) => setField(field.key, event.target.value)} placeholder={field.placeholder} error={errors[field.key]} aria-required={field.required || undefined} disabled={submitting} />)}
          <EditInputLabel id="club-create-description" className="sm:col-span-2" label="상세 소개" textarea rows={6} value={form.detailDescription}
            onChange={(event) => setField("detailDescription", event.target.value)} placeholder="주요 활동, 운영 방식, 모집 대상 등을 자세히 작성해주세요." disabled={submitting} />
        </fieldset>
        <section aria-labelledby="club-create-image-title">
          <h2 id="club-create-image-title" className="ui-label mb-2">대표 이미지</h2>
          <ImageFilePicker file={imageFile} onChange={setImageFile} disabled={submitting} />
        </section>
        <div className="flex flex-col-reverse gap-3 border-t border-theme-border pt-6 sm:flex-row sm:justify-end">
          <Button variant="secondary" size="form" disabled={submitting} onClick={() => dirty ? setConfirmDiscard(true) : discardDraft()}>취소</Button>
          <Button type="submit" size="form" pending={submitting} className="w-full sm:w-auto">{submitting ? "생성 중..." : "동아리 생성하기"}</Button>
        </div>
      </form>
      {confirmDiscard && <AccessibleDialog onClose={() => setConfirmDiscard(false)} labelledBy="club-draft-discard-title" describedBy="club-draft-discard-description" className="flex items-center justify-center">
        <div className="p-4 lg:p-6">
          <h2 id="club-draft-discard-title" className="ui-section-title">동아리 작성을 취소할까요?</h2>
          <p id="club-draft-discard-description" className="mt-3 text-base leading-6 text-theme-secondary">입력한 정보와 선택한 사진의 임시 보관 내용을 삭제합니다.</p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button variant="secondary" data-dialog-initial-focus onClick={() => setConfirmDiscard(false)}>계속 작성</Button>
            <Button variant="danger" onClick={discardDraft}>작성 취소</Button>
          </div>
        </div>
      </AccessibleDialog>}
    </PageContainer>
  );
}
