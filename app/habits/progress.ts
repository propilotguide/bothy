"use server";

import { createClient } from "@/lib/supabase/server";
import { addDays, isIsoDay, weekStart } from "@/lib/dates";

/** How many weeks the habit page shows. */
const WEEKS = 12;
/** How many recent weeks "Target hit" looks back over. */
const HIT_WINDOW = 8;

export type HabitProgress = {
  /** Every check-in ever: stones laid. Never resets. */
  stones: number;
  /** Of those, how many were the hard-day version. */
  hardStones: number;
  /** First check-in day, or null if none yet. */
  since: string | null;
  /** Oldest to newest, the last one is the week containing `day`. */
  weeks: { start: string; count: number; hard: number; before: boolean }[];
  /** Weeks that hit the target, out of the weeks counted (see below). */
  hit: number;
  counted: number;
};

/**
 * Progress for one habit, as of `day` (the day Today is showing).
 * "Target hit" counts the last 8 weeks, skipping weeks before the first check-in.
 * The current week only counts once it's hit, so an unfinished week never reads as a miss.
 */
export async function habitProgress(habitId: string, day: string, target: number): Promise<HabitProgress> {
  if (!isIsoDay(day)) throw new Error("Bad date");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not signed in");

  const { data, error } = await supabase
    .from("checkins")
    .select("day, hard_day")
    .eq("habit_id", habitId)
    .eq("user_id", user.id)
    .lte("day", day)
    .order("day");
  if (error) throw new Error(error.message);

  const rows = (data ?? []) as { day: string; hard_day: boolean }[];
  const days = rows.map((c) => c.day);
  const since = days[0] ?? null;
  const firstWeek = since ? weekStart(since) : null;
  const thisWeek = weekStart(day);

  const perWeek = new Map<string, number>();
  const hardPerWeek = new Map<string, number>();
  for (const c of rows) {
    const w = weekStart(c.day);
    perWeek.set(w, (perWeek.get(w) ?? 0) + 1);
    if (c.hard_day) hardPerWeek.set(w, (hardPerWeek.get(w) ?? 0) + 1);
  }

  const weeks = Array.from({ length: WEEKS }, (_, i) => {
    const start = addDays(thisWeek, -7 * (WEEKS - 1 - i));
    return { start, count: perWeek.get(start) ?? 0, hard: hardPerWeek.get(start) ?? 0, before: !firstWeek || start < firstWeek };
  });

  let hit = 0;
  let counted = 0;
  for (const w of weeks.slice(-HIT_WINDOW)) {
    if (w.before) continue;
    const isHit = w.count >= target;
    if (w.start === thisWeek && !isHit) continue;
    counted++;
    if (isHit) hit++;
  }

  return { stones: days.length, hardStones: rows.filter((c) => c.hard_day).length, since, weeks, hit, counted };
}
