import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isAdminEmail } from "./invites";

export type CodeState = "valid" | "invalid" | "used_up" | "unavailable";

/** Whether a code can still be redeemed (read with the service role; codes aren't public). */
export async function checkInviteCode(code: string): Promise<CodeState> {
  try {
    const { data, error } = await createAdminClient().from("invite_codes").select("uses, max_uses").eq("code", code).maybeSingle();
    if (error) throw error;
    if (!data) return "invalid";
    return data.uses >= data.max_uses ? "used_up" : "valid";
  } catch (err) {
    console.error("invite check failed", err);
    return "unavailable";
  }
}

/** The signed-in user if their email is in ADMIN_EMAILS, else null. */
export async function getAdminUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user && isAdminEmail(user.email) ? user : null;
}
