export default function PageContainer({ children, width = "reading", className = "", ...props }) {
  const widths = { recruitment: "max-w-[880px]", browse: "ui-width-browse", settings: "ui-width-settings", reading: "ui-width-reading", auth: "ui-width-auth" };
  return <main {...props} className={`ui-page ${className}`}><div className={`ui-container ${widths[width] ?? widths.reading}`}>{children}</div></main>;
}
