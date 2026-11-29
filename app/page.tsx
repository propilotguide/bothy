import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { addDays, formatLong, formatSleep, isIsoDay, todayIn, weekStart } from "@/lib/dates";
import type { Habit, HabitView } from "@/lib/types";
import HabitGrid from "./HabitGrid";
import DayEntry from "./DayEntry";
import Reflection from "./Reflection";
import WeekStrip, { type StripDay } from "./WeekStrip";

export const dynamic = "force-dynamic";

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null; // proxy redirects to /login

  const { data: profile } = await supabase.from("profiles").select("tz").eq("id", user.id).maybeSingle();
  const tz = profile?.tz ?? "America/Los_Angeles";
  const today = todayIn(tz);
  const yesterday = addDays(today, -1);

  // Only today and yesterday are editable here: yesterday covers a sweep after midnight.
  const requested = (await searchParams).day;
  const day = requested && isIsoDay(requested) && requested === yesterday ? yesterday : today;

  const start = weekStart(day);
  const end = addDays(start, 6);
  const sameDayLastYear = `${Number(day.slice(0, 4)) - 1}${day.slice(4)}`;
  const lastYear = isIsoDay(sameDayLastYear) ? sameDayLastYear : addDays(day, -365); // Feb 29

  const isSunday = new Date(day + "T00:00:00Z").getUTCDay() === 0;

  const [{ data: habits }, { data: checkins }, { data: dayRows }, { data: week }] = await Promise.all([
    supabase
      .from("habits")
      .select("id, slug, name, weekly_target, travel_ok, auto_source, sort, icon, when_cue, because, hard_day")
      .eq("archived", false)
      .order("sort"),
    supabase.from("checkins").select("habit_id, day, hard_day").gte("day", start).lte("day", end),
    supabase.from("days").select("day, words, rating, sleep_minutes, steps").in("day", [day, lastYear]),
    supabase.from("weeks").select("reflection").eq("week_start", start).maybeSingle(),
  ]);

  const entry = dayRows?.find((d) => d.day === day);
  const memory = dayRows?.find((d) => d.day === lastYear && d.words);

  const views: HabitView[] = ((habits ?? []) as Habit[]).map((h) => {
    const mine = (checkins ?? []).filter((c) => c.habit_id === h.id);
    const done = mine.some((c) => c.day === day);
    return {
      weekDays: mine.filter((c) => c.day !== day).map((c) => c.day),
      id: h.id,
      name: h.name,
      slug: h.slug,
      target: h.weekly_target,
      done,
      weekOther: mine.length - (done ? 1 : 0),
      weekOtherHard: mine.filter((c) => c.day !== day && c.hard_day).length,
      hard: mine.some((c) => c.day === day && c.hard_day),
      auto: h.auto_source,
      icon: h.icon,
      whenCue: h.when_cue,
      because: h.because,
      hardDay: h.hard_day,
    };
  });

  const sleep = formatSleep(entry?.sleep_minutes);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const total = views.length || 1;
  const strip: StripDay[] = weekDays.map((d) => {
    const n = (checkins ?? []).filter((c) => c.day === d && views.some((v) => v.id === c.habit_id)).length;
    return {
      day: d,
      label: "SMTWTFS"[new Date(d + "T00:00:00Z").getUTCDay()],
      date: Number(d.slice(8)),
      ratio: Math.min(1, n / total),
      href: d === today ? "/" : d === yesterday ? `/?day=${yesterday}` : null,
      selected: d === day,
      future: d > today,
    };
  });
  const doneCount = views.filter((v) => v.done).length;
  const yesterdayOffStrip = day === today && !weekDays.includes(yesterday);

  return (
    <>
      <div className="top">
        <div>
          <div className="eyebrow">{formatLong(day)}</div>
          <h1 className="title">{day === today ? "Today" : "Yesterday"}</h1>
        </div>
        <div>
          <div className="score" aria-label={`${doneCount} of ${views.length} done`}>
            {doneCount}
            <span>/{views.length}</span>
          </div>
          <div className="score-label">done</div>
        </div>
      </div>

      {(sleep || entry?.steps != null || yesterdayOffStrip || day === yesterday) && (
        <div className="stats-line">
          {sleep && <span>Slept {sleep}</span>}
          {entry?.steps != null && <span>{entry.steps.toLocaleString()} steps</span>}
          {yesterdayOffStrip && <Link href={`/?day=${yesterday}`} replace>Log yesterday</Link>}
          {day === yesterday && <Link href="/" replace>Back to today</Link>}
        </div>
      )}

      <WeekStrip days={strip} />

      <HabitGrid
        key={`${day}|${views.map((v) => `${v.id}:${v.name}:${v.icon}:${v.target}:${v.whenCue}:${v.because}:${v.hardDay}`).join(",")}`}
        day={day} habits={views} steps={entry?.steps ?? null} />

      <DayEntry
        key={`entry-${day}`}
        day={day}
        initialWords={entry?.words ?? ""}
        initialRating={entry?.rating ?? null}
      />

      {isSunday && <Reflection key={`week-${start}`} weekStart={start} initial={week?.reflection ?? ""} />}

      {memory && (
        <div className="card">
          <div className="memory-label">One year ago today</div>
          <div className="memory-text">{memory.words}</div>
        </div>
      )}

    </>
  );
}
