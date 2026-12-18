import { useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

export default function RouteContent({ children }) {
  const { pathname } = useLocation();
  const contentRef = useRef(null);
  const previousPath = useRef(pathname);

  useLayoutEffect(() => {
    if (previousPath.current !== pathname) {
      contentRef.current?.focus({ preventScroll: true });
      previousPath.current = pathname;
    }
  }, [pathname]);

  return <div id="main-content" ref={contentRef} tabIndex={-1} aria-label="본문">{children}</div>;
}
