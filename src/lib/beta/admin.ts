import "server-only";
import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildInviteEmail, generateInviteCode, inviteUrl, MAX_INVITES_PER_BATCH } from "./invites";
import type { FeedbackAnswers } from "./feedback";

export interface InviteRow {
  code: string;
  email: string | null;
  note: string | null;
  maxUses: number;
  uses: number;
  sentAt: string | null;
  usedAt: string | null;
  createdAt: string;
}

export interface FeedbackRow {
  id: string;
  email: string | null;
  nps: number | null;
  answers: Partial<FeedbackAnswers> | null;
  message: string | null;
  path: string | null;
  createdAt: string;
}

export interface BetaOverview {
  waitlist: number;
  pendingWaitlist: number;
  invites: InviteRow[];
  members: number;
  feedback: FeedbackRow[];
}

function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
}

/** Reads every row of a table in pages (PostgREST caps responses at 1000 rows). */
async function readAll<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await query(from, from + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

/** Waitlist emails (oldest first) that don't have an invite yet. */
async function uninvitedWaitlist(): Promise<{ total: number; pending: string[] }> {
  const db = createAdminClient();
  const [waitlist, invited] = await Promise.all([
    readAll<{ email: string }>((a, b) => db.from("waitlist").select("email").order("created_at", { ascending: true }).range(a, b)),
    readAll<{ email: string | null }>((a, b) => db.from("invite_codes").select("email").not("email", "is", null).range(a, b)),
  ]);
  const done = new Set(invited.map((r) => r.email!.toLowerCase()));
  return { total: waitlist.length, pending: waitlist.map((w) => w.email).filter((e) => !done.has(e.toLowerCase())) };
}

export async function getBetaOverview(): Promise<BetaOverview> {
  const db = createAdminClient();
  const [list, invites, members, feedback, users] = await Promise.all([
    uninvitedWaitlist(),
    db.from("invite_codes").select("code, email, note, max_uses, uses, sent_at, used_at, created_at").order("created_at", { ascending: false }).limit(500),
    db.from("beta_members").select("*", { count: "exact", head: true }),
    db.from("feedback").select("id, user_id, nps, answers, message, path, created_at").order("created_at", { ascending: false }).limit(200),
    db.auth.admin.listUsers({ perPage: 1000 }),
  ]);
  for (const r of [invites, members, feedback]) if (r.error) throw r.error;
  const emailById = new Map((users.data?.users ?? []).map((u) => [u.id, u.email ?? null]));

  return {
    waitlist: list.total,
    pendingWaitlist: list.pending.length,
    members: members.count ?? 0,
    invites: (invites.data ?? []).map((r) => ({
      code: r.code,
      email: r.email,
      note: r.note,
      maxUses: r.max_uses,
      uses: r.uses,
      sentAt: r.sent_at,
      usedAt: r.used_at,
      createdAt: r.created_at,
    })),
    feedback: (feedback.data ?? []).map((r) => ({
      id: r.id,
      email: r.user_id ? (emailById.get(r.user_id) ?? null) : null,
      nps: r.nps,
      answers: r.answers,
      message: r.message,
      path: r.path,
      createdAt: r.created_at,
    })),
  };
}

/** Creates a code (retrying on the rare collision). */
export async function createInvite(opts: { email?: string | null; note?: string | null; maxUses?: number }): Promise<string> {
  const db = createAdminClient();
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateInviteCode();
    const { error } = await db.from("invite_codes").insert({
      code,
      email: opts.email ?? null,
      note: opts.note ?? null,
      max_uses: opts.maxUses ?? 1,
    });
    if (!error) return code;
    if (error.code !== "23505") throw error;
  }
  throw new Error("could not generate a unique invite code");
}

export interface SendResult {
  sent: number;
  failed: number;
  remaining: number;
  error?: string;
}

/** Invites the next `count` people on the waitlist (oldest first) and emails them with Resend. */
export async function inviteFromWaitlist(count: number): Promise<SendResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) return { sent: 0, failed: 0, remaining: 0, error: "Resend is not configured (RESEND_API_KEY / RESEND_FROM_EMAIL)." };

  const n = Math.max(1, Math.min(MAX_INVITES_PER_BATCH, Math.floor(count)));
  const { pending } = await uninvitedWaitlist();
  const batch = pending.slice(0, n);
  if (batch.length === 0) return { sent: 0, failed: 0, remaining: 0 };

  const codes: { email: string; code: string }[] = [];
  for (const email of batch) codes.push({ email, code: await createInvite({ email, note: "waitlist" }) });

  const site = siteUrl();
  const helpUrl = `${site.replace(/\/$/, "")}/help`;
  const resend = new Resend(apiKey);
  const { data, error } = await resend.batch.send(
    codes.map(({ email, code }) => {
      const mail = buildInviteEmail({ url: inviteUrl(site, code), code, helpUrl });
      return { from, to: email, subject: mail.subject, text: mail.text, html: mail.html };
    }),
  );

  const db = createAdminClient();
  if (error || !data) {
    console.error("invite batch failed", error);
    // Emails didn't go out: remove the unsent codes so these people stay in the queue.
    await db.from("invite_codes").delete().in("code", codes.map((c) => c.code)).is("sent_at", null);
    return { sent: 0, failed: codes.length, remaining: pending.length, error: error?.message ?? "Resend rejected the batch." };
  }

  await db.from("invite_codes").update({ sent_at: new Date().toISOString() }).in("code", codes.map((c) => c.code));
  return { sent: codes.length, failed: 0, remaining: pending.length - codes.length };
}
