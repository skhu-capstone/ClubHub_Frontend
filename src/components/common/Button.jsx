import { Loader2 } from "lucide-react";

export default function Button({ children, variant = "primary", size = "default", pending = false, disabled = false, type = "button", className = "", ...props }) {
  const variants = { primary: "ui-button-primary", secondary: "ui-button-secondary", ghost: "ui-button-ghost", danger: "ui-button-danger" };
  const sizes = { default: "", form: "ui-button-form", icon: "ui-button-icon" };
  return (
    <button {...props} type={type} disabled={disabled || pending} aria-busy={pending || props["aria-busy"] || undefined}
      className={`ui-button ${variants[variant] ?? variants.primary} ${sizes[size] ?? ""} ${className}`}>
      {pending && <Loader2 className="h-4 w-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
