"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { hashToken, newToken } from "@/lib/api-auth";
import { isIsoDay } from "@/lib/dates";
import { ENTRY_MAX } from "@/lib/journal";

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not signed in");
  return { supabase, user };
}

export async function toggleHabit(habitId: string, day: string, done: boolean) {
  if (!isIsoDay(day)) throw new Error("Bad date");
  const { supabase, user } = await requireUser();

  if (done) {
    const { error } = await supabase
      .from("checkins")
      .upsert({ user_id: user.id, habit_id: habitId, day, source: "app" }, { onConflict: "habit_id,day", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("checkins").delete().eq("habit_id", habitId).eq("day", day).eq("user_id", user.id);
    if (error) throw new Error(error.message);
  }
  revalidatePath("/");
}

/**
 * Logs a habit for the day as its hard-day version (hard = true) or as the full habit (hard = false).
 * Either way it counts toward the weekly target and lays a stone.
 */
export async function logHabitVersion(habitId: string, day: string, hard: boolean) {
  if (!isIsoDay(day)) throw new Error("Bad date");
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("checkins")
    .upsert(
      { user_id: user.id, habit_id: habitId, day, source: "app", hard_day: Boolean(hard) },
      { onConflict: "habit_id,day" }
    );
  if (error) throw new Error(error.message);
  revalidatePath("/");
}

/** The day's journal entry: free writing, from the Reflect screen (or the one-line box on Today until 3d). */
export async function saveWords(day: string, words: string) {
  if (!isIsoDay(day)) throw new Error("Bad date");
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("days")
    .upsert({ user_id: user.id, day, words: words.slice(0, ENTRY_MAX), updated_at: new Date().toISOString() }, { onConflict: "user_id,day" });
  if (error) throw new Error(error.message);
  revalidatePath("/journal");
  revalidatePath("/reflect");
}

/** One-tap 1-5 scales on the day: mood (which replaced the old day rating) and energy. Null clears. */
export async function setDayScale(day: string, field: "mood" | "energy", value: number | null) {
  if (!isIsoDay(day)) throw new Error("Bad date");
  if (field !== "mood" && field !== "energy") throw new Error("Bad field");
  if (value !== null && !(Number.isInteger(value) && value >= 1 && value <= 5)) throw new Error("Bad value");
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("days")
    .upsert({ user_id: user.id, day, [field]: value, updated_at: new Date().toISOString() }, { onConflict: "user_id,day" });
  if (error) throw new Error(error.message);
  revalidatePath("/");
  revalidatePath("/journal");
  revalidatePath("/reflect");
}

/** The Sunday question, stored against the week it starts (weeks run Sunday to Saturday). */
export async function saveReflection(weekStartDay: string, text: string) {
  if (!isIsoDay(weekStartDay) || new Date(weekStartDay + "T00:00:00Z").getUTCDay() !== 0) throw new Error("Bad week");
  const { supabase, user } = await requireUser();
  const { error } = await supabase
    .from("weeks")
    .upsert(
      { user_id: user.id, week_start: weekStartDay, reflection: text.slice(0, 300), updated_at: new Date().toISOString() },
      { onConflict: "user_id,week_start" }
    );
  if (error) throw new Error(error.message);
  revalidatePath("/journal");
}

export async function updateTimeZone(formData: FormData) {
  const tz = String(formData.get("tz") ?? "");
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
  } catch {
    throw new Error("Unknown time zone");
  }
  const { supabase, user } = await requireUser();
  await supabase.from("profiles").upsert({ id: user.id, tz });
  revalidatePath("/");
  revalidatePath("/settings");
}

/** Creates a Shortcuts token. The plain token is returned once and only its hash is stored. */
export async function createApiToken(): Promise<string> {
  const { supabase, user } = await requireUser();
  const token = newToken();
  const { error } = await supabase.from("api_tokens").insert({ user_id: user.id, token_hash: hashToken(token) });
  if (error) throw new Error(error.message);
  revalidatePath("/settings");
  return token;
}

export async function revokeApiTokens() {
  const { supabase, user } = await requireUser();
  await supabase.from("api_tokens").delete().eq("user_id", user.id);
  revalidatePath("/settings");
}
