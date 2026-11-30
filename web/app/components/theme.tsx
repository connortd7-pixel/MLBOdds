"use client";

import { useEffect, useState } from "react";

// Light / dark / system theme. The choice is saved in localStorage and applied as
// <html data-theme="..."> (the inline script in layout.tsx applies it before first paint).

export type Theme = "system" | "light" | "dark";

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, "aria-hidden": true } as const;

export const THEMES: { value: Theme; label: string; description: string; icon: React.ReactNode }[] = [
  {
    value: "system",
    label: "System",
    description: "Match your device's setting",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" {...stroke}>
        <rect x="1.75" y="2.75" width="12.5" height="8.5" rx="1.5" />
        <path d="M5.5 13.75h5M8 11.25v2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    value: "light",
    label: "Light",
    description: "Always light",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" {...stroke}>
        <circle cx="8" cy="8" r="3" />
        <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1.06 1.06M11.54 11.54l1.06 1.06M3.4 12.6l1.06-1.06M11.54 4.46l1.06-1.06" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    value: "dark",
    label: "Dark",
    description: "Always dark",
    icon: (
      <svg width="16" height="16" viewBox="0 0 16 16" {...stroke}>
        <path d="M13.5 9.6A5.75 5.75 0 0 1 6.4 2.5a5.75 5.75 0 1 0 7.1 7.1Z" strokeLinejoin="round" />
      </svg>
    ),
  },
];

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === "system") {
    delete root.dataset.theme;
    localStorage.removeItem("theme");
  } else {
    root.dataset.theme = theme;
    localStorage.setItem("theme", theme);
  }
}

/** Current theme choice and a setter that applies and saves it. Renders "system" on the server. */
export function useTheme(): [Theme, (t: Theme) => void] {
  const [theme, setTheme] = useState<Theme>("system");
  useEffect(() => {
    const saved = document.documentElement.dataset.theme;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync with the pre-paint theme script
    if (saved === "light" || saved === "dark") setTheme(saved);
  }, []);
  return [
    theme,
    (t: Theme) => {
      setTheme(t);
      applyTheme(t);
    },
  ];
}
