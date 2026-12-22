import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../hooks/useTheme.js";

export default function ThemeSwitcher({ onSurface = false }) {
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const nextLabel = isDark ? "라이트" : "다크";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={`테마 변경, 현재 ${isDark ? "다크" : "라이트"} 모드`}
      title={`${nextLabel} 모드로 전환`}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className={`theme-toggle relative h-11 w-16 shrink-0 cursor-pointer rounded-full border border-current/30 focus-visible:outline-2 focus-visible:outline-offset-2 ${onSurface ? "text-theme-secondary focus-visible:outline-theme-focus" : "text-theme-header-text focus-visible:outline-theme-header-text"}`}
    >
      <Sun size={16} className="absolute top-1/2 -translate-y-1/2 left-2" aria-hidden="true" />
      <Moon size={16} className="absolute top-1/2 -translate-y-1/2 right-2" aria-hidden="true" />
      <span className={`theme-toggle-thumb ${isDark ? "theme-toggle-thumb-dark" : ""}`} aria-hidden="true">
        <Sun size={18} className={`theme-toggle-icon ${isDark ? "theme-toggle-icon-hidden" : ""}`} />
        <Moon size={18} className={`theme-toggle-icon ${isDark ? "" : "theme-toggle-icon-hidden"}`} />
      </span>
    </button>
  );
}
