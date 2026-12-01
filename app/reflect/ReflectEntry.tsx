"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { saveWords, setDayScale } from "../actions";
import { ENERGY_LABELS, ENTRY_MAX, MOOD_LABELS, PROMPTS } from "@/lib/journal";

type Props = { day: string; initialWords: string; initialMood: number | null; initialEnergy: number | null };
type Status = "idle" | "saving" | "saved" | "error";

const AUTOSAVE_MS = 1200;

function Scale({
  label,
  labels,
  value,
  onPick,
}: {
  label: string;
  labels: readonly string[];
  value: number | null;
  onPick: (n: number) => void;
}) {
  return (
    <div className="section">
      <h2 className="section-title">{label}</h2>
      <div className="rating" role="group" aria-label={`${label}, 1 to 5`}>
        {labels.map((l, i) => {
          const n = i + 1;
          const on = value === n;
          return (
            <button key={n} type="button" className={`rate${on ? " on" : ""}`} aria-pressed={on} aria-label={`${n}, ${l}`} onClick={() => onPick(n)}>
              <span className="rate-n">{n}</span>
              <span className="rate-l">{l}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function ReflectEntry({ day, initialWords, initialMood, initialEnergy }: Props) {
  const [mood, setMood] = useState<number | null>(initialMood);
  const [energy, setEnergy] = useState<number | null>(initialEnergy);
  const [words, setWords] = useState(initialWords);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const box = useRef<HTMLTextAreaElement>(null);
  const latest = useRef(initialWords);
  const saved = useRef(initialWords);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<Promise<void> | null>(null);

  // Saves whatever is newest; one save at a time so an older one can't land last.
  async function flush() {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (inFlight.current) await inFlight.current;
    const text = latest.current;
    if (text === saved.current) return;
    setStatus("saving");
    const run = (async () => {
      try {
        await saveWords(day, text);
        saved.current = text;
        setStatus(latest.current === text ? "saved" : "idle");
      } catch {
        setStatus("error");
      }
    })();
    inFlight.current = run;
    await run;
    inFlight.current = null;
  }

  function change(text: string) {
    latest.current = text;
    setWords(text);
    setStatus("idle");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, AUTOSAVE_MS);
  }

  // Grow the box with the writing so the page scrolls, not the box.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [words]);

  // Save on leaving the page or backgrounding the app.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      void flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pick(field: "mood" | "energy", n: number) {
    const current = field === "mood" ? mood : energy;
    const set = field === "mood" ? setMood : setEnergy;
    const next = current === n ? null : n; // tap again to clear
    set(next);
    setError(null);
    startTransition(async () => {
      try {
        await setDayScale(day, field, next);
      } catch {
        set(current);
        setError(`${field === "mood" ? "Mood" : "Energy"} didn't save. Tap again.`);
      }
    });
  }

  function addPrompt(prompt: string) {
    const base = latest.current.replace(/\s+$/, "");
    const text = `${base}${base ? "\n\n" : ""}${prompt}\n`;
    change(text);
    requestAnimationFrame(() => {
      const el = box.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(text.length, text.length);
    });
  }

  return (
    <>
      <Scale label="Mood" labels={MOOD_LABELS} value={mood} onPick={(n) => pick("mood", n)} />
      <Scale label="Energy" labels={ENERGY_LABELS} value={energy} onPick={(n) => pick("energy", n)} />
      {error && <p className="error" role="alert">{error}</p>}

      <div className="section">
        <div className="journal-head">
          <label htmlFor="entry" className="section-title">The day</label>
          <span className="journal-status" aria-live="polite">
            {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : status === "error" ? "Not saved. Keep typing to retry." : ""}
          </span>
        </div>
        <div className="prompts" role="group" aria-label="Prompts">
          {PROMPTS.map((p) => (
            <button key={p} type="button" className="prompt" onClick={() => addPrompt(p)}>
              {p}
            </button>
          ))}
        </div>
        <textarea
          id="entry"
          ref={box}
          className="journal-box"
          value={words}
          maxLength={ENTRY_MAX}
          rows={8}
          placeholder="Write it however it comes. Tap the mic on your keyboard to talk instead."
          onChange={(e) => change(e.target.value)}
          onBlur={() => void flush()}
        />
      </div>
    </>
  );
}
