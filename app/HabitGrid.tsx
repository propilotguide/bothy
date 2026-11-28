"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check } from "lucide-react";
import { toggleHabit } from "./actions";
import { STEPS_GOAL, type HabitView } from "@/lib/types";
import HabitIcon from "./HabitIcon";

type Props = {
  day: string;
  weekDays: string[]; // Sunday to Saturday
  habits: HabitView[];
  steps: number | null;
};

/** How long a just-tapped row stays put before it slides to its new place. */
const SETTLE_MS = 700;

function orderOf(habits: HabitView[], done: Record<string, boolean>) {
  // Not-done first, each group in the user's own order.
  return [...habits].sort((a, b) => Number(!!done[a.id]) - Number(!!done[b.id])).map((h) => h.id);
}

export default function HabitGrid({ day, weekDays, habits, steps }: Props) {
  const [done, setDone] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(habits.map((h) => [h.id, h.done]))
  );
  const [order, setOrder] = useState<string[]>(() =>
    orderOf(habits, Object.fromEntries(habits.map((h) => [h.id, h.done])))
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function settle(next: Record<string, boolean>) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOrder(orderOf(habits, next)), SETTLE_MS);
  }

  function toggle(h: HabitView) {
    const nextVal = !done[h.id];
    const next = { ...done, [h.id]: nextVal };
    setDone(next); // optimistic
    settle(next);
    setBusy(h.id);
    setError(null);
    startTransition(async () => {
      try {
        await toggleHabit(h.id, day, nextVal);
      } catch {
        const back = { ...next, [h.id]: !nextVal };
        setDone(back);
        settle(back);
        setError("Couldn't save. Check your connection and tap again.");
      } finally {
        setBusy(null);
      }
    });
  }

  const byId = new Map(habits.map((h) => [h.id, h]));

  return (
    <>
      <ul className="rows">
        {order.map((id) => {
          const h = byId.get(id);
          if (!h) return null;
          const isDone = !!done[h.id];
          const count = h.weekOther + (isDone ? 1 : 0);
          const hit = count >= h.target;
          let right = hit ? "Target hit" : `${count} of ${h.target}`;
          if (h.auto === "steps" && !isDone && steps != null) {
            right = `${(steps / 1000).toFixed(1)}k of ${STEPS_GOAL / 1000}k`;
          }
          const filled = new Set(h.weekDays);
          if (isDone) filled.add(day);
          return (
            <li key={h.id}>
              <button
                type="button"
                className={`row${isDone ? " done" : ""}`}
                aria-pressed={isDone}
                aria-busy={busy === h.id}
                onClick={() => toggle(h)}
              >
                <span className="row-icon">
                  <HabitIcon name={h.name} slug={h.slug} />
                </span>
                <span className="row-main">
                  <span className="row-name">{h.name}</span>
                  <span className="row-meta">
                    <span className="row-dots" aria-label={`${count} of ${h.target} this week`}>
                      {weekDays.map((d) => (
                        <i key={d} className={`${filled.has(d) ? "on" : ""}${d === day ? " today" : ""}`} />
                      ))}
                    </span>
                    <span className={`row-count${hit ? " hit" : ""}`}>{right}</span>
                  </span>
                </span>
                <span className="row-check" aria-hidden="true">
                  <Check size={18} strokeWidth={3} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
