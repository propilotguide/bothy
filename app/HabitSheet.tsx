"use client";

import { useEffect, useState, useTransition } from "react";
import { addHabit, updateHabit, type HabitPatch } from "./habits/actions";
import { ICONS, ICON_KEYS, guessIcon } from "./HabitIcon";

export type SheetHabit = { id: string; name: string; slug: string; target: number; icon: string | null };

type Props = {
  /** The habit to edit, or null to add a new one. */
  habit: SheetHabit | null;
  onClose: () => void;
  onSaved: () => void;
};

/** Bottom sheet on Today for a quick edit (hold a row) or a new habit (the add row). */
export default function HabitSheet({ habit, onClose, onSaved }: Props) {
  const adding = habit === null;
  const [name, setName] = useState(habit?.name ?? "");
  const [target, setTarget] = useState(habit?.target ?? 3);
  const [icon, setIcon] = useState<string | null>(
    habit ? (habit.icon && ICONS[habit.icon] ? habit.icon : guessIcon(habit.name, habit.slug)) : null
  );
  const [iconTouched, setIconTouched] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // While adding, suggest an icon from the name until one is tapped.
  const shownIcon = adding && !iconTouched ? guessIcon(name, "") : icon;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  function save() {
    const n = name.trim();
    if (!n) {
      setError("Give the habit a name.");
      return;
    }
    setError(null);
    start(async () => {
      try {
        if (adding) {
          const res = await addHabit({ name: n, weekly_target: target, travel_ok: true, icon: shownIcon });
          if (res.error) {
            setError(res.error);
            return;
          }
        } else {
          const p: HabitPatch = {};
          if (n !== habit.name) p.name = n;
          if (target !== habit.target) p.weekly_target = target;
          if (iconTouched && icon !== habit.icon) p.icon = icon;
          if (Object.keys(p).length) await updateHabit(habit.id, p);
        }
        onSaved();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't save. Try again.");
      }
    });
  }

  function archive() {
    if (!habit) return;
    start(async () => {
      try {
        await updateHabit(habit.id, { archived: true });
        onSaved();
      } catch {
        setError("Couldn't archive. Try again.");
      }
    });
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-grip" aria-hidden="true" />
        <div className="sheet-head">
          <h2 id="sheet-title" className="sheet-title">{adding ? "New habit" : "Edit habit"}</h2>
          <button type="button" className="link-btn" onClick={onClose}>Cancel</button>
        </div>

        <label className="sr-only" htmlFor="sheet-name">Habit name</label>
        <input
          id="sheet-name"
          className="edit-name"
          placeholder="Sleep score 85+"
          value={name}
          maxLength={40}
          autoFocus={adding}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
        />

        <div className="edit-line">
          <span className="muted">Weekly target</span>
          <div className="stepper" role="group" aria-label="Weekly target">
            <button type="button" aria-label="Fewer per week" disabled={target <= 1} onClick={() => setTarget(target - 1)}>−</button>
            <span aria-live="polite">{target} / week</span>
            <button type="button" aria-label="More per week" disabled={target >= 7} onClick={() => setTarget(target + 1)}>+</button>
          </div>
        </div>

        <div className="icon-grid" role="group" aria-label="Icon">
          {ICON_KEYS.map((k) => {
            const { Icon, label } = ICONS[k];
            return (
              <button
                key={k}
                type="button"
                className={k === shownIcon ? "on" : ""}
                aria-label={label}
                aria-pressed={k === shownIcon}
                onClick={() => {
                  setIcon(k);
                  setIconTouched(true);
                }}
              >
                <Icon size={20} strokeWidth={2.2} aria-hidden="true" />
              </button>
            );
          })}
        </div>

        {error && <p className="error" role="alert">{error}</p>}

        <button className="btn" type="button" disabled={pending || !name.trim()} onClick={save}>
          {pending ? "Saving…" : adding ? "Add habit" : "Save"}
        </button>

        {!adding && (
          <div className="sheet-foot">
            {confirmArchive ? (
              <>
                <span className="muted">Archive keeps its history.</span>
                <span style={{ display: "flex", gap: 12 }}>
                  <button type="button" className="link-btn" onClick={() => setConfirmArchive(false)}>Keep</button>
                  <button type="button" className="link-btn danger" disabled={pending} onClick={archive}>Archive</button>
                </span>
              </>
            ) : (
              <button type="button" className="link-btn" onClick={() => setConfirmArchive(true)}>Archive habit</button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
