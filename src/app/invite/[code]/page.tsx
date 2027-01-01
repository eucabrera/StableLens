import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { LoginForm } from "@/app/login/LoginForm";
import { normalizeCode } from "@/lib/beta/invites";
import { checkInviteCode } from "@/lib/beta/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your invite · StableLens" };

export default function InviteCodePage({ params }: PageProps<"/invite/[code]">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-lg border border-line bg-surface" />}>
      <Invite params={params} />
    </Suspense>
  );
}

async function Invite({ params }: { params: PageProps<"/invite/[code]">["params"] }) {
  const { code: raw } = await params;
  await connection();
  const code = normalizeCode(decodeURIComponent(raw));
  if (!code) redirect("/invite?error=invalid");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const redeemPath = `/invite/${encodeURIComponent(code)}/redeem`;
  // Signed in already: activate straight away.
  if (user) redirect(redeemPath);

  const state = await checkInviteCode(code);
  if (state === "invalid" || state === "used_up") redirect(`/invite?error=${state}`);

  return (
    <>
      <div className="flex flex-col gap-2">
        <p className="font-mono text-xs uppercase tracking-wide text-muted">Private beta · {code}</p>
        <h1 className="text-2xl font-bold tracking-tight">You&apos;re invited to StableLens</h1>
        <p className="text-sm text-muted">
          Sign in with your email to activate your invite. We&apos;ll send you a link: no password needed.
        </p>
      </div>
      <Suspense>
        <LoginForm next={redeemPath} cta="Send sign-in link" />
      </Suspense>
      <p className="text-xs text-muted">
        Already have an account?{" "}
        <Link href={`/login?next=${encodeURIComponent(redeemPath)}`} className="underline hover:text-fg">
          Sign in
        </Link>{" "}
        and your invite is applied automatically.
      </p>
    </>
  );
}
