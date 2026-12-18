import { useLayoutEffect, useRef } from "react";

export default function AccessibleDialog({
  children,
  className,
  onClose,
  isPending = false,
  labelledBy,
  describedBy,
  initialFocus = "[data-dialog-initial-focus]",
}) {
  const dialogRef = useRef(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement;
    dialog.showModal();
    const target = dialog.querySelector(initialFocus);
    (target || dialog).focus();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus({ preventScroll: true });
      }
    };
  }, [initialFocus]);

  return (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      aria-busy={isPending}
      className={`ui-dialog ${className ?? ""}`}
      style={{ margin: 0, width: "100%", maxWidth: "none", height: "100%", maxHeight: "none", border: 0, padding: 16, background: "var(--ui-scrim)" }}
      onCancel={(event) => {
        event.preventDefault();
        if (!isPending) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !isPending) onClose();
      }}
    >
      {children}
    </dialog>
  );
}
