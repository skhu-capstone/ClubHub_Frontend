import { useEffect, useRef } from "react";
import InlineNotice from "./InlineNotice";

export default function FormFeedback({ message, id, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    if (message) ref.current?.focus();
  }, [message]);
  if (!message) return null;
  return <InlineNotice ref={ref} tabIndex={-1} id={id} type="error" className={className}>{message}</InlineNotice>;
}
