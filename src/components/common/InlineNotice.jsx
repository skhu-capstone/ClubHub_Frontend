import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { createElement } from "react";

export default function InlineNotice({ children, type = "info", className = "", ...props }) {
  const variants = { info: ["ui-notice-info", Info], success: ["ui-notice-success", CircleCheck], warning: ["ui-notice-warning", TriangleAlert], error: ["ui-notice-error", CircleAlert] };
  const [style, icon] = variants[type] ?? variants.info;
  return (
    <div role={type === "error" ? "alert" : "status"} {...props} className={`ui-notice ${style} ${className}`}>
      {createElement(icon, { className: "h-5 w-5 shrink-0", "aria-hidden": true })}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
