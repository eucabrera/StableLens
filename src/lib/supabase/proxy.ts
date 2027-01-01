import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { betaGateEnabled } from "@/lib/beta/invites";

const PROTECTED_PREFIXES = ["/dashboard", "/monitor", "/directory", "/regulation", "/research", "/tools", "/api/export", "/admin", "/welcome"];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // Refreshes the auth token if needed. Do not remove.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  if (!user && PROTECTED_PREFIXES.some((p) => path.startsWith(p))) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", path);
    return NextResponse.redirect(loginUrl);
  }

  // Private beta: signed-in users need a beta_members row (granted by an invite code).
  if (user && betaGateEnabled() && PROTECTED_PREFIXES.some((p) => path.startsWith(p))) {
    const { data, error } = await supabase.from("beta_members").select("user_id").eq("user_id", user.id).maybeSingle();
    // If the table is missing (migration not run yet), fail open rather than lock everyone out.
    if (error) console.error("beta gate check failed", error.message);
    else if (!data) {
      const inviteUrl = request.nextUrl.clone();
      inviteUrl.pathname = "/invite";
      inviteUrl.search = "";
      return NextResponse.redirect(inviteUrl);
    }
  }

  return response;
}
