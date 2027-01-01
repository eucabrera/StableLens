import { NextResponse, type NextRequest } from "next/server";
import { parseFeedback } from "@/lib/beta/feedback";
import { createClient } from "@/lib/supabase/server";

/** Saves a feedback submission for the signed-in user (RLS: users insert only their own rows). */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = parseFeedback(body);
  if (!parsed) return NextResponse.json({ error: "empty" }, { status: 400 });

  const { error } = await supabase.from("feedback").insert({
    user_id: user.id,
    answers: parsed.answers,
    nps: parsed.nps,
    path: parsed.path,
  });
  if (error) {
    console.error("feedback insert failed", error);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}
