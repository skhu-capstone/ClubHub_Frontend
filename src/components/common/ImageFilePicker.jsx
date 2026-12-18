import { useEffect, useId, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import Button from "./Button";

const MAX_IMAGE_SIZE = 20 * 1024 * 1024;

export default function ImageFilePicker({ file, onChange, disabled }) {
  const inputRef = useRef(null);
  const previewRef = useRef(null);
  const [error, setError] = useState("");
  const id = useId();

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    if (previewRef.current) previewRef.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label className={`relative flex min-h-24 items-center gap-3 rounded-control border border-dashed border-theme-control-border bg-theme-surface p-4 text-theme-secondary focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-theme-focus ${disabled ? "cursor-not-allowed bg-theme-disabled-bg text-theme-disabled" : "cursor-pointer hover:bg-theme-hover"}`}>
        <ImagePlus className="h-6 w-6 shrink-0" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block text-sm font-semibold leading-5">{file ? "사진 변경" : "사진 첨부 (선택)"}</span>
          <span id={`${id}-help`} className="ui-help mt-1 block">PNG, JPG · 파일당 최대 20MB</span>
        </span>
        <input ref={inputRef} type="file" accept="image/png,image/jpeg" disabled={disabled}
          aria-label={file ? "사진 변경" : "사진 첨부 (선택)"}
          aria-invalid={!!error} aria-describedby={`${id}-help${error ? ` ${id}-error` : ""}`}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
          onChange={(event) => {
            const selected = event.target.files?.[0];
            if (!selected) return;
            if (!["image/png", "image/jpeg"].includes(selected.type) || selected.size > MAX_IMAGE_SIZE) {
              setError("20MB 이하의 PNG 또는 JPG 파일을 선택해주세요.");
              event.target.value = "";
              return;
            }
            setError("");
            onChange(selected);
          }} />
      </label>
      {file && <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-control border border-theme-border p-3">
        <img ref={previewRef} alt="선택한 사진 미리보기" className="h-20 w-20 shrink-0 rounded object-contain" />
        <p className="min-w-0 flex-1 text-sm leading-5 text-theme-secondary [overflow-wrap:anywhere]">{file.name}</p>
        <Button variant="ghost" disabled={disabled} onClick={() => {
          onChange(null); setError("");
          if (inputRef.current) inputRef.current.value = "";
        }}><X className="h-4 w-4" aria-hidden="true" />선택 취소</Button>
      </div>}
      {error && <p id={`${id}-error`} role="alert" className="text-sm leading-5 text-theme-danger">{error}</p>}
    </div>
  );
}
