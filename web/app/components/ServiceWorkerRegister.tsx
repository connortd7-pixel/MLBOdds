"use client";

import { useEffect } from "react";

/** Registers public/sw.js in production builds (offline fallback page only; see sw.js). */
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Not critical: the site works the same without it.
    });
  }, []);
  return null;
}
