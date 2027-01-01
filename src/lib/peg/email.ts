import { formatPct, formatPrice } from "@/lib/format";

export interface AlertEmailInput {
  symbol: string;
  name: string;
  price: number;
  deviationPct: number;
  threshold: number;
  /** Absolute URL of the coin's monitor page. */
  coinUrl: string;
  /** Absolute URL where the person manages their alerts. */
  manageUrl: string;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function buildAlertEmail(input: AlertEmailInput) {
  const dev = formatPct(input.deviationPct);
  const direction = input.deviationPct < 0 ? "below" : "above";
  const subject = `${input.symbol} is ${dev} off its $1 peg`;
  const summary = `${input.name} (${input.symbol}) is trading at ${formatPrice(input.price)}, ${Math.abs(input.deviationPct).toFixed(2)}% ${direction} its $1 peg. That crosses your ±${input.threshold}% alert.`;

  const text = [
    summary,
    "",
    `Live chart: ${input.coinUrl}`,
    "",
    `You get this because you set a ±${input.threshold}% alert for ${input.symbol} on StableLens.`,
    `Manage or remove your alerts: ${input.manageUrl}`,
  ].join("\n");

  const e = escapeHtml;
  const html = `<!doctype html>
<html><body style="margin:0;background:#FDFAF5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1C1917">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#FFFFFF;border:1px solid #EDE8DE;border-radius:10px">
      <tr><td style="padding:24px 28px 8px">
        <span style="display:inline-block;width:24px;height:24px;border-radius:12px;background:#BF2A17;color:#fff;font-weight:700;font-size:13px;line-height:24px;text-align:center">S</span>
        <span style="font-weight:600;font-size:15px;vertical-align:middle;margin-left:6px">StableLens</span>
      </td></tr>
      <tr><td style="padding:12px 28px 0">
        <p style="margin:0;font-size:13px;color:#6B7280;text-transform:uppercase;letter-spacing:.04em">Peg alert · ±${e(String(input.threshold))}%</p>
        <h1 style="margin:6px 0 0;font-size:22px;letter-spacing:-.01em">${e(input.symbol)} is ${e(dev)} off its $1 peg</h1>
        <p style="margin:14px 0 0;font-size:15px;line-height:1.5">${e(summary)}</p>
        <p style="margin:18px 0 0;font-family:ui-monospace,monospace;font-size:28px">${e(formatPrice(input.price))}</p>
      </td></tr>
      <tr><td style="padding:22px 28px 26px">
        <a href="${e(input.coinUrl)}" style="display:inline-block;background:#BF2A17;color:#fff;text-decoration:none;font-weight:600;font-size:14px;padding:10px 18px;border-radius:6px">View live chart</a>
      </td></tr>
    </table>
    <p style="max-width:520px;margin:16px auto 0;font-size:12px;line-height:1.5;color:#6B7280">
      You get this because you set a ±${e(String(input.threshold))}% alert for ${e(input.symbol)} on StableLens.
      <a href="${e(input.manageUrl)}" style="color:#6B7280">Manage or remove your alerts</a>.
    </p>
  </td></tr></table>
</body></html>`;

  return { subject, text, html };
}
