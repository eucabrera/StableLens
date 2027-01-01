"use server";

import { revalidatePath } from "next/cache";
import { createInvite, inviteFromWaitlist } from "@/lib/beta/admin";
import { inviteUrl } from "@/lib/beta/invites";
import { getAdminUser } from "@/lib/beta/server";
import { normalizeEmail } from "@/lib/waitlist";

export type ActionState = { ok: boolean; message: string; link?: string } | null;

export async function sendWaitlistInvites(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!(await getAdminUser())) return { ok: false, message: "Not allowed." };
  const count = Number(form.get("count"));
  if (!Number.isFinite(count) || count < 1) return { ok: false, message: "Enter how many people to invite." };
  try {
    const r = await inviteFromWaitlist(count);
    revalidatePath("/admin");
    if (r.error) return { ok: false, message: r.error };
    if (r.sent === 0) return { ok: true, message: "Nobody left to invite: everyone on the waitlist already has an invite." };
    return { ok: true, message: `Sent ${r.sent} invite${r.sent === 1 ? "" : "s"}. ${r.remaining} still waiting.` };
  } catch (err) {
    console.error("send invites failed", err);
    return { ok: false, message: "Something went wrong. Check the Netlify function logs." };
  }
}

export async function createInviteLink(_prev: ActionState, form: FormData): Promise<ActionState> {
  if (!(await getAdminUser())) return { ok: false, message: "Not allowed." };
  const rawEmail = String(form.get("email") ?? "").trim();
  const email = rawEmail ? normalizeEmail(rawEmail) : null;
  if (rawEmail && !email) return { ok: false, message: "That email doesn't look right." };
  const note = String(form.get("note") ?? "").trim().slice(0, 200) || null;
  const maxUses = Math.max(1, Math.min(1000, Math.floor(Number(form.get("maxUses")) || 1)));
  try {
    const code = await createInvite({ email, note, maxUses });
    revalidatePath("/admin");
    const link = inviteUrl(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000", code);
    return { ok: true, message: `Created ${code}${maxUses > 1 ? ` (up to ${maxUses} people)` : ""}. Share this link:`, link };
  } catch (err) {
    console.error("create invite failed", err);
    return { ok: false, message: "Couldn't create the code." };
  }
}
