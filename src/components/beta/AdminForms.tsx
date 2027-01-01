"use client";

import { useActionState, useState } from "react";
import { createInviteLink, sendWaitlistInvites, type ActionState } from "@/app/(app)/admin/actions";

const field = "w-full min-w-0 rounded-md border border-line-strong bg-surface px-3 py-2 text-sm outline-none focus:border-accent";
const button = "rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-85 disabled:opacity-60";

function Result({ state }: { state: ActionState }) {
  const [copied, setCopied] = useState(false);
  if (!state) return null;
  return (
    <div role="status" className={`flex flex-col gap-2 rounded-md px-3 py-2 text-sm ${state.ok ? "bg-good-soft text-good" : "bg-accent-soft text-accent-text"}`}>
      <p>{state.message}</p>
      {state.link && (
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded bg-surface px-2 py-1 font-mono text-xs text-fg">{state.link}</code>
          <button
            type="button"
            onClick={() => navigator.clipboard.writeText(state.link!).then(() => setCopied(true))}
            className="rounded-md border border-line bg-surface px-2 py-1 text-xs text-fg"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      )}
    </div>
  );
}

export function SendInvitesForm({ pending }: { pending: number }) {
  const [state, action, busy] = useActionState(sendWaitlistInvites, null);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        const n = Number(new FormData(e.currentTarget).get("count"));
        if (!window.confirm(`Email an invite to the next ${Math.min(n, pending)} people on the waitlist?`)) e.preventDefault();
      }}
      className="flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">How many</span>
          <input name="count" type="number" min={1} max={100} defaultValue={Math.min(50, Math.max(1, pending))} className={`${field} w-28 font-mono`} />
        </label>
        <button type="submit" disabled={busy || pending === 0} className={button}>
          {busy ? "Sending…" : "Send invites"}
        </button>
      </div>
      <p className="text-xs text-muted">Oldest sign-ups first. Each person gets a personal one-use link and the 3-step onboarding email. Max 100 per click.</p>
      <Result state={state} />
    </form>
  );
}

export function CreateLinkForm() {
  const [state, action, busy] = useActionState(createInviteLink, null);
  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_5rem]">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Email (optional)</span>
          <input name="email" type="email" placeholder="name@example.com" className={field} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Note</span>
          <input name="note" placeholder="e.g. user interview #3" className={field} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Uses</span>
          <input name="maxUses" type="number" min={1} max={1000} defaultValue={1} className={`${field} font-mono`} />
        </label>
      </div>
      <div>
        <button type="submit" disabled={busy} className={button}>
          {busy ? "Creating…" : "Create link"}
        </button>
      </div>
      <p className="text-xs text-muted">No email is sent: copy the link and share it yourself. Set uses above 1 for a link you post in a group.</p>
      <Result state={state} />
    </form>
  );
}
