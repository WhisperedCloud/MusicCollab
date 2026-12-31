"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

// A window over the page, built on the browser's own <dialog>. Escape, the close button and a click outside all close it.
export function Dialog({ open, onClose, title, width, children }: { open: boolean; onClose: () => void; title: string; width?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={heading}
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      style={width ? ({ "--dialog-width": width } as React.CSSProperties) : undefined}
    >
      {open && (
        <div className="p-5 md:p-6 overflow-y-auto max-h-[calc(100dvh-2rem)]">
          <div className="flex items-start justify-between gap-4 pb-4 mb-5 border-b border-ink">
            <h2 id={heading} className="t-h3">{title}</h2>
            <button type="button" className="icon-btn -m-2.5" aria-label="Close" onClick={onClose}><X size={18} /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
