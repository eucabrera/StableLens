import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AppShell } from "@/components/app/AppShell";
import { FeedbackWidget } from "@/components/beta/FeedbackWidget";
import { isAdminEmail } from "@/lib/beta/invites";
import { createClient } from "@/lib/supabase/server";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell
      user={
        <Suspense fallback={<span className="h-4 w-24 animate-pulse rounded bg-surface-2" />}>
          <UserMenu />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}

async function UserMenu() {
  // The session check must run per request, never during prerendering.
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // Protected pages are guarded by the proxy; public ones (like /help) just offer sign-in.
  if (!user) {
    return (
      <Link href="/login" className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-85">
        Sign in
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-2 sm:gap-3">
      <FeedbackWidget />
      {isAdminEmail(user.email) && (
        <Link href="/admin" className="hidden text-sm text-muted hover:text-fg sm:inline">
          Admin
        </Link>
      )}
      <span className="hidden font-mono text-xs text-muted md:inline">{user.email}</span>
      <form action="/auth/signout" method="post">
        <button className="rounded-md border border-line px-3 py-1.5 text-sm text-muted hover:border-line-strong hover:text-fg">
          Sign out
        </button>
      </form>
    </div>
  );
}
