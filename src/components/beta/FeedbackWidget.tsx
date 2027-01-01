"use client";

import { usePathname } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import {
  FEEDBACK_QUESTIONS,
  FEEDBACK_SECTIONS,
  NPS_QUESTION,
  PROMPT_SNOOZE_DAYS,
  shouldPrompt,
  SUCCESS_OPTIONS,
  type FeedbackAnswers,
} from "@/lib/beta/feedback";

const LS_SUBMITTED = "sl-feedback-submitted";
const LS_SNOOZED = "sl-feedback-snoozed-until";
const SS_ACTIVE = "sl-active-ms";
const TICK_MS = 15_000;

const EMPTY: FeedbackAnswers = { goal: "", success: "", useful: "", friction: "", wish: "" };

function readNumber(storage: Storage, key: string): number | null {
  const v = Number(storage.getItem(key));
  return Number.isFinite(v) && v > 0 ? v : null;
}

/** Header "Feedback" button, the form dialog, and a one-off prompt after a few minutes of use. */
export function FeedbackWidget() {
  return (
    <Suspense fallback={<FeedbackUi path={null} />}>
      <WithPath />
    </Suspense>
  );
}

function WithPath() {
  return <FeedbackUi path={usePathname()} />;
}

function FeedbackUi({ path }: { path: string | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [prompt, setPrompt] = useState(false);
  const [answers, setAnswers] = useState<FeedbackAnswers>(EMPTY);
  const [nps, setNps] = useState<number | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  // Count active (visible-tab) time across this browser session and prompt once it's long enough.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const active = (readNumber(sessionStorage, SS_ACTIVE) ?? 0) + TICK_MS;
      sessionStorage.setItem(SS_ACTIVE, String(active));
      if (
        shouldPrompt({
          activeMs: active,
          lastSubmitted: readNumber(localStorage, LS_SUBMITTED),
          snoozedUntil: readNumber(localStorage, LS_SNOOZED),
          now: Date.now(),
        })
      ) {
        setPrompt(true);
      }
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, []);

  const snooze = useCallback(() => {
    localStorage.setItem(LS_SNOOZED, String(Date.now() + PROMPT_SNOOZE_DAYS * 86_400_000));
    setPrompt(false);
  }, []);

  function open() {
    setPrompt(false);
    if (status === "sent") {
      setStatus("idle");
      setAnswers(EMPTY);
      setNps(null);
    }
    dialog.current?.showModal();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ answers, nps, path }),
      });
      if (!res.ok) throw new Error(String(res.status));
      localStorage.setItem(LS_SUBMITTED, String(Date.now()));
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  }

  const set = <K extends keyof FeedbackAnswers>(k: K, v: FeedbackAnswers[K]) => setAnswers((a) => ({ ...a, [k]: v }));
  const empty = Object.values(answers).every((v) => v === "") && nps === null;
  const field = "w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm outline-none focus:border-accent";

  return (
    <>
      <button
        type="button"
        onClick={open}
        className="rounded-md border border-line px-3 py-1.5 text-sm text-muted hover:border-line-strong hover:text-fg"
      >
        Feedback
      </button>

      {prompt && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 flex max-w-xs flex-col gap-3 rounded-lg border border-line bg-surface p-4 text-sm shadow-lg"
        >
          <p>
            <span className="font-semibold">Got a minute?</span> Tell us how StableLens is working for you. Six quick
            questions.
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={open} className="rounded-md bg-accent px-3 py-1.5 font-medium text-white hover:opacity-85">
              Give feedback
            </button>
            <button type="button" onClick={snooze} className="rounded-md px-3 py-1.5 text-muted hover:text-fg">
              Not now
            </button>
          </div>
        </div>
      )}

      <dialog
        ref={dialog}
        aria-labelledby="feedback-title"
        className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-lg border border-line bg-bg p-0 text-fg shadow-xl backdrop:bg-black/40"
      >
        {status === "sent" ? (
          <div className="flex flex-col gap-4 p-6">
            <h2 id="feedback-title" className="text-lg font-bold tracking-tight">
              Thank you!
            </h2>
            <p className="text-sm text-muted">Every answer is read. It directly shapes what we fix and build next.</p>
            <form method="dialog">
              <button className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-85">Close</button>
            </form>
          </div>
        ) : (
          <form onSubmit={submit} className="flex max-h-[85vh] flex-col">
            <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
              <div>
                <h2 id="feedback-title" className="text-lg font-bold tracking-tight">
                  Share your feedback
                </h2>
                <p className="text-sm text-muted">Answer as many as you like. About a minute.</p>
              </div>
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                aria-label="Close"
                className="rounded-md px-2 text-xl leading-none text-muted hover:text-fg"
              >
                ×
              </button>
            </div>

            <div className="flex flex-col gap-5 overflow-y-auto px-6 py-5 text-sm">
              <label className="flex flex-col gap-1.5">
                <span className="font-medium">1. {FEEDBACK_QUESTIONS.goal}</span>
                <textarea rows={2} value={answers.goal} onChange={(e) => set("goal", e.target.value)} className={field} />
              </label>

              <fieldset className="flex flex-col gap-1.5">
                <legend className="mb-1.5 font-medium">2. {FEEDBACK_QUESTIONS.success}</legend>
                <div className="flex gap-2">
                  {SUCCESS_OPTIONS.map((o) => (
                    <label
                      key={o}
                      className={`cursor-pointer rounded-full border px-3 py-1 ${
                        answers.success === o ? "border-fg bg-fg text-bg" : "border-line hover:border-line-strong"
                      }`}
                    >
                      <input type="radio" name="success" value={o} checked={answers.success === o} onChange={() => set("success", o)} className="sr-only" />
                      {o}
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="flex flex-col gap-1.5">
                <span className="font-medium">3. {FEEDBACK_QUESTIONS.useful}</span>
                <select value={answers.useful} onChange={(e) => set("useful", e.target.value as FeedbackAnswers["useful"])} className={field}>
                  <option value="">Choose…</option>
                  {FEEDBACK_SECTIONS.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-medium">4. {FEEDBACK_QUESTIONS.friction}</span>
                <textarea rows={2} value={answers.friction} onChange={(e) => set("friction", e.target.value)} className={field} />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-medium">5. {FEEDBACK_QUESTIONS.wish}</span>
                <textarea rows={2} value={answers.wish} onChange={(e) => set("wish", e.target.value)} className={field} />
              </label>

              <fieldset>
                <legend className="mb-2 font-medium">6. {NPS_QUESTION}</legend>
                <div className="grid grid-cols-11 gap-1">
                  {Array.from({ length: 11 }, (_, n) => (
                    <label
                      key={n}
                      className={`flex h-9 cursor-pointer items-center justify-center rounded-md border font-mono text-xs ${
                        nps === n ? "border-fg bg-fg text-bg" : "border-line hover:border-line-strong"
                      }`}
                    >
                      <input type="radio" name="nps" value={n} checked={nps === n} onChange={() => setNps(n)} className="sr-only" />
                      {n}
                    </label>
                  ))}
                </div>
                <div className="mt-1 flex justify-between text-xs text-muted">
                  <span>Not likely</span>
                  <span>Very likely</span>
                </div>
              </fieldset>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-line px-6 py-4">
              {status === "error" && <p className="mr-auto text-sm text-accent-text">Couldn&apos;t send. Try again.</p>}
              <button type="button" onClick={() => dialog.current?.close()} className="rounded-md px-3 py-2 text-sm text-muted hover:text-fg">
                Cancel
              </button>
              <button
                type="submit"
                disabled={empty || status === "sending"}
                className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-85 disabled:opacity-50"
              >
                {status === "sending" ? "Sending…" : "Send feedback"}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
