import { describe, expect, it } from "vitest";
import { formatEventDate } from "./types";

describe("formatEventDate", () => {
  it("formats without timezone drift", () => {
    expect(formatEventDate("2025-07-18")).toBe("18 Jul 2025");
    expect(formatEventDate("2024-01-01", "month")).toBe("Jan 2024");
  });
});
