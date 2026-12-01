"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, NotebookPen, Settings } from "lucide-react";

const TABS = [
  { href: "/", label: "Today", Icon: House, match: (p: string) => p === "/" },
  { href: "/journal", label: "Journal", Icon: NotebookPen, match: (p: string) => p.startsWith("/journal") },
  { href: "/settings", label: "Settings", Icon: Settings, match: (p: string) => p.startsWith("/settings") || p.startsWith("/habits") },
];

export default function TabBar() {
  const path = usePathname() ?? "/";
  if (path.startsWith("/login") || path.startsWith("/auth") || path.startsWith("/reflect")) return null;
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map(({ href, label, Icon, match }) => {
        const on = match(path);
        return (
          <Link key={href} href={href} className={on ? "on" : undefined} aria-current={on ? "page" : undefined}>
            <Icon size={22} strokeWidth={2} aria-hidden="true" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
