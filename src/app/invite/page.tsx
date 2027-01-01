import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { normalizeCode } from "@/lib/beta/invites";

export const metadata: Metadata = { title: "Private beta · StableLens" };

const ERRORS: Record<string, string> = {
  invalid: "That code doesn't exist. Check for typos: codes look like SL-7KQ4-M9XT.",
  used_up: "That invite has already been used. Ask for a new one.",
  failed: "Something went wrong activating your invite. Try again in a minute.",
};

export default function InvitePage({ searchParams }: PageProps<"/invite">) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight">StableLens is in private beta</h1>
        <p className="text-sm text-muted">
          Access is by invitation while we test with early users. If you have an invite code, enter it below.
        </p>
      </div>
      <Suspense>
        <CodeForm searchParams={searchParams} />
      </Suspense>
      <p className="text-sm text-muted">
        No code yet?{" "}
        <a href="/#waitlist" className="font-medium text-accent-text hover:underline">
          Join the waitlist
        </a>{" "}
        and we&apos;ll email you when a spot opens.
      </p>
    </>
  );
}

async function CodeForm({ searchParams }: { searchParams: PageProps<"/invite">["searchParams"] }) {
  const params = await searchParams;
  const typed = typeof params.code === "string" ? params.code : null;
  if (typed !== null) {
    const code = normalizeCode(typed);
    if (code) redirect(`/invite/${encodeURIComponent(code)}`);
  }
  const errorKey = typeof params.error === "string" ? params.error : typed !== null ? "invalid" : null;
  const error = errorKey ? (ERRORS[errorKey] ?? ERRORS.failed) : null;

  return (
    <form action="/invite" method="get" className="flex flex-col gap-3">
      <label htmlFor="code" className="text-sm font-medium">
        Invite code
      </label>
      <input
        id="code"
        name="code"
        required
        autoComplete="off"
        autoCapitalize="characters"
        placeholder="SL-XXXX-XXXX"
        className="rounded-md border border-line-strong bg-surface px-3 py-2 font-mono text-sm uppercase outline-none focus:border-accent"
      />
      <button type="submit" className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-85">
        Continue
      </button>
      {error && (
        <p role="alert" className="text-sm text-accent-text">
          {error}
        </p>
      )}
    </form>
  );
}
