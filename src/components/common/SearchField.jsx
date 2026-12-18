import { Search, X } from "lucide-react";
import Button from "./Button";
import { useRef } from "react";

export default function SearchField({ value, onChange, onSubmit, onReset, canReset, label, pending = false, className = "" }) {
  const inputRef = useRef(null);
  return (
    <form role="search" className={`flex min-w-0 gap-2 ${className}`} onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
      <div className="relative min-w-0 flex-1">
        <input ref={inputRef} type="text" value={value} onChange={(event) => onChange(event.target.value)} aria-label={label} placeholder={label} className="ui-input min-h-12 pr-14" />
        {canReset && <Button variant="ghost" size="icon" onClick={() => { onReset(); inputRef.current?.focus(); }} aria-label="검색 초기화" title="검색 초기화" className="absolute right-0.5 top-1/2 -translate-y-1/2"><X className="h-5 w-5" aria-hidden="true" /></Button>}
      </div>
      <Button type="submit" size="form" pending={pending} aria-label="검색" title="검색" className="shrink-0"><Search className="h-5 w-5" aria-hidden="true" /><span className="hidden min-[360px]:inline">검색</span></Button>
    </form>
  );
}
