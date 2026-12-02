"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** 页面真正打开后再记一次，不把预取算进 PV。 */
export function VisitBeacon() {
  const path = usePathname();
  useEffect(() => {
    if (!path || path.startsWith("/ops")) return;
    void fetch("/api/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path }),
      keepalive: true,
    }).catch(() => {});
  }, [path]);
  return null;
}
