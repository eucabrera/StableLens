"use server";

import { Resend } from "resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { parseSubmission, slugify } from "@/lib/directory/submission";

export interface SubmitState {
  ok?: boolean;
  error?: string;
  errors?: Record<string, string>;
}

async function notifyReviewer(subject: string, body: string) {
  const to = process.env.DIRECTORY_REVIEW_EMAIL;
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!to || !apiKey || !from) return;
  const { error } = await new Resend(apiKey).emails.send({ from, to, subject, text: body });
  if (error) console.error("directory review email failed", error);
}

/** First free slug: name, name-2, name-3… (checked across all statuses). */
async function freeSlug(base: string): Promise<string> {
  const { data, error } = await createAdminClient().from("directory_entries").select("slug").like("slug", `${base}%`);
  if (error) throw error;
  const taken = new Set((data ?? []).map((r) => r.slug));
  if (!taken.has(base)) return base;
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}

export async function submitCompany(_prev: SubmitState, form: FormData): Promise<SubmitState> {
  const parsed = parseSubmission(form);
  if (!parsed.ok) return { errors: parsed.errors };
  const s = parsed.value;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to submit a company." };

  try {
    const slug = await freeSlug(slugify(s.name));
    // RLS only lets this insert pending, non-featured rows owned by the user.
    const { error } = await supabase.from("directory_entries").insert({
      slug,
      name: s.name,
      category: s.category,
      website: s.website,
      country: s.country,
      founded_year: s.foundedYear,
      chains: s.chains,
      tagline: s.tagline,
      description: s.description,
      status: "pending",
      submitted_by: user.id,
      submitter_email: user.email,
    });
    if (error) throw error;
    await notifyReviewer(
      `Directory submission: ${s.name}`,
      `${user.email} submitted "${s.name}" (${s.category}, ${s.website}).\n\nReview it in Supabase → Table editor → directory_entries (status = pending, slug = ${slug}). Set status to "published" to list it.`,
    );
  } catch (err) {
    console.error("directory submission failed", err);
    return { error: "Couldn't send the submission. Try again." };
  }
  return { ok: true };
}

export async function suggestEdit(_prev: SubmitState, form: FormData): Promise<SubmitState> {
  const slug = String(form.get("slug") ?? "");
  const message = String(form.get("message") ?? "").trim();
  if (message.length < 10 || message.length > 2000) return { errors: { message: "Describe the change in 10–2,000 characters." } };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to suggest an edit." };

  const { error } = await supabase.from("feedback").insert({ user_id: user.id, message: `[directory edit: ${slug}] ${message}` });
  if (error) {
    console.error("directory edit suggestion failed", error);
    return { error: "Couldn't send the suggestion. Try again." };
  }
  await notifyReviewer(`Directory edit suggestion: ${slug}`, `${user.email} suggested an edit to /directory/${slug}:\n\n${message}`);
  return { ok: true };
}
