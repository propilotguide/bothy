"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export type StripDay = {
  day: string;
  label: string; // "S", "M", …
  date: number;
  ratio: number; // 0–1 share of habits done
  href: string | null; // only today and yesterday open
  selected: boolean;
  future: boolean;
};

/** Sunday-to-Saturday strip with a completion ring per day. Shrinks once you scroll. */
export default function WeekStrip({ days }: { days: StripDay[] }) {
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const onScroll = () => setCompact(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav className={`week${compact ? " compact" : ""}`} aria-label="This week">
      {days.map((d) => {
        const ring = (
          <>
            <span className="week-label">{d.label}</span>
            <span
              className="week-ring"
              style={{ ["--p" as string]: `${Math.round(d.ratio * 100)}%` }}
              aria-label={`${d.label} ${d.date}: ${Math.round(d.ratio * 100)}% done`}
            >
              <span>{d.date}</span>
            </span>
          </>
        );
        const cls = `week-day${d.selected ? " selected" : ""}${d.future ? " future" : ""}`;
        return d.href ? (
          <Link key={d.day} href={d.href} className={cls} replace aria-current={d.selected ? "page" : undefined}>
            {ring}
          </Link>
        ) : (
          <div key={d.day} className={cls}>
            {ring}
          </div>
        );
      })}
    </nav>
  );
}
