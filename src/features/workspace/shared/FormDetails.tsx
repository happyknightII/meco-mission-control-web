import { useState, type ReactNode } from "react";
import "./formDetails.css";

export function FormDetails({ summary, defaultOpen = false, children }: {
  summary: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return <details className="modal-wide form-details" open={open}
    onToggle={event => setOpen(event.currentTarget.open)}
    onInvalidCapture={event => { event.currentTarget.open = true; }}>
    <summary>{summary}</summary>
    <div className="modal-form">{children}</div>
  </details>;
}
