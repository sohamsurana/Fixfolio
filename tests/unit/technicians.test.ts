import { describe, expect, it } from "vitest";
import { withNext } from "@/lib/auth/routes";
import { accessState, checkBusiness, checkInvite, endedAt, isInvitationToken, type BusinessInput } from "@/lib/technicians/validation";

const id = "11111111-1111-4111-8111-111111111111";

describe("checkInvite", () => {
  it("shares past service only when it was ticked", () => {
    const input = { asset_id: id, name: " Sharma Cooling ", days: "30", history: "" };
    expect(checkInvite(input)).toEqual({ ok: true, invite: { assetId: id, name: "Sharma Cooling", days: 30, history: false } });
    expect(checkInvite({ ...input, history: "yes" })).toMatchObject({ invite: { history: true } });
  });
  it("refuses lengths that aren't offered", () => {
    expect(checkInvite({ asset_id: "x", name: "", days: "365", history: "" }))
      .toEqual({ ok: false, problems: { asset_id: "required", name: "required", days: "choice_invalid" } });
  });
});

describe("access over time", () => {
  const now = new Date("2026-12-25T12:00:00Z");
  const [past, future] = ["2026-12-20T00:00:00Z", "2026-12-30T00:00:00Z"];
  it.each([
    ["active", past, future, null], ["ended", past, past, null], ["ended", past, future, past],
    ["waiting", null, future, null], ["expired", null, past, null], ["cancelled", null, future, past],
  ])("is %s", (state, accepted_at, expires_at, revoked_at) => {
    expect(accessState({ accepted_at, expires_at, revoked_at }, now)).toBe(state);
  });
  it("ended on whichever day came first", () => {
    expect(endedAt({ expires_at: past, revoked_at: future })).toBe(past);
    expect(endedAt({ expires_at: future, revoked_at: past })).toBe(past);
  });
});

describe("checkBusiness", () => {
  const input: BusinessInput = {
    business_name: "Sharma Cooling", contact_phone: "98765 43210", contact_email: "", state: "Rajasthan", city: "Jaipur",
    service_areas: "Mansarovar, , Mansarovar,Malviya Nagar", about: "",
  };
  it("tidies the phone number and the areas", () => {
    expect(checkBusiness(input, [id, id, "x"])).toMatchObject({
      ok: true, categories: [id], profile: { contact_phone: "+919876543210", contact_email: null, service_areas: ["Mansarovar", "Malviya Nagar"], about: null },
    });
  });
  it("says what is missing", () => {
    expect(checkBusiness({ ...input, contact_phone: "0141 2345678", contact_email: "a@b", state: "Nowhere" }, []))
      .toEqual({ ok: false, needsCategory: true, problems: { contact_phone: "mobile_invalid", contact_email: "email_invalid", state: "choice_invalid" } });
  });
});

it("keeps the way back to an invitation while someone signs up", () => {
  expect(withNext("/register", "/dashboard")).toBe("/register");
  expect(withNext("/login", "/invite/ab")).toBe("/login?next=%2Finvite%2Fab");
  expect(isInvitationToken("a".repeat(64))).toBe(true);
  expect([undefined, "", "A".repeat(64), "a".repeat(63), ["a".repeat(64)]].some(isInvitationToken)).toBe(false);
});
