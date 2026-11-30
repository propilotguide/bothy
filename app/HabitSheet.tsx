"use client";

import { Fragment, useEffect, useRef, useState, useTransition } from "react";
import { addHabit, updateHabit, type HabitPatch } from "./habits/actions";
import { ICONS, ICON_KEYS, guessIcon } from "./HabitIcon";
import HabitPage from "./HabitPage";

export type SheetHabit = {
  id: string;
  name: string;
  slug: string;
  target: number;
  icon: string | null;
  whenCue: string | null;
  because: string | null;
  hardDay: string | null;
};

/**
 * Bothy's habit breakdown: why it matters, when, and the weekly target (plus an optional hard-day version).
 * Each part asks a plain question and offers sentence starters, so it's quick to write and reads well to someone else.
 */
const LINES = [
  {
    key: "because",
    field: "because",
    label: "Why it matters",
    question: "Why does this habit matter to you?",
    help: "Write it so someone else would get it. Who is it for, and what changes when you do it?",
    placeholder: "I want to keep up with my kids and still be strong into my 60s.",
    starters: ["This matters because", "It's for", "When I skip it,", "A year from now,"],
    max: 280,
    multiline: true,
  },
  {
    key: "whenCue",
    field: "when_cue",
    label: "When",
    question: "When and where will you do it?",
    help: "Tie it to something that already happens in your day.",
    placeholder: "After I get home, before dinner",
    starters: ["After", "Before", "At", "When I get"],
    max: 120,
    multiline: false,
  },
  {
    key: "hardDay",
    field: "hard_day",
    label: "On a hard day",
    question: "What's the smallest version that still counts?",
    help: "Optional. For travel days, long shifts and bad nights.",
    placeholder: "20 pushups in the hotel room",
    starters: ["Just", "10 minutes of", "Even on the road,"],
    max: 120,
    multiline: false,
  },
] as const;
export type LineKey = (typeof LINES)[number]["key"];

type Props = {
  /** The habit to show, or null to add a new one. */
  habit: SheetHabit | null;
  /** The day Today is showing; progress is as of this day. */
  day: string;
  /** Whether the habit is logged for `day`, and as which version (habit page only). */
  today?: { done: boolean; hard: boolean };
  /** Logs `day` as the hard-day version (true) or the full habit (false). */
  onLogVersion?: (asHard: boolean) => Promise<void>;
  onClose: () => void;
  onSaved: () => void;
};

/** Bottom sheet on Today: a habit's page (tap a row), its edit form, or a new habit (the add row). */
export default function HabitSheet({ habit, day, today, onLogVersion, onClose, onSaved }: Props) {
  const adding = habit === null;
  const [mode, setMode] = useState<"view" | "edit">(adding ? "edit" : "view");
  // Which part to jump to when opening the form from a prompt on the habit page.
  const [focus, setFocus] = useState<LineKey | null>(null);
  const fieldRefs = useRef<Partial<Record<LineKey, HTMLInputElement | HTMLTextAreaElement | null>>>({});
  const [name, setName] = useState(habit?.name ?? "");
  const [target, setTarget] = useState(habit?.target ?? 3);
  const [icon, setIcon] = useState<string | null>(
    habit ? (habit.icon && ICONS[habit.icon] ? habit.icon : guessIcon(habit.name, habit.slug)) : null
  );
  const [iconTouched, setIconTouched] = useState(false);
  const [iconsOpen, setIconsOpen] = useState(false);
  const [lines, setLines] = useState<Record<LineKey, string>>({
    whenCue: habit?.whenCue ?? "",
    because: habit?.because ?? "",
    hardDay: habit?.hardDay ?? "",
  });
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // While adding, suggest an icon from the name until one is tapped.
  const shownIcon = adding && !iconTouched ? guessIcon(name, "") : icon;
  const ShownIcon = shownIcon && ICONS[shownIcon] ? ICONS[shownIcon].Icon : null;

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

  useEffect(() => {
    if (mode !== "edit" || !focus) return;
    const el = fieldRefs.current[focus];
    el?.focus();
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [mode, focus]);

  /** Adds a sentence starter to a part and puts the cursor after it. */
  function addStarter(key: LineKey, starter: string, max: number) {
    const cur = lines[key].trimEnd();
    const next = (cur ? `${cur} ${starter} ` : `${starter} `).slice(0, max);
    setLines({ ...lines, [key]: next });
    requestAnimationFrame(() => {
      const el = fieldRefs.current[key];
      if (!el) return;
      el.focus();
      el.setSelectionRange(next.length, next.length);
    });
  }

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
          const res = await addHabit({
            name: n,
            weekly_target: target,
            travel_ok: true,
            icon: shownIcon,
            when_cue: lines.whenCue,
            because: lines.because,
            hard_day: lines.hardDay,
          });
          if (res.error) {
            setError(res.error);
            return;
          }
        } else {
          const p: HabitPatch = {};
          if (n !== habit.name) p.name = n;
          if (target !== habit.target) p.weekly_target = target;
          if (iconTouched && icon !== habit.icon) p.icon = icon;
          for (const l of LINES) {
            const v = lines[l.key].trim();
            if (v !== (habit[l.key] ?? "")) p[l.field] = v || null;
          }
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

  if (mode === "view" && habit) {
    return (
      <div className="sheet-backdrop" onClick={onClose}>
        <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" onClick={(e) => e.stopPropagation()}>
          <div className="sheet-grip" aria-hidden="true" />
          <HabitPage
            habit={habit}
            day={day}
            today={today}
            onLogVersion={onLogVersion}
            onEdit={(part?: LineKey) => {
              setFocus(part ?? null);
              setMode("edit");
            }}
            onClose={onClose}
          />
        </div>
      </div>
    );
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
          <button type="button" className="link-btn" onClick={adding ? onClose : () => setMode("view")}>
            {adding ? "Cancel" : "Back"}
          </button>
        </div>

        {/* Icon sits beside the name; tap it to open the picker, which closes once one is chosen. */}
        <div className="name-row">
          <button
            type="button"
            className={`icon-btn${iconsOpen ? " open" : ""}`}
            aria-label="Change icon"
            aria-expanded={iconsOpen}
            onClick={() => setIconsOpen((o) => !o)}
          >
            {ShownIcon && <ShownIcon size={22} strokeWidth={2.2} aria-hidden="true" />}
          </button>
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
        </div>
        {iconsOpen && (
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
                    setIconsOpen(false);
                  }}
                >
                  <Icon size={18} strokeWidth={2.2} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        )}

        {LINES.map((l, i) => (
          <Fragment key={l.key}>
          <div className="part">
            <label className="part-q" htmlFor={`part-${l.key}`}>
              <span className="part-n">{i === 2 ? "+" : i + 1}</span>
              {l.question}
            </label>
            <p className="part-help">{l.help}</p>
            {l.multiline ? (
              <textarea
                id={`part-${l.key}`}
                ref={(el) => { fieldRefs.current[l.key] = el; }}
                className="part-input"
                rows={3}
                value={lines[l.key]}
                placeholder={l.placeholder}
                maxLength={l.max}
                onChange={(e) => setLines({ ...lines, [l.key]: e.target.value })}
              />
            ) : (
              <input
                id={`part-${l.key}`}
                ref={(el) => { fieldRefs.current[l.key] = el; }}
                className="part-input"
                value={lines[l.key]}
                placeholder={l.placeholder}
                maxLength={l.max}
                onChange={(e) => setLines({ ...lines, [l.key]: e.target.value })}
              />
            )}
            <div className="starters" role="group" aria-label="Sentence starters">
              {l.starters.map((st) => (
                <button key={st} type="button" onClick={() => addStarter(l.key, st, l.max)}>
                  {st}…
                </button>
              ))}
              {l.multiline && lines[l.key].length > l.max - 60 && (
                <span className="part-count">{l.max - lines[l.key].length} left</span>
              )}
            </div>
          </div>
            {i === 1 && (
              <div className="part">
                <div className="part-q">
                  <span className="part-n">3</span>
                  How many days a week is realistic?
                </div>
                <p className="part-help">Pick a number you&apos;ll actually hit. You can raise it later.</p>
                <div className="stepper" role="group" aria-label="Weekly target">
                  <button type="button" aria-label="Fewer per week" disabled={target <= 1} onClick={() => setTarget(target - 1)}>−</button>
                  <span aria-live="polite">{target} / week</span>
                  <button type="button" aria-label="More per week" disabled={target >= 7} onClick={() => setTarget(target + 1)}>+</button>
                </div>
              </div>
            )}
          </Fragment>
        ))}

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
