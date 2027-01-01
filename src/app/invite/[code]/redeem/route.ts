import { NextResponse, type NextRequest } from "next/server";
import { normalizeCode } from "@/lib/beta/invites";
import { createClient } from "@/lib/supabase/server";

/** Activates an invite for the signed-in user, then sends them on. */
export async function GET(request: NextRequest, ctx: RouteContext<"/invite/[code]/redeem">) {
  const { code: raw } = await ctx.params;
  const origin = request.nextUrl.origin;
  const code = normalizeCode(decodeURIComponent(raw));
  if (!code) return NextResponse.redirect(`${origin}/invite?error=invalid`);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(`${origin}/invite/${encodeURIComponent(code)}`);

  const { data, error } = await supabase.rpc("redeem_invite", { p_code: code });
  if (error) {
    console.error("redeem_invite failed", error);
    return NextResponse.redirect(`${origin}/invite?error=failed`);
  }
  if (data === "ok") return NextResponse.redirect(`${origin}/welcome`);
  if (data === "already") return NextResponse.redirect(`${origin}/dashboard`);
  return NextResponse.redirect(`${origin}/invite?error=${data === "used_up" ? "used_up" : "invalid"}`);
}
