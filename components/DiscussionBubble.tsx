"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export function DiscussionBubble({
  count,
  children,
}: {
  count: number;
  children: ReactNode;
}) {
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const sync = () => setOpen(window.location.hash === "#discussion");
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      const root = rootRef.current;
      if (root && event.target instanceof Node && root.contains(event.target)) return;
      setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="talk-bubble" ref={rootRef}>
      {open ? (
        <section className="talk-panel" id={panelId} aria-label="读者讨论">
          {children}
        </section>
      ) : null}
      <button
        type="button"
        className="talk-bubble-btn"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="currentColor"
            d="M5 4.5h14a2 2 0 0 1 2 2v8.2a2 2 0 0 1-2 2H10.2L6 20.4v-3.7H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2Z"
          />
        </svg>
        <span className="sr-only">{open ? "收起读者讨论" : "打开读者讨论"}</span>
        {count > 0 ? <span className="talk-count">{count > 99 ? "99+" : count}</span> : null}
      </button>
    </div>
  );
}
