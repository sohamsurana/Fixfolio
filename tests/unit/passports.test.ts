import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PassportReportView } from "@/components/passports/passport-report";
import { getMessages } from "@/i18n";
import { isPassportDays, readPassportOptions, type PassportReport } from "@/lib/passports/report";

describe("passport options", () => {
  it("share only what was plainly switched on", () => {
    expect(readPassportOptions({ serial: true, price: "true", costs: 1, extra: true })).toEqual({ serial: true, price: false, costs: false, documents: false });
    expect(readPassportOptions(null)).toEqual({ serial: false, price: false, costs: false, documents: false });
  });
  it("accept only the lengths on offer", () => {
    expect([7, 30, 90, 365, "7", null].map(isPassportDays)).toEqual([true, true, true, false, false, false]);
  });
});

describe("the report", () => {
  const { app } = getMessages();
  const { passportReport, warranty, conditions, serviceTypes, documentKinds, asset } = app;
  const base: PassportReport = {
    name: "Bedroom AC", brand: "Sample", model_number: null, category: "Air conditioners", category_slug: "air-conditioners",
    condition: "good", purchase_date: "2024-01-05", warranties: [{ type: "manufacturer", start_date: null, end_date: "2026-01-04" }], services: [],
  };
  const service = { date: "2025-06-09", type: "repair", description: null, confirmed: false, parts: [{ name: "Relay", quantity: 2 }] };
  const draw = (report: Partial<PassportReport>, today = "2026-01-05") => renderToStaticMarkup(createElement(PassportReportView, {
    report: { ...base, ...report }, today, t: { passportReport, warranty, conditions, serviceTypes, documentKinds, warrantyTypes: asset.warrantyTypes },
  }));

  it("works out the warranty on the day it is read", () => {
    expect(draw({}, "2025-01-05")).toContain(warranty.active);
    expect(draw({}, "2026-01-04")).toContain(warranty.expiring);
    expect(draw({}, "2026-01-05")).toContain(warranty.expired);
  });
  it("marks every record as confirmed or not", () => {
    const html = draw({ services: [service, { ...service, confirmed: true }] });
    expect(html.split(passportReport.unconfirmed)).toHaveLength(2);
    expect(html).toContain("2 records, 1 confirmed by a technician");
    expect(html).toContain("Relay × 2");
  });
  it("doesn't mention what the owner kept back, or call an empty history clean", () => {
    const html = draw({});
    for (const label of [passportReport.serial, passportReport.price, passportReport.documents, "₹"]) expect(html).not.toContain(label);
    expect(html).toContain(passportReport.servicesNone.replace("'", "&#x27;"));
    expect(draw({ serial_number: null, purchase_price: 0, documents: [] })).toContain("₹0");
  });
});
