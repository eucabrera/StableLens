"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export interface AlertFormState {
  ok?: boolean;
  error?: string;
}

const THRESHOLDS = [0.1, 0.5, 1];

/** Creates an alert for the signed-in user. RLS limits rows to auth.uid(). */
export async function createAlert(_prev: AlertFormState, formData: FormData): Promise<AlertFormState> {
  const stablecoinId = String(formData.get("stablecoin") ?? "");
  const threshold = Number(formData.get("threshold"));
  if (!stablecoinId) return { error: "Choose a stablecoin." };
  if (!THRESHOLDS.includes(threshold)) return { error: "Choose a threshold." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { error: "Sign in to create alerts." };

  const { error } = await supabase.from("alerts").insert({
    user_id: user.id,
    email: user.email,
    stablecoin_id: stablecoinId,
    threshold_pct: threshold,
  });
  if (error) {
    if (error.code === "23505") return { error: "You already have that alert." };
    if (error.code === "23503") return { error: "That stablecoin isn't monitored." };
    console.error("create alert failed", error);
    return { error: "Couldn't save the alert. Try again." };
  }
  refresh();
  return { ok: true };
}

export async function deleteAlert(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const supabase = await createClient();
  const { error } = await supabase.from("alerts").delete().eq("id", id);
  if (error) console.error("delete alert failed", error);
  refresh();
}
