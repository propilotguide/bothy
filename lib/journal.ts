// Shared by the Reflect screen, Today and the Journal tab.

/** Longest journal entry the app saves (characters). */
export const ENTRY_MAX = 10000;

/** Mood carries on the old day rating's scale and words. */
export const MOOD_LABELS = ["Rough", "Meh", "Okay", "Good", "Great"] as const;
export const ENERGY_LABELS = ["Drained", "Low", "Steady", "Good", "Charged"] as const;

/** Optional prompts on the Reflect screen. Tapping one drops it into the entry as a line to write under. */
export const PROMPTS = ["What worked?", "What drained you?", "What's on your mind?"] as const;
