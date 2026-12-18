export default function InputLabel({ label = "라벨", value = "내용", className = "", multiline = false }) {
  return (
    <dl className={`flex w-full min-w-0 flex-col gap-2 ${className}`}>
      <dt className="ui-label">{label}</dt>
      <dd className={`min-h-11 rounded-control border border-theme-border bg-theme-subtle px-3 py-2.5 text-base leading-6 text-theme-text [overflow-wrap:anywhere] ${multiline ? "min-h-30 whitespace-pre-wrap" : ""}`}>
        {value ?? ""}
      </dd>
    </dl>
  );
}
