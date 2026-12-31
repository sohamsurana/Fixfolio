import { describe, expect, it } from "vitest";
import { emptyAiBill, words } from "./scan-helpers";
import { addAiReading } from "@/lib/scan/ai-result";
import { extractBill } from "@/lib/scan/extract";
import { billToReadings, emptyScan, fillForm, warrantyEnd } from "@/lib/scan/form";
import { amountInWords, findAmounts, findDate, findDurations } from "@/lib/scan/values";

const pages = [{ width: 1000, height: 1400 }];
const today = "2026-12-25";
const read = (lines: [number, string][][], fromPhoto = false) => extractBill(words(lines), pages, { today, fromPhoto });

const dealer: [number, string][][] = [
  [[380, "Gupta Electronics"]],
  [[300, "GSTIN: 08ABCDE1234F1Z5"]],
  [[420, "TAX INVOICE"]],
  [[40, "Bill To: Meera Joshi"], [640, "Invoice No: GE/2024-25/1042"]],
  [[640, "Invoice Date: 14/03/2025"]],
  [[40, "S.No"], [120, "Description of Goods"], [520, "HSN"], [600, "Qty"], [700, "Rate"], [860, "Amount"]],
  [[40, "1"], [120, "LG 1.5 Ton 5 Star Split AC"], [520, "8415"], [600, "1"], [700, "30,070.31"], [860, "30,070.31"]],
  [[120, "Model No: US-Q19YNZE"]],
  [[120, "Serial No: 402NAXJ1P482"]],
  [[640, "Taxable Value"], [860, "30,070.31"]],
  [[640, "CGST @ 14%"], [860, "4,209.85"]],
  [[640, "SGST @ 14%"], [860, "4,209.84"]],
  [[640, "Grand Total"], [860, "₹38,490.00"]],
  [[40, "Amount in words: Rupees Thirty Eight Thousand Four Hundred Ninety Only"]],
  [[40, "Warranty: 1 year comprehensive warranty from date of invoice."]],
];

describe("reading values", () => {
  it("reads dates the Indian way", () => {
    expect(["14/03/2025", "9-11-24", "03.08.2025", "25 Dec 2025", "2025-01-31"].map((text) => findDate(text)?.date))
      .toEqual(["2025-03-14", "2024-11-09", "2025-08-03", "2025-12-25", "2025-01-31"]);
    expect(findDate("31/02/2025")).toBeNull();
    expect(findDate("Ph: 0141-2345678")).toBeNull();
  });
  it("reads amounts, in digits and in words", () => {
    expect(findAmounts("Total ₹1,24,990.50", { fromPhoto: false }).map((amount) => amount.value)).toEqual([124990.5]);
    expect(amountInWords("Rupees Thirty Eight Thousand Four Hundred Ninety Only")).toBe(38490);
    expect(amountInWords("Rupees One Lakh Twenty Five Thousand only")).toBe(125000);
    expect(amountInWords("Thank you, visit again")).toBeNull();
  });
  it("reads lengths of cover", () => {
    expect(findDurations("Warranty 2 years on product, 5 years on tank")).toEqual([24, 60]);
    expect(findDurations("18 months")).toEqual([18]);
  });
});

describe("reading a bill", () => {
  it("finds every detail on a clear one", () => {
    const bill = read(dealer);
    expect(bill).toMatchObject({
      merchant: { value: "Gupta Electronics" }, invoiceNumber: { value: "GE/2024-25/1042" }, purchaseDate: { value: "2025-03-14", sure: true },
      total: { value: 38490, sure: true }, tax: { value: 8419.69 }, warrantyEnd: null, warrantyMonths: { value: [12] },
    });
    expect(bill.products).toHaveLength(1);
    expect(bill.products[0]).toMatchObject({
      name: { value: "LG 1.5 Ton 5 Star Split AC" }, brand: { value: "LG" }, model: { value: "US-Q19YNZE" }, serial: { value: "402NAXJ1P482" },
      price: { value: 38490 }, category: { value: "air-conditioners", sure: false },
    });
  });
  it("leaves out what the bill doesn't say", () => {
    expect(read([[[400, "Estimate"]], [[380, "Rough slip"]], [[40, "Table repair and polish"]], [[40, "Come again"]]])).toMatchObject({
      invoiceNumber: null, purchaseDate: null, total: null, tax: null, warrantyEnd: null, warrantyMonths: null, products: [],
    });
    expect(read([])).toMatchObject({ merchant: null, total: null, products: [] });
  });
  it("is never sure of a date that hasn't come yet", () => {
    const later = dealer.map((line) => line.map(([x, text]) => [x, text.replace("14/03/2025", "14/03/2027")] as [number, string]));
    expect(read(later).purchaseDate?.sure ?? false).toBe(false);
  });
});

describe("reading a bill from a photo", () => {
  // The layout of Tally, with answers under their labels and an address line in between.
  const tally: [number, string][][] = [
    [[500, "Invoice No."], [760, "Dated"]],
    [[40, "Sample Computers - (from 1-Apr-2024 )"]],
    [[500, "2087"], [760, "12-Sep-25"]],
    [[200, "Description of Goods"], [860, "Amount"]],
    [[520, "HSN/SAC"], [620, "Quantity"], [740, "Rate"]],
    [[60, "WIRELESS MOUSE-COSMICBYTE"], [520, "847160"], [620, "1"], [740, "NO"], [860, "2,000.00"]],
    [[80, "COMET"]],
    [[400, "Total"], [860, "2,360.00"]],
    [[40, "Indian Rupees Two Thousand Three Hundred Sixty Only"]],
  ];
  it("finds answers under their labels, and headings that came out as two lines", () => {
    const bill = read(tally, true);
    expect(bill).toMatchObject({
      merchant: { value: "Sample Computers" }, invoiceNumber: { value: "2087" }, purchaseDate: { value: "2025-09-12" }, total: { value: 2360 },
    });
    expect(bill.products).toMatchObject([{ name: { value: "WIRELESS MOUSE-COSMICBYTE COMET" }, brand: { value: "Cosmic Byte" }, price: { value: 2360 } }]);
  });
  it("puts a label back together, and finds a number that wrapped", () => {
    const bill = read([
      [[40, "Bill"], [85, "No:"], [130, "VS-88213"]],
      [[40, "Product"], [200, "Description"], [560, "Qty"], [860, "Total"]],
      [[40, "Televisions"], [200, "Samsung 43 inch Smart TV"], [560, "1"], [860, "28,990.00"]],
      [[200, "IMEI/Serial No:"]],
      [[200, "0B7C3NEX500217"]],
      [[40, "Grand Total"], [860, "28,990.00"]],
    ], true);
    expect(bill.invoiceNumber?.value).toBe("VS-88213");
    expect(bill.products).toMatchObject([{ name: { value: "Samsung 43 inch Smart TV" }, serial: { value: "0B7C3NEX500217" } }]);
  });
});

describe("filling the form", () => {
  const categories = [{ id: "cat-ac", slug: "air-conditioners" }];
  it("copies the bill and leaves the rest blank", () => {
    const bill = read(dealer);
    const form = fillForm(billToReadings(bill, bill.products[0], categories));
    expect(form).toMatchObject({
      category_id: "cat-ac", brand: "LG", purchase_date: "2025-03-14", purchase_price: "38490", seller_name: "Gupta Electronics",
      invoice_number: "GE/2024-25/1042", tax_amount: "8419.69", warranty_start: "", warranty_end: "",
    });
  });
  it("never replaces what is already saved", () => {
    const bill = read(dealer);
    const form = fillForm(billToReadings(bill, bill.products[0], categories), { ...emptyScan, name: "Bedroom AC", purchase_price: "35000" });
    expect(form).toMatchObject({ name: "Bedroom AC", purchase_price: "35000", serial_number: "402NAXJ1P482" });
  });
  it("works out the last day of cover", () => {
    expect(warrantyEnd("2025-03-14", 12)).toBe("2026-03-13");
    expect(warrantyEnd("2025-01-31", 1)).toBe("2025-02-28");
    expect(warrantyEnd("2024-02-29", 12)).toBe("2025-02-28");
    expect(warrantyEnd("", 12)).toBeNull();
  });
});

describe("AI reading", () => {
  const lines = dealer.filter((line) => !line.some(([, text]) => /Serial No/.test(text)));
  it("throws away anything that isn't on the bill", () => {
    const bill = addAiReading(read(lines), {
      ...emptyAiBill, merchant: "Sharma Traders", warranty_end: "2027-03-13", warranty_months: 60,
      products: [{ name: "LG 1.5 Ton 5 Star Split AC", brand: "LG", model_number: "US-Q19YNZE", serial_number: "MADEUP123", price: 38490 }],
    }, words(lines), pages, false);
    expect(bill).toMatchObject({ merchant: { value: "Gupta Electronics" }, warrantyEnd: null, warrantyMonths: { value: [12] } });
    expect(bill.products[0].serial).toBeNull();
  });
  it("marks what it adds for a look", () => {
    const blank = { ...read([]) };
    const bill = addAiReading(blank, { ...emptyAiBill, merchant: "Gupta Electronics", total: 38490, purchase_date: "2025-03-14" }, words(dealer), pages, false);
    expect(bill).toMatchObject({ merchant: { sure: false }, total: { value: 38490, sure: false }, purchaseDate: { value: "2025-03-14", sure: false } });
  });
});
