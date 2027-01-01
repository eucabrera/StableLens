"use client";

import Link from "next/link";
import { useActionState } from "react";
import { submitCompany, suggestEdit, type SubmitState } from "@/app/(app)/directory/submit/actions";
import { CATEGORIES, CATEGORY_LABEL } from "@/lib/directory/types";

const input = "w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm outline-none focus:border-accent aria-[invalid=true]:border-accent";

function Field({
  label,
  name,
  hint,
  error,
  children,
}: {
  label: string;
  name: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={name} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${name}-error`} className="text-xs text-accent-text">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted">{hint}</p>
      )}
    </div>
  );
}

export function AddCompanyForm({ countries, email }: { countries: { code: string; name: string }[]; email: string | null }) {
  const [state, action, pending] = useActionState<SubmitState, FormData>(submitCompany, {});
  const e = state.errors ?? {};
  const a = (name: string) => ({ id: name, name, "aria-invalid": Boolean(e[name]) || undefined, "aria-describedby": e[name] ? `${name}-error` : undefined });

  if (state.ok) {
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-6">
        <h2 className="text-lg font-semibold tracking-tight">Thanks, we got it</h2>
        <p className="text-muted">
          We review every submission by hand before it appears in the directory. We&apos;ll use {email ?? "your email"} if we have
          questions.
        </p>
        <Link href="/directory" className="text-sm font-medium text-accent-text hover:underline">
          ← Back to the directory
        </Link>
      </div>
    );
  }

  return (
    <form action={action} noValidate className="flex flex-col gap-5 rounded-lg border border-line bg-surface p-5 sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Company name" name="name" error={e.name}>
          <input {...a("name")} required maxLength={80} className={input} />
        </Field>
        <Field label="Type" name="category" error={e.category}>
          <select {...a("category")} required defaultValue="" className={input}>
            <option value="" disabled>
              Choose…
            </option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Website" name="website" error={e.website}>
          <input {...a("website")} required inputMode="url" placeholder="example.com" className={input} />
        </Field>
        <Field label="Headquarters" name="country" hint="Optional" error={e.country}>
          <select {...a("country")} defaultValue="" className={input}>
            <option value="">—</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Year founded" name="founded" hint="Optional" error={e.founded}>
          <input {...a("founded")} inputMode="numeric" maxLength={4} placeholder="2021" className={input} />
        </Field>
        <Field label="Chains" name="chains" hint="Optional, comma-separated: Ethereum, Solana" error={e.chains}>
          <input {...a("chains")} className={input} />
        </Field>
      </div>
      <Field label="One-line description" name="tagline" hint="10–160 characters. What does the company do in the stablecoin ecosystem?" error={e.tagline}>
        <input {...a("tagline")} required maxLength={160} className={input} />
      </Field>
      <Field label="About" name="description" hint="Optional. Products, stablecoins, licenses, partners." error={e.description}>
        <textarea {...a("description")} rows={5} maxLength={2000} className={input} />
      </Field>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-85 disabled:opacity-60">
          {pending ? "Sending…" : "Submit for review"}
        </button>
        <p aria-live="polite" className="text-sm text-accent-text">
          {state.error ?? (Object.keys(e).length ? "Check the highlighted fields." : "")}
        </p>
      </div>
    </form>
  );
}

export function SuggestEditForm({ slug, name }: { slug: string; name: string }) {
  const [state, action, pending] = useActionState<SubmitState, FormData>(suggestEdit, {});
  if (state.ok) {
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-6">
        <h2 className="text-lg font-semibold tracking-tight">Thanks for the correction</h2>
        <p className="text-muted">We check every suggestion before changing a profile.</p>
        <Link href={`/directory/${slug}`} className="text-sm font-medium text-accent-text hover:underline">
          ← Back to {name}
        </Link>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5 sm:p-6">
      <input type="hidden" name="slug" value={slug} />
      <Field label={`What should change on ${name}?`} name="message" hint="Include a source link if you can." error={state.errors?.message}>
        <textarea id="message" name="message" rows={6} required maxLength={2000} aria-invalid={Boolean(state.errors?.message) || undefined} className={input} />
      </Field>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-85 disabled:opacity-60">
          {pending ? "Sending…" : "Send suggestion"}
        </button>
        <p aria-live="polite" className="text-sm text-accent-text">
          {state.error}
        </p>
      </div>
    </form>
  );
}
