"use client";

import React, { useEffect, useLayoutEffect, useRef } from "react";

/** Bottom sheet on a phone, centred on desktop (design system v2). The native
 *  dialog keeps the focus inside, closes on Escape and gives the focus back.
 *  `notice`: messages to show inside, since an open dialog covers the page and
 *  makes it inert, its messages included. */
export function DsSheet({ title, closeLabel, onClose, notice, footer, children }: {
  title: string; closeLabel: string; onClose: () => void; notice?: React.ReactNode; footer?: React.ReactNode; children?: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  // A layout effect: it closes the dialog while it is still in the page, which
  // is what gives the focus back to the button that opened it.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  // The same dialog can move on to another question: start at its top.
  useEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [title]);
  return (
    <dialog
      ref={ref}
      className="ds ds-sheet"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="ds-sheet-in">
        <div className="ds-sheet-head">
          <h2 className="ds-h2">{title}</h2>
          <button type="button" className="ds-back" onClick={onClose} aria-label={closeLabel}>
            <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="ds-sheet-body" ref={body}>{children}</div>
        {notice}
        {footer && <div className="ds-sheet-foot">{footer}</div>}
      </div>
    </dialog>
  );
}
