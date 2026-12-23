import Button from "../../components/common/Button";
import FormFeedback from "../../components/common/FormFeedback";
import EditInputLabel from "../../components/card/EditInputLabel";
import { Pencil, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { canEditClubPost, canDeletePost } from "../../utils/postPermissions";
import { mutateRecruitment } from "../../services/recruitmentService";

const commonFields = [
  { key: "title", label: "제목", required: true, maxLength: 100 },
  { key: "imageUrl", label: "이미지 URL (선택)", type: "url" },
];
const specificFields = {
  club: [
    { key: "contestName", label: "대회명", required: true },
    { key: "contestDate", label: "대회 날짜", type: "date", required: true },
  ],
  project: [
    { key: "writerStack", label: "작성자 분야 (선택)" },
    { key: "positions", label: "모집 구성 (선택)" },
  ],
};

export default function RecruitmentActions({ type, id, post, onUpdated }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const requestInFlight = useRef(false);
  const fields = [...commonFields, ...specificFields[type],
    { key: "content", label: "내용", required: true, multiline: true },
    { key: "deadline", label: "마감일", type: "date", required: true }];
  const canUpdate = canEditClubPost(post, user, localStorage.getItem("accessToken"));
  const canDelete = canDeletePost(post, user, localStorage.getItem("accessToken"));

  if (!canUpdate && !canDelete) return null;

  function startEditing() {
    if (!canUpdate || requestInFlight.current) return;
    setForm(Object.fromEntries(fields.map(({ key }) => [key, post[key] ?? ""])));
    setError("");
    setEditing(true);
  }

  async function submit(method) {
    const allowed = method === "PATCH"
      ? canEditClubPost(post, user, localStorage.getItem("accessToken"))
      : canDeletePost(post, user, localStorage.getItem("accessToken"));
    if (requestInFlight.current || !allowed) return;
    const payload = Object.fromEntries(fields.map(({ key }) => [key, (form[key] ?? "").trim()]));
    if (method === "PATCH" && fields.some(({ key, required }) => required && !payload[key])) {
      setError("필수 항목을 모두 입력해주세요.");
      return;
    }
    if (method === "DELETE" && !window.confirm("이 모집글을 삭제하시겠습니까? 삭제 후에는 복구할 수 없습니다.")) return;
    requestInFlight.current = true;
    setPending(method);
    setError("");
    try {
      const updated = await mutateRecruitment(type, id, method, payload);
      if (method === "DELETE") {
        navigate("/cooperation", { replace: true, state: { tab: type } });
      } else {
        // 프로젝트 PATCH 응답에는 작성자 등 일부 상세 필드가 생략된다.
        onUpdated((old) => ({ ...old, ...payload, ...updated }));
        setEditing(false);
      }
    } catch (err) {
      setError(err.message || "네트워크 오류가 발생했습니다. 다시 시도해주세요.");
    } finally {
      requestInFlight.current = false;
      setPending("");
    }
  }

  function cancelEditing() {
    if (requestInFlight.current) return;
    const dirty = fields.some(({ key }) => (form[key] ?? "") !== (post[key] ?? ""));
    if (dirty && !window.confirm("수정 중인 내용을 취소하시겠습니까? 변경 내용은 저장되지 않습니다.")) return;
    setEditing(false);
    setError("");
  }

  return (
    <section className={editing && canUpdate ? "min-w-0 basis-full" : "ml-auto max-w-full"}>
      {editing && canUpdate ? <form onSubmit={(event) => { event.preventDefault(); submit("PATCH"); }} aria-busy={!!pending}>
        <h2 className="ui-section-title mb-6">{type === "club" ? "협업 모집글 수정" : "프로젝트 팀원 모집글 수정"}</h2>
        <fieldset disabled={!!pending} className="flex min-w-0 flex-col gap-6">
          {fields.map(({ key, label, type: inputType, required, maxLength, multiline }) => <EditInputLabel key={key} id={`recruitment-edit-${key}`} label={`${label}${required ? " (필수)" : ""}`}
            type={inputType ?? "text"} required={required} maxLength={maxLength} textarea={multiline} rows={6} value={form[key]}
            onChange={(event) => setForm((old) => ({ ...old, [key]: event.target.value }))} disabled={!!pending}
            helpText={key === "imageUrl" ? "이미지 URL을 비우면 첨부 이미지를 삭제합니다." : undefined} />)}
          <div className="grid grid-cols-2 gap-3 sm:flex sm:justify-end">
            <Button variant="secondary" onClick={cancelEditing}>취소</Button>
            <Button type="submit" pending={!!pending}>{pending ? "저장 중..." : "저장"}</Button>
          </div>
        </fieldset>
      </form> : <div className="flex flex-wrap justify-end gap-3">
        {canUpdate && <Button variant="secondary" disabled={!!pending} onClick={startEditing}><Pencil className="h-4 w-4" aria-hidden="true" />수정</Button>}
        {canDelete && <Button variant="danger" pending={pending === "DELETE"} disabled={!!pending} onClick={() => submit("DELETE")}><Trash2 className="h-4 w-4" aria-hidden="true" />{pending ? "삭제 중..." : "삭제"}</Button>}
      </div>}
      <FormFeedback message={error} className="mt-4" />
    </section>
  );
}
