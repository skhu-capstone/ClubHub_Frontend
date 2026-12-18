import { useId, useRef } from "react";

export default function ContentTabs({ items, value, onChange, disabled = false, label, panelId, idPrefix }) {
  const generatedId = useId();
  const prefix = idPrefix ?? generatedId;
  const refs = useRef([]);
  return <div role="tablist" aria-label={label} className="grid grid-flow-col auto-cols-fr border-b border-theme-border">
    {items.map((item, index) => <button key={item.key} ref={(node) => { refs.current[index] = node; }} type="button" role="tab"
      id={`${prefix}-${item.key}`} aria-controls={panelId} aria-selected={value === item.key} tabIndex={value === item.key ? 0 : -1} disabled={disabled}
      onClick={() => onChange(item.key)}
      onKeyDown={(event) => {
        if (disabled) return;
        const next = event.key === "ArrowRight" ? (index + 1) % items.length : event.key === "ArrowLeft" ? (index - 1 + items.length) % items.length : event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : null;
        if (next === null) return;
        event.preventDefault(); onChange(items[next].key); refs.current[next]?.focus();
      }}
      className={`min-h-12 min-w-0 border-b-2 px-2 py-3 text-sm font-semibold leading-5 disabled:cursor-not-allowed disabled:text-theme-disabled ${value === item.key ? "border-theme-link text-theme-link" : "border-transparent text-theme-secondary hover:bg-theme-hover"}`}>
      {item.label}
    </button>)}
  </div>;
}
