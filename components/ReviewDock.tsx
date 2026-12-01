"use client";

import { useState, type ReactNode } from "react";

/** 宽屏时审核卡在右侧栏；窄屏收成左下角的开关，不挡正文。 */
export function ReviewDock({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className={open ? "review-dock open" : "review-dock"}>{children}</div>
      <button
        type="button"
        className="review-tab"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? "收起" : "审核"}
      </button>
    </>
  );
}
