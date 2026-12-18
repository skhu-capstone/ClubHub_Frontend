import { useId } from "react";

export default function EditInputLabel({
  label = "라벨", value = "", placeholder = "내용을 입력해주세요", onChange,
  textarea = false, className = "", disabled = false, id, helpText, error, ...inputProps
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy = [inputProps["aria-describedby"], helpText && `${inputId}-help`, error && `${inputId}-error`].filter(Boolean).join(" ") || undefined;
  const props = {
    ...inputProps, id: inputId, value: value ?? "", placeholder, onChange, disabled,
    "aria-invalid": error ? true : inputProps["aria-invalid"],
    "aria-describedby": describedBy,
    className: `ui-input ${textarea ? "min-h-30 resize-y" : ""}`,
  };
  return (
    <div className={`flex w-full min-w-0 flex-col gap-2 ${className}`}>
      <label htmlFor={inputId} className="ui-label">{label}</label>
      {textarea ? <textarea {...props} /> : <input type="text" {...props} />}
      {helpText && <p id={`${inputId}-help`} className="ui-help">{helpText}</p>}
      {error && <p id={`${inputId}-error`} className="text-sm leading-5 text-theme-danger-foreground" role="alert">{error}</p>}
    </div>
  );
}
