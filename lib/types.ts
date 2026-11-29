export type Habit = {
  id: string;
  slug: string;
  name: string;
  weekly_target: number;
  travel_ok: boolean;
  auto_source: "steps" | null;
  sort: number;
  icon: string | null;
  when_cue: string | null;
  because: string | null;
  hard_day: string | null;
};

export type HabitView = {
  id: string;
  name: string;
  slug: string;
  target: number;
  done: boolean;
  /** Check-ins this week, not counting the selected day. */
  weekOther: number;
  /** Of those, how many were the hard-day version. */
  weekOtherHard: number;
  /** The selected day was logged as the hard-day version. */
  hard: boolean;
  /** Days this week (Sunday to Saturday) with a check-in, not counting the selected day. */
  weekDays: string[];
  auto: "steps" | null;
  icon: string | null;
  whenCue: string | null;
  because: string | null;
  hardDay: string | null;
};

export const STEPS_GOAL = 10000;
