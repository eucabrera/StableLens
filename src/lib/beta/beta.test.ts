import { describe, expect, it } from "vitest";
import { npsScore, parseFeedback, PROMPT_AFTER_MS, PROMPT_COOLDOWN_DAYS, shouldPrompt } from "./feedback";
import { betaGateEnabled, buildInviteEmail, generateInviteCode, inviteUrl, isAdminEmail, normalizeCode } from "./invites";

describe("invite codes", () => {
  it("generates readable codes without ambiguous characters", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateInviteCode();
      expect(code).toMatch(/^SL-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
      expect(code).not.toMatch(/[01IO]/);
    }
    expect(generateInviteCode(() => new Uint8Array(8))).toBe("SL-AAAA-AAAA");
  });

  it("normalizes typed codes", () => {
    expect(normalizeCode("  sl-7kq4-m9xt ")).toBe("SL-7KQ4-M9XT");
    expect(normalizeCode("x")).toBeNull();
    expect(normalizeCode("bad code!")).toBeNull();
    expect(normalizeCode(42)).toBeNull();
  });

  it("builds invite links", () => {
    expect(inviteUrl("https://stablelens.netlify.app/", "SL-AAAA-BBBB")).toBe("https://stablelens.netlify.app/invite/SL-AAAA-BBBB");
  });

  it("checks admins and the gate switch", () => {
    expect(isAdminEmail("Eu@Example.com", "a@b.com, eu@example.com")).toBe(true);
    expect(isAdminEmail("x@example.com", "eu@example.com")).toBe(false);
    expect(isAdminEmail("eu@example.com", "")).toBe(false);
    expect(isAdminEmail(null, "eu@example.com")).toBe(false);
    expect(betaGateEnabled(undefined)).toBe(true);
    expect(betaGateEnabled("on")).toBe(true);
    expect(betaGateEnabled(" OFF ")).toBe(false);
  });

  it("writes an invite email with the link, code and 3 steps", () => {
    const mail = buildInviteEmail({ url: "https://x.test/invite/SL-AAAA-BBBB", code: "SL-AAAA-BBBB", helpUrl: "https://x.test/help" });
    expect(mail.text).toContain("https://x.test/invite/SL-AAAA-BBBB");
    expect(mail.text).toContain("1. Open your invite");
    expect(mail.text).toContain("3. Explore");
    expect(mail.html).toContain('href="https://x.test/invite/SL-AAAA-BBBB"');
  });
});

describe("feedback", () => {
  it("keeps valid answers and drops unknown values", () => {
    const parsed = parseFeedback({
      answers: { goal: "  check USDC  ", success: "Partly", useful: "Peg monitor", friction: "", wish: "x".repeat(3000), extra: "no" },
      nps: 9,
      path: "/monitor",
    });
    expect(parsed).not.toBeNull();
    expect(parsed!.answers.goal).toBe("check USDC");
    expect(parsed!.answers.success).toBe("Partly");
    expect(parsed!.answers.wish).toHaveLength(2000);
    expect(parsed!.nps).toBe(9);
    expect(parsed!.path).toBe("/monitor");
    expect(parseFeedback({ answers: { success: "Maybe", useful: "Nope" }, nps: 11 })).toBeNull();
    expect(parseFeedback({ nps: 0, path: "https://evil" })).toEqual({
      answers: { goal: "", success: "", useful: "", friction: "", wish: "" },
      nps: 0,
      path: null,
    });
    expect(parseFeedback(null)).toBeNull();
  });

  it("computes NPS", () => {
    expect(npsScore([])).toBeNull();
    expect(npsScore([10, 9, 8, 7, 0])).toBe(20);
    expect(npsScore([3, 4])).toBe(-100);
  });

  it("prompts once after enough active time", () => {
    const now = Date.UTC(2027, 0, 2);
    const base = { activeMs: PROMPT_AFTER_MS, lastSubmitted: null, snoozedUntil: null, now };
    expect(shouldPrompt(base)).toBe(true);
    expect(shouldPrompt({ ...base, activeMs: PROMPT_AFTER_MS - 1 })).toBe(false);
    expect(shouldPrompt({ ...base, snoozedUntil: now + 1000 })).toBe(false);
    expect(shouldPrompt({ ...base, lastSubmitted: now - 86_400_000 })).toBe(false);
    expect(shouldPrompt({ ...base, lastSubmitted: now - (PROMPT_COOLDOWN_DAYS + 1) * 86_400_000 })).toBe(true);
  });
});
