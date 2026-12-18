import { Link } from "react-router-dom";
import { ArrowLeft, Home } from "lucide-react";
import PageContainer from "../components/common/PageContainer";

export default function NotFoundPage() {
  return (
    <PageContainer width="reading">
      <div className="flex min-h-[40dvh] flex-col items-start justify-center gap-4">
        <h1 className="ui-page-title">페이지를 찾을 수 없습니다</h1>
        <p className="text-base leading-6 text-theme-secondary">주소를 확인하거나 홈에서 다시 찾아주세요.</p>
        <div className="flex flex-wrap gap-3">
          <Link to="/" className="ui-button ui-button-primary"><Home className="h-4 w-4" aria-hidden="true" />홈으로</Link>
          <Link to="/cooperation" className="ui-button ui-button-secondary"><ArrowLeft className="h-4 w-4" aria-hidden="true" />협업·모집 보기</Link>
        </div>
      </div>
    </PageContainer>
  );
}
