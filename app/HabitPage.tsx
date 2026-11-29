"use client";

import { useEffect, useState, useTransition } from "react";
import HabitIcon from "./HabitIcon";
import { habitProgress, type HabitProgress } from "./habits/progress";
import type { SheetHabit } from "./HabitSheet";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function shortDate(day: string): string {
  return `${MONTHS[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8, 10))}`;
}

/** The habit's own page (hold a row): its lines in Kyle's words, stones laid and recent weeks. */
export default function HabitPage({
  habit,
  day,
  today,
  onLogVersion,
  onEdit,
  onClose,
}: {
  habit: SheetHabit;
  day: string;
  today?: { done: boolean; hard: boolean };
  onLogVersion?: (asHard: boolean) => Promise<void>;
  onEdit: () => void;
  onClose: () => void;
}) {
  const [p, setP] = useState<HabitProgress | null>(null);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [logError, setLogError] = useState<string | null>(null);
  const [logging, startLog] = useTransition();

  function logVersion(asHard: boolean) {
    if (!onLogVersion) return;
    setLogError(null);
    startLog(async () => {
      try {
        await onLogVersion(asHard);
        setReload((n) => n + 1); // refresh stones laid and the week grid
      } catch {
        setLogError("Couldn't save. Check your connection and try again.");
      }
    });
  }

  useEffect(() => {
    let live = true;
    habitProgress(habit.id, day, habit.target)
      .then((r) => live && setP(r))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [habit.id, day, habit.target, reload]);

  const parts = [
    habit.whenCue && { k: "When", v: habit.whenCue },
    habit.because && { k: "because", v: habit.because },
    habit.hardDay && { k: "on a hard day", v: habit.hardDay },
  ].filter(Boolean) as { k: string; v: string }[];

  return (
    <>
      <div className="hp-head">
        <span className="row-icon">
          <HabitIcon name={habit.name} slug={habit.slug} icon={habit.icon} />
        </span>
        <h2 id="sheet-title" className="sheet-title hp-name">{habit.name}</h2>
        <button type="button" className="hp-edit" onClick={onEdit}>Edit</button>
        <button type="button" className="hp-close" aria-label="Close" onClick={onClose}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>

      {parts.length > 0 ? (
        <p className="hp-line">
          {parts.map((x, i) => (
            <span key={x.k}>
              {i > 0 && " · "}
              <span className="hp-k">{x.k}</span> {x.v}
            </span>
          ))}
        </p>
      ) : (
        <button type="button" className="hp-prompt" onClick={onEdit}>
          Add when, because and a hard-day version
        </button>
      )}

      {habit.hardDay && today && onLogVersion && (
        <div className={`hp-hard${today.done && today.hard ? " on" : ""}`}>
          {today.done && today.hard ? (
            <>
              <div>
                <div className="hp-label">Logged as the hard-day version</div>
                <div className="hp-hard-text">{habit.hardDay}</div>
              </div>
              <button type="button" className="link-btn" disabled={logging} onClick={() => logVersion(false)}>
                Did the full habit
              </button>
            </>
          ) : today.done ? (
            <>
              <div>
                <div className="hp-label">Logged · full habit</div>
                <div className="hp-hard-text">Hard day? {habit.hardDay}</div>
              </div>
              <button type="button" className="link-btn" disabled={logging} onClick={() => logVersion(true)}>
                Switch
              </button>
            </>
          ) : (
            <button type="button" className="hp-hard-btn" disabled={logging} onClick={() => logVersion(true)}>
              <span className="hp-label">{logging ? "Logging…" : "Log the hard-day version"}</span>
              <span className="hp-hard-text">{habit.hardDay}</span>
            </button>
          )}
        </div>
      )}
      {logError && <p className="error" role="alert">{logError}</p>}

      {failed ? (
        <p className="error" role="alert">Couldn&apos;t load progress. Close and hold the row again.</p>
      ) : !p ? (
        <div className="hp-card hp-loading" aria-busy="true">Loading…</div>
      ) : (
        <>
          <div className="hp-card hp-stats">
            <div>
              <div className="hp-label">Stones laid{p.since ? ` · since ${shortDate(p.since)}` : ""}</div>
              <div className="hp-big">{p.stones}</div>
              {p.hardStones > 0 && <div className="hp-label">{p.hardStones} on hard days</div>}
            </div>
            <div style={{ textAlign: "right" }}>
              <div className="hp-label">Target hit</div>
              <div className="hp-mid">
                {p.counted ? `${p.hit} of ${p.counted === 1 ? "1 week" : `last ${p.counted} weeks`}` : "First week"}
              </div>
            </div>
          </div>

          <div className="hp-card">
            <div className="hp-label" style={{ marginBottom: 10 }}>
              Last {p.weeks.length} weeks · {habit.target} a week
            </div>
            <div className="hp-weeks" role="img" aria-label={`Check-ins per week for the last ${p.weeks.length} weeks`}>
              {p.weeks.map((w, i) => {
                const now = i === p.weeks.length - 1;
                const slots = Math.max(habit.target, w.count);
                return (
                  <div key={w.start} className={`hp-week${w.before ? " before" : ""}${now ? " now" : ""}`}>
                    {Array.from({ length: slots }, (_, j) => (
                      <i key={j} className={j < w.count - w.hard ? "on" : j < w.count ? "on hard" : ""} />
                    ))}
                  </div>
                );
              })}
            </div>
            <div className="hp-axis">
              <span>{shortDate(p.weeks[0].start)}</span>
              <span>This week</span>
            </div>
          </div>
        </>
      )}
    </>
  );
}
