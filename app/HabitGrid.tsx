"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus } from "lucide-react";
import { logHabitVersion, toggleHabit } from "./actions";
import { STEPS_GOAL, type HabitView } from "@/lib/types";
import HabitIcon from "./HabitIcon";
import HabitSheet, { type SheetHabit } from "./HabitSheet";

type Props = {
  day: string;
  habits: HabitView[];
  steps: number | null;
};

/** How long a just-tapped row stays put before it slides to its new place. */
const SETTLE_MS = 700;
/** Holding a row this long opens its edit sheet instead of logging it. */
const HOLD_MS = 450;

function orderOf(habits: HabitView[], done: Record<string, boolean>) {
  // Not-done first, each group in the user's own order.
  return [...habits].sort((a, b) => Number(!!done[a.id]) - Number(!!done[b.id])).map((h) => h.id);
}

export default function HabitGrid({ day, habits, steps }: Props) {
  const [done, setDone] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(habits.map((h) => [h.id, h.done]))
  );
  const [order, setOrder] = useState<string[]>(() =>
    orderOf(habits, Object.fromEntries(habits.map((h) => [h.id, h.done])))
  );
  const [hard, setHard] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(habits.map((h) => [h.id, h.hard]))
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();
  // undefined = closed, null = adding, a habit = editing it.
  const [sheet, setSheet] = useState<SheetHabit | null | undefined>(undefined);
  const hold = useRef<{ t: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const held = useRef(false);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    if (hold.current) clearTimeout(hold.current.t);
  }, []);

  function startHold(h: HabitView, e: React.PointerEvent) {
    held.current = false;
    if (hold.current) clearTimeout(hold.current.t);
    const t = setTimeout(() => {
      held.current = true;
      hold.current = null;
      navigator.vibrate?.(10);
      setSheet({
        id: h.id,
        name: h.name,
        slug: h.slug,
        target: h.target,
        icon: h.icon,
        whenCue: h.whenCue,
        because: h.because,
        hardDay: h.hardDay,
      });
    }, HOLD_MS);
    hold.current = { t, x: e.clientX, y: e.clientY };
  }

  function moveHold(e: React.PointerEvent) {
    // Scrolling cancels the hold.
    if (hold.current && Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > 10) endHold();
  }

  function endHold() {
    if (hold.current) clearTimeout(hold.current.t);
    hold.current = null;
  }

  function settle(next: Record<string, boolean>) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOrder(orderOf(habits, next)), SETTLE_MS);
  }

  function toggle(h: HabitView) {
    const nextVal = !done[h.id];
    const next = { ...done, [h.id]: nextVal };
    setDone(next); // optimistic
    settle(next);
    const wasHard = !!hard[h.id];
    if (!nextVal) setHard((m) => ({ ...m, [h.id]: false })); // un-logging clears the hard-day mark
    setBusy(h.id);
    setError(null);
    startTransition(async () => {
      try {
        await toggleHabit(h.id, day, nextVal);
      } catch {
        const back = { ...next, [h.id]: !nextVal };
        setDone(back);
        settle(back);
        setHard((m) => ({ ...m, [h.id]: wasHard }));
        setError("Couldn't save. Check your connection and tap again.");
      } finally {
        setBusy(null);
      }
    });
  }

  /** From the habit page: log the day as the hard-day version, or switch it back to the full habit. */
  async function logVersion(id: string, asHard: boolean) {
    const before = { done: !!done[id], hard: !!hard[id] };
    const next = { ...done, [id]: true };
    setDone(next);
    setHard((m) => ({ ...m, [id]: asHard }));
    settle(next);
    setError(null);
    try {
      await logHabitVersion(id, day, asHard);
    } catch (e) {
      const back = { ...done, [id]: before.done };
      setDone(back);
      setHard((m) => ({ ...m, [id]: before.hard }));
      settle(back);
      throw e;
    }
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
          const isHard = isDone && !!hard[h.id];
          const hardCount = h.weekOtherHard + (isHard ? 1 : 0);
          const hit = count >= h.target;
          let right = hit ? "Target hit" : `${count} of ${h.target}`;
          if (h.auto === "steps" && !isDone && steps != null) {
            right = `${(steps / 1000).toFixed(1)}k of ${STEPS_GOAL / 1000}k`;
          }
          return (
            <li key={h.id}>
              <button
                type="button"
                className={`row${isDone ? " done" : ""}`}
                aria-pressed={isDone}
                aria-busy={busy === h.id}
                onClick={() => {
                  if (held.current) {
                    held.current = false; // the hold opened the sheet; don't also log it
                    return;
                  }
                  toggle(h);
                }}
                onPointerDown={(e) => startHold(h, e)}
                onPointerMove={moveHold}
                onPointerUp={endHold}
                onPointerCancel={endHold}
                onPointerLeave={endHold}
                onContextMenu={(e) => e.preventDefault()}
              >
                <span className="row-icon">
                  <HabitIcon name={h.name} slug={h.slug} icon={h.icon} />
                </span>
                <span className="row-main">
                  <span className="row-name">{h.name}</span>
                  <span className="row-meta">
                    <span className="row-stones" aria-label={`${count} of ${h.target} this week${hardCount ? `, ${hardCount} hard-day` : ""}`}>
                      {/* One stone per weekly target; days past the target keep adding stones. */}
                      {Array.from({ length: Math.max(h.target, count) }, (_, i) => (
                        <i key={i} className={i < count - hardCount ? "on" : i < count ? "on hard" : ""} />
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
        <li>
          <button type="button" className="row-add" onClick={() => setSheet(null)}>
            <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
            Add habit
          </button>
        </li>
      </ul>
      {error && <p className="error" role="alert">{error}</p>}
      {sheet !== undefined && (
        <HabitSheet
          habit={sheet}
          today={sheet ? { done: !!done[sheet.id], hard: !!hard[sheet.id] } : undefined}
          onLogVersion={sheet ? (asHard: boolean) => logVersion(sheet.id, asHard) : undefined}
          day={day}
          onClose={() => setSheet(undefined)}
          onSaved={() => {
            setSheet(undefined);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
