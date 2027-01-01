/** Shared helpers for the private beta (no server-only imports, so tests can use them). */

// No 0/O/1/I/L so codes survive being read aloud or typed from a phone.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Random invite code like "SL-7KQ4-M9XT". */
export function generateInviteCode(random: (n: number) => Uint8Array = defaultRandom): string {
  const bytes = random(8);
  const chars = Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]);
  return `SL-${chars.slice(0, 4).join("")}-${chars.slice(4).join("")}`;
}

function defaultRandom(n: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(n));
}

/** Uppercases and trims what a person typed; null if it can't be a code. */
export function normalizeCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const code = input.trim().toUpperCase();
  return /^[A-Z0-9-]{4,40}$/.test(code) ? code : null;
}

/** ADMIN_EMAILS is a comma-separated list; comparison ignores case. */
export function isAdminEmail(email: string | null | undefined, adminList = process.env.ADMIN_EMAILS): boolean {
  if (!email || !adminList) return false;
  const admins = adminList.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return admins.includes(email.trim().toLowerCase());
}

/** BETA_GATE=off opens the app to every signed-in user (public launch). */
export function betaGateEnabled(value = process.env.BETA_GATE): boolean {
  return (value ?? "on").trim().toLowerCase() !== "off";
}

export function inviteUrl(siteUrl: string, code: string): string {
  return `${siteUrl.replace(/\/$/, "")}/invite/${encodeURIComponent(code)}`;
}

export const MAX_INVITES_PER_BATCH = 100;

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** The private-beta invitation, with the 3-step onboarding. */
export function buildInviteEmail(input: { url: string; code: string; helpUrl: string }) {
  const subject = "Your StableLens private beta invite";
  const steps = [
    ["Open your invite and sign in", "Use this email address. We send you a sign-in link: no password needed."],
    ["Set a peg alert", "In Peg monitor, pick a stablecoin you hold and choose a threshold (±0.1%, ±0.5% or ±1%). We email you when it's crossed."],
    ["Explore and tell us what you think", "Try the dashboard, directory and analysis tools, then use the Feedback button. It takes a minute and shapes what we build next."],
  ];
  const text = [
    "You're in: here is your invite to the StableLens private beta.",
    "",
    `Your invite link: ${input.url}`,
    `Your code: ${input.code}`,
    "",
    ...steps.flatMap(([title, body], i) => [`${i + 1}. ${title}`, `   ${body}`]),
    "",
    `Questions? Start with the FAQ: ${input.helpUrl}`,
    "Or just reply to this email.",
    "",
    "— The StableLens team",
  ].join("\n");

  const e = escapeHtml;
  const stepsHtml = steps
    .map(
      ([title, body], i) => `
        <tr><td style="padding:0 0 14px">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td valign="top" style="width:28px"><span style="display:inline-block;width:22px;height:22px;border-radius:11px;background:#FDECEA;color:#8C1A0C;font-weight:700;font-size:12px;line-height:22px;text-align:center">${i + 1}</span></td>
            <td style="font-size:14px;line-height:1.5"><strong>${e(title)}</strong><br><span style="color:#6B7280">${e(body)}</span></td>
          </tr></table>
        </td></tr>`,
    )
    .join("");
  const html = `<!doctype html>
<html><body style="margin:0;background:#FDFAF5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1C1917">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#FFFFFF;border:1px solid #EDE8DE;border-radius:10px">
      <tr><td style="padding:24px 28px 8px">
        <span style="display:inline-block;width:24px;height:24px;border-radius:12px;background:#BF2A17;color:#fff;font-weight:700;font-size:13px;line-height:24px;text-align:center">S</span>
        <span style="font-weight:600;font-size:15px;vertical-align:middle;margin-left:6px">StableLens</span>
      </td></tr>
      <tr><td style="padding:12px 28px 0">
        <p style="margin:0;font-size:13px;color:#6B7280;text-transform:uppercase;letter-spacing:.04em">Private beta</p>
        <h1 style="margin:6px 0 0;font-size:22px;letter-spacing:-.01em">You're in. Welcome to StableLens.</h1>
        <p style="margin:14px 0 0;font-size:15px;line-height:1.5">Thanks for joining the waitlist. Your invite is ready: dashboards, a peg monitor with email alerts, a company directory, a regulation tracker and analysis tools for stablecoins.</p>
      </td></tr>
      <tr><td style="padding:22px 28px 6px">
        <a href="${e(input.url)}" style="display:inline-block;background:#BF2A17;color:#fff;text-decoration:none;font-weight:600;font-size:14px;padding:10px 18px;border-radius:6px">Accept your invite</a>
        <p style="margin:10px 0 0;font-size:12px;color:#6B7280">Or enter code <span style="font-family:ui-monospace,monospace;color:#1C1917">${e(input.code)}</span> after signing in.</p>
      </td></tr>
      <tr><td style="padding:18px 28px 12px">
        <p style="margin:0 0 12px;font-size:13px;font-weight:600">Get started in 3 steps</p>
        <table role="presentation" cellpadding="0" cellspacing="0">${stepsHtml}</table>
      </td></tr>
    </table>
    <p style="max-width:520px;margin:16px auto 0;font-size:12px;line-height:1.5;color:#6B7280">
      Questions? See the <a href="${e(input.helpUrl)}" style="color:#6B7280">FAQ</a> or reply to this email.
      You get this because you joined the StableLens waitlist.
    </p>
  </td></tr></table>
</body></html>`;
  return { subject, text, html };
}
