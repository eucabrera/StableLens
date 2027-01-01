/** The in-app feedback form: 5 questions + NPS. Shared by the form, the API and the admin view. */

export const FEEDBACK_SECTIONS = [
  "Dashboard",
  "Peg monitor",
  "Directory",
  "Regulation",
  "Research library",
  "Analysis tools",
] as const;

export const SUCCESS_OPTIONS = ["Yes", "Partly", "No"] as const;

export interface FeedbackAnswers {
  goal: string;
  success: (typeof SUCCESS_OPTIONS)[number] | "";
  useful: (typeof FEEDBACK_SECTIONS)[number] | "";
  friction: string;
  wish: string;
}

export const FEEDBACK_QUESTIONS: Record<keyof FeedbackAnswers, string> = {
  goal: "What did you come to StableLens to do today?",
  success: "Did you manage to do it?",
  useful: "Which section was most useful?",
  friction: "What was confusing, slow or broken?",
  wish: "What one feature would make you use StableLens every week?",
};

export const NPS_QUESTION = "How likely are you to recommend StableLens to a friend or colleague?";

const MAX_TEXT = 2000;

function text(v: unknown): string {
  return typeof v === "string" ? v.trim().slice(0, MAX_TEXT) : "";
}

function pick<T extends readonly string[]>(v: unknown, options: T): T[number] | "" {
  return typeof v === "string" && (options as readonly string[]).includes(v) ? (v as T[number]) : "";
}

export interface ParsedFeedback {
  answers: FeedbackAnswers;
  nps: number | null;
  path: string | null;
}

/** Validates a submission; null when it is empty (nothing answered). */
export function parseFeedback(body: unknown): ParsedFeedback | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const a = (b.answers && typeof b.answers === "object" ? b.answers : {}) as Record<string, unknown>;
  const answers: FeedbackAnswers = {
    goal: text(a.goal),
    success: pick(a.success, SUCCESS_OPTIONS),
    useful: pick(a.useful, FEEDBACK_SECTIONS),
    friction: text(a.friction),
    wish: text(a.wish),
  };
  const nps = typeof b.nps === "number" && Number.isInteger(b.nps) && b.nps >= 0 && b.nps <= 10 ? b.nps : null;
  const path = typeof b.path === "string" && b.path.startsWith("/") ? b.path.slice(0, 200) : null;
  const answered = Object.values(answers).some((v) => v !== "") || nps !== null;
  return answered ? { answers, nps, path } : null;
}

/** Net Promoter Score (−100…100) from 0–10 ratings; null without ratings. */
export function npsScore(ratings: number[]): number | null {
  if (ratings.length === 0) return null;
  const promoters = ratings.filter((r) => r >= 9).length;
  const detractors = ratings.filter((r) => r <= 6).length;
  return Math.round(((promoters - detractors) / ratings.length) * 100);
}

/** Post-session prompt: ask after this much active time, at most once per cooldown. */
export const PROMPT_AFTER_MS = 4 * 60_000;
export const PROMPT_COOLDOWN_DAYS = 14;
export const PROMPT_SNOOZE_DAYS = 3;

/** Whether to show the prompt, given the last time it was answered or dismissed. */
export function shouldPrompt(opts: { activeMs: number; lastSubmitted: number | null; snoozedUntil: number | null; now: number }): boolean {
  if (opts.activeMs < PROMPT_AFTER_MS) return false;
  if (opts.snoozedUntil !== null && opts.now < opts.snoozedUntil) return false;
  if (opts.lastSubmitted !== null && opts.now - opts.lastSubmitted < PROMPT_COOLDOWN_DAYS * 86_400_000) return false;
  return true;
}
