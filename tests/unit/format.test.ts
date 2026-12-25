import { describe, expect, it } from "vitest";
import { fill } from "@/i18n";
import { formatDate, formatINR } from "@/lib/format";

describe("formatINR", () => {
  it("groups digits the Indian way", () => {
    expect(formatINR(124990)).toBe("₹1,24,990");
    expect(formatINR(10000000)).toBe("₹1,00,00,000");
    expect(formatINR(0)).toBe("₹0");
  });
});

describe("formatDate", () => {
  it("shows plain dates as written", () => {
    expect(formatDate("2026-01-05")).toBe("05/01/2026");
  });

  it("shows moments as the date in India", () => {
    expect(formatDate("2026-12-31T20:00:00Z")).toBe("01/01/2027");
  });
});

describe("fill", () => {
  it("replaces known placeholders only, and does not treat values as patterns", () => {
    expect(fill("{a} and {b}", { a: "$&" })).toBe("$& and {b}");
  });
});
