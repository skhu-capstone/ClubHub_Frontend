import PageContainer from "../components/common/PageContainer";

export default function NotFoundPage() {
  return (
    <PageContainer width="reading">
      <div className="flex min-h-[40dvh] flex-col items-start justify-center gap-4">
        <h1 className="ui-page-title">페이지를 찾을 수 없습니다</h1>
        <p className="text-base leading-6 text-theme-secondary">주소를 확인하거나 홈에서 다시 찾아주세요.</p>
      </div>
    </PageContainer>
  );
}
