export default function PostNoticeCheckbox({ checked, onChange, disabled }) {
  return (
    <label className="flex min-h-11 cursor-pointer flex-wrap items-center gap-3 py-3 text-sm font-semibold leading-5 text-theme-secondary">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} disabled={disabled}
        className="h-5 w-5 shrink-0 accent-theme-primary disabled:cursor-not-allowed" />
      공지사항으로 등록
      {checked && <span className="shrink-0 rounded-full border border-theme-warning-border bg-theme-warning-bg px-2 text-xs font-semibold leading-5 text-theme-warning">공지</span>}
    </label>
  );
}
