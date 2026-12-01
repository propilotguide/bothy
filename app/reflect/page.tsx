import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { addDays, formatLong, isIsoDay, todayIn } from "@/lib/dates";
import ReflectEntry from "./ReflectEntry";

export const dynamic = "force-dynamic";

/** The evening journal: its own full-screen mode, for how the day felt, not only the habits. */
export default async function ReflectPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null; // proxy redirects to /login

  const { data: profile } = await supabase.from("profiles").select("tz").eq("id", user.id).maybeSingle();
  const today = todayIn(profile?.tz ?? "America/Los_Angeles");
  const yesterday = addDays(today, -1);

  // Like Today: only today and yesterday (for writing after midnight) are editable.
  const requested = (await searchParams).day;
  const day = requested && isIsoDay(requested) && requested === yesterday ? yesterday : today;

  const { data: entry } = await supabase.from("days").select("words, mood, energy").eq("day", day).maybeSingle();

  return (
    <div className="reflect-mode">
      <div className="reflect-bar">
        <Link href="/journal" className="reflect-done">Done</Link>
        {day === today ? (
          <Link href={`/reflect?day=${yesterday}`} replace className="reflect-switch">Yesterday</Link>
        ) : (
          <Link href="/reflect" replace className="reflect-switch">Today</Link>
        )}
      </div>

      <div>
        <div className="eyebrow">{formatLong(day)}</div>
        <h1 className="title">{day === today ? "Tonight" : "Last night"}</h1>
      </div>

      <ReflectEntry
        key={day}
        day={day}
        initialWords={entry?.words ?? ""}
        initialMood={entry?.mood ?? null}
        initialEnergy={entry?.energy ?? null}
      />
    </div>
  );
}
