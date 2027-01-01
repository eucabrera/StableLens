import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CreateLinkForm, SendInvitesForm } from "@/components/beta/AdminForms";
import { getBetaOverview, type BetaOverview } from "@/lib/beta/admin";
import { FEEDBACK_QUESTIONS, npsScore, type FeedbackAnswers } from "@/lib/beta/feedback";
import { getAdminUser } from "@/lib/beta/server";

export const metadata: Metadata = { title: "Admin · StableLens", robots: { index: false } };

export default function AdminPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight">Private beta admin</h1>
        <p className="text-muted">Invite people from the waitlist and read their feedback.</p>
      </div>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg border border-line bg-surface" />}>
        <Admin />
      </Suspense>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5">
      <h2 className="font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <p className="text-xs uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 font-mono text-2xl">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

const date = (iso: string | null) => (iso ? new Date(iso).toISOString().slice(0, 10) : "—");

async function Admin() {
  await connection();
  // Only ADMIN_EMAILS may see this page; everyone else gets a 404.
  if (!(await getAdminUser())) notFound();

  let data: BetaOverview | null = null;
  try {
    data = await getBetaOverview();
  } catch (err) {
    console.error("admin overview failed", err);
  }
  if (!data) {
    return (
      <p className="rounded-lg border border-line bg-surface p-6 text-sm text-muted">
        Couldn&apos;t load beta data. Has migration 0009 been run in Supabase?
      </p>
    );
  }

  const sent = data.invites.filter((i) => i.sentAt).length;
  const ratings = data.feedback.flatMap((f) => (f.nps === null ? [] : [f.nps]));
  const nps = npsScore(ratings);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Waitlist" value={String(data.waitlist)} hint={`${data.pendingWaitlist} not invited yet`} />
        <Stat label="Invites emailed" value={String(sent)} />
        <Stat label="Beta members" value={String(data.members)} hint="Includes accounts from before the beta" />
        <Stat label="Feedback" value={String(data.feedback.length)} />
        <Stat label="NPS" value={nps === null ? "—" : String(nps)} hint={`${ratings.length} rating${ratings.length === 1 ? "" : "s"}`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Invite from the waitlist">
          <SendInvitesForm pending={data.pendingWaitlist} />
        </Panel>
        <Panel title="Create an invite link">
          <CreateLinkForm />
        </Panel>
      </div>

      <Panel title={`Feedback (${data.feedback.length})`}>
        {data.feedback.length === 0 ? (
          <p className="text-sm text-muted">No feedback yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line">
            {data.feedback.map((f) => (
              <li key={f.id} className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span className="font-mono">{date(f.createdAt)}</span>
                  <span className="font-mono text-fg">{f.email ?? "unknown user"}</span>
                  {f.path && <span className="font-mono">{f.path}</span>}
                  {f.nps !== null && (
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono ${
                        f.nps >= 9 ? "bg-good-soft text-good" : f.nps <= 6 ? "bg-accent-soft text-accent-text" : "bg-surface-2 text-fg"
                      }`}
                    >
                      NPS {f.nps}
                    </span>
                  )}
                </div>
                <dl className="grid gap-x-6 gap-y-1.5 text-sm md:grid-cols-[16rem_1fr]">
                  {(Object.keys(FEEDBACK_QUESTIONS) as (keyof FeedbackAnswers)[]).map((k) =>
                    f.answers?.[k] ? (
                      <div key={k} className="contents">
                        <dt className="text-muted">{FEEDBACK_QUESTIONS[k]}</dt>
                        <dd className="whitespace-pre-line">{f.answers[k]}</dd>
                      </div>
                    ) : null,
                  )}
                  {f.message && (
                    <div className="contents">
                      <dt className="text-muted">Message</dt>
                      <dd className="whitespace-pre-line">{f.message}</dd>
                    </div>
                  )}
                </dl>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title={`Invites (${data.invites.length})`}>
        {data.invites.length === 0 ? (
          <p className="text-sm text-muted">No invites yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-muted">
                <tr className="border-b border-line">
                  <th className="py-2 pr-4 font-medium">Code</th>
                  <th className="py-2 pr-4 font-medium">Email / note</th>
                  <th className="py-2 pr-4 font-medium">Emailed</th>
                  <th className="py-2 pr-4 font-medium">Used</th>
                  <th className="py-2 font-medium">Created</th>
                </tr>
              </thead>
              <tbody>
                {data.invites.map((i) => (
                  <tr key={i.code} className="border-b border-line last:border-0">
                    <td className="py-2 pr-4 font-mono">{i.code}</td>
                    <td className="py-2 pr-4">
                      {i.email ?? <span className="text-muted">—</span>}
                      {i.note && <span className="ml-2 text-xs text-muted">{i.note}</span>}
                    </td>
                    <td className="py-2 pr-4 font-mono text-muted">{date(i.sentAt)}</td>
                    <td className="py-2 pr-4 font-mono">
                      <span className={i.uses > 0 ? "text-good" : "text-muted"}>
                        {i.uses}/{i.maxUses}
                      </span>
                    </td>
                    <td className="py-2 font-mono text-muted">{date(i.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
