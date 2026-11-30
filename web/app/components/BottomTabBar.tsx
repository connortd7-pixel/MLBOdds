"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isActive, NAV } from "./nav";

/** App-style tab bar fixed to the bottom of the screen on phones (hidden on wider screens via CSS). */
export default function BottomTabBar() {
  const pathname = usePathname();
  return (
    <nav className="tab-bar" aria-label="Main">
      {NAV.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link key={item.href} href={item.href} className="tab" aria-current={active ? "page" : undefined}>
            {item.icon}
            <span className="tab-label">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
