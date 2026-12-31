/**
 * Checks the database's access rules through the same API the browser uses.
 * Needs the local database: npm run db:start
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;
type Person = { client: Client; id: string; household: string; asset: string };

const local = JSON.parse(
  execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }),
) as { API_URL: string; PUBLISHABLE_KEY: string; SECRET_KEY: string };
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(local.API_URL)) throw new Error("These tests run only on a local database.");

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const newClient = (key: string): Client => createClient<Database>(local.API_URL, key, options);
const admin = newClient(local.SECRET_KEY);
const visitor = newClient(local.PUBLISHABLE_KEY);
const password = "correct-horse-1";
const DENIED = "42501";

let categoryId: string;
let asha: Person;
let ravi: Person;

async function createPerson(name: string): Promise<Person> {
  const email = `${name}-${randomUUID()}@example.com`;
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
  if (created.error) throw created.error;
  const client = newClient(local.PUBLISHABLE_KEY);
  const login = await client.auth.signInWithPassword({ email, password });
  if (login.error) throw login.error;
  const household = await client.from("households").select("id").single();
  if (household.error) throw household.error;
  const asset = await client
    .from("assets")
    .insert({ household_id: household.data.id, category_id: categoryId, name: `${name}'s fridge`, brand: "Sample" })
    .select("id")
    .single();
  if (asset.error) throw asset.error;
  return { client, id: created.data.user.id, household: household.data.id, asset: asset.data.id };
}

beforeAll(async () => {
  const category = await visitor.from("asset_categories").select("id").eq("slug", "refrigerators").single();
  if (category.error) throw category.error;
  categoryId = category.data.id;
  [asha, ravi] = await Promise.all([createPerson("Asha"), createPerson("Ravi")]);
});

afterAll(async () => {
  await Promise.all([asha, ravi].filter(Boolean).map((person) => admin.auth.admin.deleteUser(person.id)));
});

describe("new accounts", () => {
  it("get a profile and a household they own", async () => {
    const profile = await asha.client.from("profiles").select("full_name, locale").single();
    expect(profile.data).toEqual({ full_name: "Asha", locale: "en" });
    const members = await asha.client.from("household_members").select("user_id, role");
    expect(members.data).toEqual([{ user_id: asha.id, role: "owner" }]);
  });
});

describe("visitors who are not logged in", () => {
  const privateTables = [
    "profiles", "households", "household_members", "assets", "documents", "service_records",
    "service_parts", "warranties", "maintenance_reminders", "notifications", "technicians",
    "technician_services", "access_permissions", "resale_passports", "subscriptions",
    "payments", "audit_logs", "contact_messages",
  ] as const;

  it.each(privateTables)("cannot read %s", async (table) => {
    const { error } = await visitor.from(table).select("id").limit(1);
    expect(error?.code).toBe(DENIED);
  });

  it("can read the 12 categories but not change them", async () => {
    const { data } = await visitor.from("asset_categories").select("slug");
    expect(data).toHaveLength(12);
    const { error } = await asha.client.from("asset_categories").insert({ slug: "x", name: "x", icon: "x", sort_order: 99 });
    expect(error?.code).toBe(DENIED);
  });
});

describe("one household and another", () => {
  it("cannot see each other's records", async () => {
    const assets = await ravi.client.from("assets").select("id");
    expect(assets.data).toEqual([{ id: ravi.asset }]);
    for (const table of ["profiles", "households", "household_members", "audit_logs"] as const) {
      const { data, error } = await ravi.client.from(table).select("*");
      expect(error).toBeNull();
      expect(JSON.stringify(data)).not.toContain(asha.household);
      expect(JSON.stringify(data)).not.toContain(asha.id);
    }
  });

  it("cannot edit or delete each other's assets", async () => {
    const edit = await ravi.client.from("assets").update({ name: "taken" }).eq("id", asha.asset).select();
    expect(edit.data).toEqual([]);
    const remove = await ravi.client.from("assets").delete().eq("id", asha.asset).select();
    expect(remove.data).toEqual([]);
    const still = await asha.client.from("assets").select("name").eq("id", asha.asset).single();
    expect(still.data?.name).toBe("Asha's fridge");
  });

  it("cannot add records to each other's households", async () => {
    const asset = await ravi.client.from("assets").insert({ household_id: asha.household, category_id: categoryId, name: "x", brand: "x" });
    expect(asset.error?.code).toBe(DENIED);
    const warranty = await ravi.client.from("warranties").insert({ household_id: asha.household, asset_id: asha.asset });
    expect(warranty.error?.code).toBe(DENIED);
  });

  it("cannot attach their own record to someone else's asset", async () => {
    const { error } = await ravi.client.from("warranties").insert({ household_id: ravi.household, asset_id: asha.asset });
    expect(error?.code).toBe("23503");
  });

  it("cannot join each other's households or move assets between them", async () => {
    const join = await ravi.client.from("household_members").insert({ household_id: asha.household, user_id: ravi.id });
    expect(join.error?.code).toBe(DENIED);
    const move = await ravi.client.from("assets").update({ household_id: asha.household }).eq("id", ravi.asset);
    expect(move.error?.code).toBe(DENIED);
  });

  it("cannot pretend that someone else added an asset", async () => {
    const { error } = await ravi.client
      .from("assets")
      .insert({ household_id: ravi.household, category_id: categoryId, name: "x", brand: "x", created_by: asha.id });
    expect(error?.code).toBe(DENIED);
  });
});

describe("service records", () => {
  const record = () => ({
    household_id: asha.household, asset_id: asha.asset, service_date: "2026-04-18",
    service_type: "repair", labour_charges: 500, parts_cost: 750, other_charges: 99.5,
  });

  it("add up their own total", async () => {
    const { data } = await asha.client.from("service_records").insert(record()).select("total_amount, source, approval_status").single();
    expect(data).toEqual({ total_amount: 1349.5, source: "customer", approval_status: "not_required" });
  });

  it("cannot be passed off as confirmed by a technician", async () => {
    const forged = await asha.client.from("service_records").insert({ ...record(), source: "technician", approval_status: "approved" });
    expect(forged.error?.code).toBe(DENIED);
    const upgraded = await asha.client.from("service_records").update({ approval_status: "approved" }).eq("asset_id", asha.asset);
    expect(upgraded.error?.code).toBe(DENIED);
  });

  it("from a technician cannot be rewritten by the customer", async () => {
    const provider = await admin.from("service_records")
      .insert({ ...record(), source: "technician", approval_status: "pending", description: "Original" }).select("id").single();
    expect(provider.error).toBeNull();
    const edit = await asha.client.from("service_records").update({ description: "Changed" }).eq("id", provider.data!.id).select();
    expect(edit.data).toEqual([]);
    const part = await asha.client.from("service_parts")
      .insert({ household_id: asha.household, service_record_id: provider.data!.id, name: "Extra part" });
    expect(part.error?.code).toBe(DENIED);
  });
});

describe("saving a service record", () => {
  const record = {
    service_date: "2026-04-18", service_type: "repair", description: "Gasket", provider_name: null, provider_phone: null,
    labour_charges: 300, parts_cost: 800, other_charges: 0, next_service_date: null, notes: null,
  };
  const save = (person: Person, args: Partial<Database["public"]["Functions"]["save_service_record"]["Args"]> = {}) =>
    person.client.rpc("save_service_record", { p_id: null as unknown as string, p_asset_id: person.asset, p_record: record, p_parts: [{ name: "Gasket", quantity: 2, unit_cost: 400 }], ...args });
  const addReminder = async (person: Person) => (await person.client.from("maintenance_reminders")
    .insert({ household_id: person.household, asset_id: person.asset, title: "Clean coils", due_date: "2026-04-01" }).select("id").single()).data!.id;

  it("keeps the record, its parts and the reminder in step", async () => {
    const reminder = await addReminder(asha);
    const saved = await save(asha, { p_reminder: { id: reminder, due_date: "2026-10-18", completed_at: null, last_done_on: "2026-04-18" } });
    expect(saved.error).toBeNull();
    const read = () => asha.client.from("service_records").select("total_amount, source, created_by, service_parts(name, quantity)").eq("id", saved.data!).single();
    expect((await read()).data).toEqual({ total_amount: 1100, source: "customer", created_by: asha.id, service_parts: [{ name: "Gasket", quantity: 2 }] });
    const moved = await asha.client.from("maintenance_reminders").select("due_date, last_done_on").eq("id", reminder).single();
    expect(moved.data).toEqual({ due_date: "2026-10-18", last_done_on: "2026-04-18" });

    const edited = await save(asha, { p_id: saved.data!, p_record: { ...record, labour_charges: 0 }, p_parts: [] });
    expect(edited.error).toBeNull();
    expect((await read()).data).toMatchObject({ total_amount: 800, service_parts: [] });
  });

  it("saves nothing when one part of it fails", async () => {
    const count = async () => (await asha.client.from("service_records").select("id", { count: "exact", head: true })).count;
    const before = await count();
    const failed = await save(asha, { p_reminder: { id: randomUUID(), due_date: "2027-01-01" } });
    expect(failed.error?.code).toBe("P0002");
    expect(await count()).toBe(before);
  });

  it("can't reach into another household or a technician's record", async () => {
    expect((await save(ravi, { p_asset_id: asha.asset })).error?.code).toBe("P0002");
    const reminder = await addReminder(asha);
    expect((await save(ravi, { p_reminder: { id: reminder, due_date: "2027-01-01" } })).error?.code).toBe("P0002");
    const provider = await admin.from("service_records")
      .insert({ household_id: asha.household, asset_id: asha.asset, service_date: "2026-04-18", service_type: "repair", source: "technician", approval_status: "approved" }).select("id").single();
    expect((await save(asha, { p_id: provider.data!.id })).error?.code).toBe("P0002");
    expect((await visitor.rpc("save_service_record", { p_id: randomUUID(), p_asset_id: asha.asset, p_record: record })).error?.code).toBe(DENIED);
  });
});

describe("the daily job", () => {
  /** The job lives in a schema the API can't reach, so these run inside the database. */
  const sql = (query: string) =>
    execFileSync("docker", ["exec", "-i", "supabase_db_fixfolio", "psql", "-U", "postgres", "-At", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();
  const run = (date: string) => sql(`select private.create_due_notifications('${date}')`);
  const alerts = async (person: Person) =>
    (await person.client.from("notifications").select("kind, title, link, details, dedupe_key").order("dedupe_key")).data!;

  it("sends each alert once, on the days that were chosen", async () => {
    const person = await createPerson("Job");
    const other = await createPerson("Other");
    try {
      const base = { household_id: person.household, asset_id: person.asset, created_by: person.id, created_at: "2030-01-01T00:00:00Z" };
      const { data: reminders, error } = await admin.from("maintenance_reminders").insert([
        { ...base, title: "Filter", due_date: "2030-06-30", notify_days_before: [30, 7, 0], completed_at: null },
        { ...base, title: "Silent", due_date: "2030-06-30", notify_days_before: [], completed_at: null },
        { ...base, title: "Finished", due_date: "2030-06-30", notify_days_before: [30, 7, 0], completed_at: "2030-05-01T00:00:00Z" },
      ]).select("id, title");
      expect(error).toBeNull();
      const { asset_id, household_id, created_at } = base;
      const warranty = await admin.from("warranties").insert({ asset_id, household_id, created_at, end_date: "2030-06-23", warranty_type: "extended" }).select("id").single();
      const filter = reminders!.find((reminder) => reminder.title === "Filter")!.id;
      const keys = async () => (await alerts(person)).map((alert) => alert.dedupe_key);

      run("2030-05-30");
      expect(await keys()).toEqual([`warranty:${warranty.data!.id}:2030-06-23:30`]);
      run("2030-05-31");
      run("2030-05-31");
      expect(await keys()).toEqual([`maintenance:${filter}:2030-06-30:30`, `warranty:${warranty.data!.id}:2030-06-23:30`]);
      // The job was down from the 7-day point until the day itself: one alert, not two.
      run("2030-06-30");
      expect((await keys()).filter((key) => key?.startsWith("maintenance"))).toEqual([`maintenance:${filter}:2030-06-30:0`, `maintenance:${filter}:2030-06-30:30`]);
      // A month late is too late to say anything.
      run("2030-08-01");
      expect(await keys()).toHaveLength(4);

      const [first] = await alerts(person);
      expect(first).toMatchObject({ kind: "maintenance", title: "Filter", link: `/assets/${person.asset}?tab=maintenance`, details: { asset_name: "Job's fridge", date: "2030-06-30" } });
      expect(await alerts(other)).toEqual([]);
    } finally {
      await Promise.all([person, other].map(({ id }) => admin.auth.admin.deleteUser(id)));
    }
  });

  it("says nothing about days before the entry was made", async () => {
    const person = await createPerson("Late");
    try {
      await admin.from("warranties").insert({ household_id: person.household, asset_id: person.asset, end_date: "2031-03-20", created_at: "2031-03-15T00:00:00Z" });
      run("2031-03-16");
      expect(await alerts(person)).toEqual([]);
      run("2031-03-20");
      expect(await alerts(person)).toHaveLength(1);
    } finally {
      await admin.auth.admin.deleteUser(person.id);
    }
  });

  it("hands emails only to the email function, once, and only for people who want them", async () => {
    const secret = sql("select job_secret from private.job_settings");
    expect((await asha.client.rpc("claim_reminder_emails", { p_secret: secret, p_limit: 5 })).error?.code).toBe(DENIED);
    expect((await admin.rpc("claim_reminder_emails", { p_secret: "guess", p_limit: 5 })).error?.code).toBe(DENIED);
    expect((await asha.client.rpc("email_reminders_ready")).error).toBeNull();

    const [wants, refuses] = await Promise.all([createPerson("Wants"), createPerson("Refuses")]);
    try {
      await refuses.client.from("profiles").update({ email_notifications: false }).eq("id", refuses.id);
      const note = (user_id: string, extra = {}) => ({ user_id, kind: "maintenance", title: "Filter", link: "/reminders", details: { asset_name: "AC", date: "2030-01-01" }, read_at: null as string | null, ...extra });
      const added = await admin.from("notifications").insert([note(wants.id), note(wants.id), note(wants.id, { read_at: "2026-01-01T00:00:00Z" }), note(refuses.id)]).select("id");
      expect(added.error).toBeNull();
      const claim = async () => (await admin.rpc("claim_reminder_emails", { p_secret: secret, p_limit: 200 })).data!.filter((row) => [wants.id, refuses.id].includes(row.user_id));
      const first = await claim();
      expect(first.map((row) => [row.user_id, (row.items as unknown[]).length])).toEqual([[wants.id, 2]]);
      expect(await claim()).toEqual([]);
      const failed = (first[0].items as { id: string }[]).map((item) => item.id);
      await admin.rpc("finish_reminder_emails", { p_secret: secret, p_status: "failing", p_sent: 0, p_failed: failed });
      expect(await claim()).toHaveLength(1);
    } finally {
      await Promise.all([wants, refuses].map(({ id }) => admin.auth.admin.deleteUser(id)));
    }
  });
});

describe("alerts on a device", () => {
  const sql = (query: string) =>
    execFileSync("docker", ["exec", "-i", "supabase_db_fixfolio", "psql", "-U", "postgres", "-At", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();
  const device = (host = "https://fcm.googleapis.com/fcm/send") => ({ p_endpoint: `${host}/${randomUUID()}`, p_p256dh: "B".repeat(87), p_auth: "a".repeat(22) });
  const devices = async (person: Person) => (await person.client.from("push_devices").select("id, user_id")).data!;

  it("keeps each person's devices to themselves and never gives out the address", async () => {
    const mine = device();
    expect((await asha.client.rpc("save_push_device", mine)).error).toBeNull();
    expect(await devices(asha)).toHaveLength(1);
    expect(await devices(ravi)).toEqual([]);
    expect((await asha.client.from("push_devices").select("endpoint")).error?.code).toBe(DENIED);
    expect((await asha.client.from("push_devices").insert({ user_id: asha.id, session_id: randomUUID(), endpoint: "x", p256dh: "x", auth: "x" })).error?.code).toBe(DENIED);
    expect((await visitor.rpc("save_push_device", device())).error?.code).toBe(DENIED);
    await ravi.client.rpc("remove_push_device", { p_endpoint: mine.p_endpoint });
    expect(await devices(asha)).toHaveLength(1);
    // The same browser, now used by someone else.
    expect((await ravi.client.rpc("save_push_device", mine)).error).toBeNull();
    expect([(await devices(asha)).length, (await devices(ravi)).length]).toEqual([0, 1]);
    await ravi.client.rpc("remove_push_device", { p_endpoint: mine.p_endpoint });
    expect(await devices(ravi)).toEqual([]);
  });

  it("sends only to real push services", async () => {
    for (const host of ["https://example.com", "http://fcm.googleapis.com", "https://fcm.googleapis.com.example.com", "https://fcm.googleapis.com@example.com", "https://evilpush.apple.com"]) {
      expect((await asha.client.rpc("save_push_device", device(host))).error?.code).toBe("22023");
    }
    for (const host of ["https://web.push.apple.com", "https://updates.push.services.mozilla.com/wpush/v2", "https://wns2-pn1p.notify.windows.com/w"]) {
      const real = device(host);
      expect((await asha.client.rpc("save_push_device", real)).error).toBeNull();
      await asha.client.rpc("remove_push_device", { p_endpoint: real.p_endpoint });
    }
  });

  it("hands alerts only to the push function, once, and stops at logout", async () => {
    const secret = sql("select job_secret from private.job_settings");
    expect((await asha.client.rpc("claim_push_alerts", { p_secret: secret, p_limit: 5 })).error?.code).toBe(DENIED);
    expect((await asha.client.rpc("push_keys", { p_secret: secret })).error?.code).toBe(DENIED);
    expect((await admin.rpc("push_keys", { p_secret: "guess" })).error?.code).toBe(DENIED);
    expect((await asha.client.rpc("push_public_key")).error).toBeNull();

    const [phone, none] = await Promise.all([createPerson("Phone"), createPerson("None")]);
    try {
      const [kept, gone] = [device(), device()];
      for (const one of [kept, gone]) expect((await phone.client.rpc("save_push_device", one)).error).toBeNull();
      const note = (user_id: string, read_at: string | null = null) => ({ user_id, kind: "maintenance", title: "Regular service", link: "/reminders", details: { asset_name: "AC", date: "2030-01-01" }, read_at });
      expect((await admin.from("notifications").insert([note(phone.id), note(phone.id, "2026-01-01T00:00:00Z"), note(none.id)])).error).toBeNull();
      const claim = async () => (await admin.rpc("claim_push_alerts", { p_secret: secret, p_limit: 1000 })).data!.filter((row) => [phone.id, none.id].includes(row.user_id));
      const first = await claim();
      expect(first.map((row) => [row.user_id, (row.items as unknown[]).length, (row.devices as unknown[]).length])).toEqual([[phone.id, 1, 2]]);
      expect(await claim()).toEqual([]);

      const failed = (first[0].items as { id: string }[]).map((item) => item.id);
      const finish = { p_secret: secret, p_status: "failing", p_sent: 0, p_failed: failed, p_gone: [gone.p_endpoint] };
      expect((await admin.rpc("finish_push_alerts", finish)).error).toBeNull();
      expect((await claim())[0].devices).toMatchObject([{ endpoint: kept.p_endpoint }]);

      await admin.rpc("finish_push_alerts", { ...finish, p_gone: [] });
      await phone.client.auth.signOut();
      expect(await claim()).toEqual([]);
      expect(sql(`select count(*) from public.push_devices where user_id = '${phone.id}'`)).toBe("0");
    } finally {
      await Promise.all([phone, none].map(({ id }) => admin.auth.admin.deleteUser(id)));
    }
  });

  it("allows one service interval for each asset", async () => {
    const add = () => asha.client.from("maintenance_reminders").insert({
      household_id: asha.household, asset_id: asha.asset, title: "Regular service", due_date: "2030-01-01", repeat_every: 6, repeat_unit: "month", is_service_interval: true });
    expect((await add()).error).toBeNull();
    expect((await add()).error?.code).toBe("23505");
  });
});

describe("things only the server may write", () => {
  it("refuses a self-made subscription, payment or notification", async () => {
    const subscription = await asha.client.from("subscriptions").insert({ user_id: asha.id, plan: "premium", status: "active" });
    const payment = await asha.client.from("payments").insert({ user_id: asha.id, amount_paise: 9900, status: "captured" });
    const notification = await asha.client.from("notifications").insert({ user_id: asha.id, kind: "system", title: "x" });
    expect([subscription, payment, notification].map((r) => r.error?.code)).toEqual([DENIED, DENIED, DENIED]);
  });

  it("keeps resale link hashes away from browsers", async () => {
    const { error } = await asha.client.from("resale_passports").select("token_hash");
    expect(error?.code).toBe(DENIED);
  });

  it("records changes in an activity log that nobody can edit", async () => {
    const { data } = await asha.client.from("audit_logs").select("action, entity_type, actor_id").eq("entity_id", asha.asset);
    expect(data).toContainEqual({ action: "created", entity_type: "assets", actor_id: asha.id });
    const { error } = await asha.client.from("audit_logs").delete().eq("entity_id", asha.asset);
    expect(error?.code).toBe(DENIED);
  });
});

describe("technicians", () => {
  it("get no customer data from having a profile", async () => {
    const profile = await ravi.client.from("technicians").insert({ business_name: "Ravi Repairs" }).select("id").single();
    expect(profile.error).toBeNull();
    const assets = await ravi.client.from("assets").select("id").eq("id", asha.asset);
    expect(assets.data).toEqual([]);
    const others = await asha.client.from("technicians").select("id");
    expect(others.data).toEqual([]);
  });

  it("cannot give themselves access", async () => {
    const { error } = await ravi.client.from("access_permissions").insert({
      household_id: asha.household, asset_id: asha.asset, invited_email: "x@example.com",
      expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    });
    expect(error?.code).toBe(DENIED);
  });
});

describe("technicians and consent", () => {
  type Rpc = Database["public"]["Functions"];
  const work = {
    service_date: "2026-04-18", service_type: "repair", description: "Compressor checked", labour_charges: 500,
    parts_cost: 200, other_charges: 0, next_service_date: null, notes: null,
  };
  const none = null as unknown as string;
  let tech: Person;
  let rival: Person;
  let techId: string;

  const setUp = async (person: Person, name: string) => {
    const { data, error } = await person.client.rpc("save_technician_profile", {
      p_profile: { business_name: name, contact_phone: "+919876543210", city: "Jaipur", state: "Rajasthan", service_areas: ["Mansarovar"] }, p_category_ids: [categoryId],
    });
    expect(error).toBeNull();
    return data!;
  };
  const invite = async (history = false, person = asha) =>
    (await person.client.rpc("invite_technician", { p_asset_id: person.asset, p_name: "Repair person", p_access_days: 30, p_can_view_history: history })).data!;
  const giveAccess = async (person: Person, history = false) =>
    (await person.client.rpc("accept_invitation", { p_token: await invite(history) })).data!;
  const send = (person: Person, permission: string, args: Partial<Rpc["send_service_record"]["Args"]> = {}) =>
    person.client.rpc("send_service_record", { p_permission_id: permission, p_id: none, p_record: work, p_parts: [{ name: "Relay", quantity: 1, unit_cost: 200 }], ...args });
  const stored = async (id: string) =>
    (await asha.client.from("service_records").select("source, approval_status, provider_name, total_amount, description, updated_at, reviewed_at, service_parts(name)").eq("id", id).single()).data!;
  const review = async (id: string, approve: boolean, args: Partial<Rpc["review_service_record"]["Args"]> = {}, person = asha) =>
    person.client.rpc("review_service_record", { p_id: id, p_version: (await stored(id)).updated_at, p_approve: approve, ...args });

  beforeAll(async () => {
    [tech, rival] = await Promise.all([createPerson("Tech"), createPerson("Rival")]);
    techId = await setUp(tech, "Tech Repairs");
    await setUp(rival, "Rival Repairs");
  });
  afterAll(async () => {
    await Promise.all([tech, rival].map((person) => admin.auth.admin.deleteUser(person.id)));
  });

  it("keeps a profile's categories in step and private to its owner", async () => {
    const services = () => tech.client.from("technician_services").select("category_id");
    expect((await services()).data).toEqual([{ category_id: categoryId }]);
    expect(await setUp(tech, "Tech Repairs")).toBe(techId);
    expect((await services()).data).toHaveLength(1);
    expect((await asha.client.from("technicians").select("id").eq("id", techId)).data).toEqual([]);
  });

  it("refuses visitors everywhere", async () => {
    const calls = await Promise.all([
      visitor.rpc("household_technicians"), visitor.rpc("technician_assets"), visitor.rpc("technician_records"),
      visitor.rpc("preview_invitation", { p_token: "x" }), visitor.rpc("accept_invitation", { p_token: "x" }),
      visitor.rpc("technician_asset_history", { p_permission_id: randomUUID() }),
      visitor.rpc("invite_technician", { p_asset_id: asha.asset, p_name: "x", p_access_days: 7, p_can_view_history: true }),
      visitor.rpc("send_service_record", { p_permission_id: randomUUID(), p_id: none, p_record: work }),
      visitor.rpc("review_service_record", { p_id: randomUUID(), p_version: "2026-01-01", p_approve: true }),
      visitor.rpc("end_technician_access", { p_permission_id: randomUUID() }), visitor.rpc("withdraw_service_record", { p_id: randomUUID() }),
      visitor.rpc("save_technician_profile", { p_profile: {}, p_category_ids: [] }),
    ]);
    expect(calls.map((call) => call.error?.code)).toEqual(calls.map(() => DENIED));
  });

  it("invites to one's own assets only, and never shows the link again", async () => {
    const other = await ravi.client.rpc("invite_technician", { p_asset_id: asha.asset, p_name: "x", p_access_days: 7, p_can_view_history: true });
    expect(other.error?.code).toBe("P0002");
    const forever = await asha.client.rpc("invite_technician", { p_asset_id: asha.asset, p_name: "x", p_access_days: 400, p_can_view_history: true });
    expect(forever.error?.code).toBe("23514");
    const token = await invite();
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    const rows = await asha.client.from("access_permissions").select("*");
    expect(JSON.stringify(rows.data)).not.toContain(token);
    expect(JSON.stringify((await asha.client.rpc("household_technicians")).data)).not.toContain(token);
    expect((await ravi.client.rpc("household_technicians")).data).toEqual([]);
  });

  it("opens one asset to the first person who accepts, and to nobody else", async () => {
    const token = await invite();
    const preview = await tech.client.rpc("preview_invitation", { p_token: token });
    expect(preview.data).toEqual([{ customer_name: "Asha", category_name: "Refrigerators", category_slug: "refrigerators", access_days: 30, can_view_history: false, own_household: false }]);
    const [first, second] = await Promise.all([tech, rival].map((person) => person.client.rpc("accept_invitation", { p_token: token })));
    expect([first.data, second.data].filter(Boolean)).toHaveLength(1);
    const [winner, loser] = first.data ? [tech, rival] : [rival, tech];
    expect((await loser.client.rpc("technician_assets")).data).toEqual([]);
    const seen = (await winner.client.rpc("technician_assets")).data!;
    expect(seen).toHaveLength(1);
    expect(Object.keys(seen[0]).sort()).toEqual([
      "accepted_at", "asset_name", "brand", "can_view_history", "category_name", "category_slug",
      "customer_name", "expires_at", "model_number", "permission_id", "serial_number",
    ]);
    // Access through the functions opens none of the household's tables.
    for (const table of ["assets", "service_records", "documents", "warranties", "access_permissions", "profiles", "households"] as const) {
      expect(JSON.stringify((await winner.client.from(table).select("*")).data)).not.toContain(asha.household);
    }
    expect((await winner.client.rpc("preview_invitation", { p_token: token })).data).toEqual([]);
    await asha.client.rpc("end_technician_access", { p_permission_id: seen[0].permission_id });
  });

  it("refuses cancelled and expired links, people without a profile, and one's own home", async () => {
    const cancelled = await invite();
    const { data: open } = await asha.client.from("access_permissions").select("id").is("accepted_at", null).is("revoked_at", null).order("created_at", { ascending: false }).limit(1).single();
    expect((await ravi.client.rpc("end_technician_access", { p_permission_id: open!.id })).data).toBe(false);
    expect((await asha.client.rpc("end_technician_access", { p_permission_id: open!.id })).data).toBe(true);
    expect((await tech.client.rpc("accept_invitation", { p_token: cancelled })).data).toBeNull();

    const late = await invite();
    await admin.from("access_permissions").update({ created_at: "2026-01-01T00:00:00Z", expires_at: "2026-01-08T00:00:00Z" })
      .eq("household_id", asha.household).is("accepted_at", null).is("revoked_at", null);
    expect((await tech.client.rpc("accept_invitation", { p_token: late })).data).toBeNull();

    const token = await invite();
    expect((await asha.client.rpc("accept_invitation", { p_token: token })).error?.code).toBe("P0002");
    const own = await invite(false, tech);
    expect((await tech.client.rpc("accept_invitation", { p_token: own })).error?.code).toBe(DENIED);
  });

  it("shares past service only when asked to, and never what it cost", async () => {
    await asha.client.from("service_records").insert({ household_id: asha.household, asset_id: asha.asset, service_date: "2025-01-02", service_type: "repair", description: "Old repair", labour_charges: 777, notes: "Private note" });
    const closed = await giveAccess(tech, false);
    expect((await tech.client.rpc("technician_asset_history", { p_permission_id: closed })).data).toEqual([]);
    const open = await giveAccess(tech, true);
    // The newer invitation replaces the older access to the same asset.
    expect((await tech.client.rpc("technician_assets")).data!.map((row) => row.permission_id)).toEqual([open]);
    const history = await tech.client.rpc("technician_asset_history", { p_permission_id: open });
    expect(history.data!.map((row) => row.description)).toContain("Old repair");
    expect(JSON.stringify(history.data)).not.toMatch(/777|Private note/);
    expect((await rival.client.rpc("technician_asset_history", { p_permission_id: open })).data).toEqual([]);
  });

  it("holds a technician's record back until the customer approves exactly what they saw", async () => {
    const access = await giveAccess(tech);
    const sent = await send(tech, access, { p_record: { ...work, provider_name: "Some Brand", approval_status: "approved" } });
    const id = sent.data!;
    const before = await stored(id);
    expect(before).toMatchObject({ source: "technician", approval_status: "pending", provider_name: "Tech Repairs", total_amount: 700, service_parts: [{ name: "Relay" }] });
    const notes = () => asha.client.from("notifications").select("read_at, details").eq("link", `/service-history/${id}/review`);
    expect((await notes()).data).toMatchObject([{ read_at: null, details: { event: "sent", business: "Tech Repairs" } }]);

    // Neither the technician nor a stranger can approve it.
    expect((await review(id, true, {}, tech)).data).toBe("missing");
    expect((await review(id, true, {}, ravi)).data).toBe("missing");
    expect((await asha.client.from("service_records").update({ approval_status: "approved" }).eq("id", id)).error?.code).toBe(DENIED);

    // The price went up while the customer was reading.
    expect((await send(tech, access, { p_id: id, p_record: { ...work, labour_charges: 5000 } })).error).toBeNull();
    expect((await asha.client.rpc("review_service_record", { p_id: id, p_version: before.updated_at, p_approve: true })).data).toBe("changed");
    expect((await stored(id)).approval_status).toBe("pending");
    expect((await notes()).data).toHaveLength(1);

    expect((await review(id, true)).data).toBe("done");
    expect(await stored(id)).toMatchObject({ approval_status: "approved", total_amount: 5200 });
    expect((await notes()).data![0].read_at).not.toBeNull();
    // Settled for good: nobody can reword it, withdraw it or decide again.
    expect((await send(tech, access, { p_id: id })).error?.code).toBe("P0002");
    expect((await tech.client.rpc("withdraw_service_record", { p_id: id })).data).toBe(false);
    expect((await review(id, false)).data).toBe("changed");
  });

  it("lets a declined record be corrected or withdrawn, by its author only", async () => {
    const access = await giveAccess(tech);
    const id = (await send(tech, access)).data!;
    expect((await review(id, false, { p_note: " Wrong date " })).data).toBe("done");
    const mine = (await tech.client.rpc("technician_records")).data!.find((row) => row.id === id);
    expect(mine).toMatchObject({ approval_status: "rejected", review_note: "Wrong date", customer_name: "Asha", permission_id: access });
    const theirs = await giveAccess(rival);
    expect((await send(rival, theirs, { p_id: id })).error?.code).toBe("P0002");
    expect((await rival.client.rpc("withdraw_service_record", { p_id: id })).data).toBe(false);
    expect((await send(tech, access, { p_id: id })).data).toBe(id);
    expect((await stored(id)).approval_status).toBe("pending");
    expect((await tech.client.rpc("withdraw_service_record", { p_id: id })).data).toBe(true);
    expect((await asha.client.from("service_records").select("id").eq("id", id)).data).toEqual([]);
    expect((await asha.client.from("notifications").select("id").eq("link", `/service-history/${id}/review`)).data).toEqual([]);
  });

  it("stops everything the moment access ends", async () => {
    const access = await giveAccess(tech, true);
    const id = (await send(tech, access)).data!;
    expect((await tech.client.rpc("end_technician_access", { p_permission_id: access })).data).toBe(false);
    expect((await asha.client.rpc("end_technician_access", { p_permission_id: access })).data).toBe(true);
    expect((await tech.client.rpc("technician_assets")).data).toEqual([]);
    expect((await tech.client.rpc("technician_asset_history", { p_permission_id: access })).data).toEqual([]);
    expect((await send(tech, access)).error?.code).toBe(DENIED);
    expect((await send(tech, access, { p_id: id })).error?.code).toBe(DENIED);
    expect((await tech.client.rpc("technician_records")).data!.find((row) => row.id === id))
      .toMatchObject({ permission_id: null, asset_name: null, customer_name: null, category_name: "Refrigerators" });
    // The customer can still decide about work that was sent in time.
    expect((await review(id, true)).data).toBe("done");

    // Time running out does the same as ending it.
    const timed = await giveAccess(tech);
    await admin.from("access_permissions").update({ created_at: "2026-01-01T00:00:00Z", expires_at: "2026-01-31T00:00:00Z" }).eq("id", timed);
    expect((await tech.client.rpc("technician_assets")).data).toEqual([]);
    expect((await send(tech, timed)).error?.code).toBe(DENIED);
  });

  it("settles the customer's reminder with the approval, or does neither", async () => {
    const access = await giveAccess(tech);
    const id = (await send(tech, access)).data!;
    const { data: reminder } = await asha.client.from("maintenance_reminders")
      .insert({ household_id: asha.household, asset_id: asha.asset, title: "Coils", due_date: "2026-04-01" }).select("id").single();
    const { data: foreign } = await ravi.client.from("maintenance_reminders")
      .insert({ household_id: ravi.household, asset_id: ravi.asset, title: "Ravi's", due_date: "2026-04-01" }).select("id").single();
    expect((await review(id, true, { p_reminder: { id: foreign!.id, due_date: "2030-01-01" } })).error?.code).toBe("P0002");
    expect((await stored(id)).approval_status).toBe("pending");
    expect((await review(id, true, { p_reminder: { id: reminder!.id, due_date: "2026-10-18", completed_at: null, last_done_on: "2026-04-18" } })).data).toBe("done");
    expect((await asha.client.from("maintenance_reminders").select("due_date").eq("id", reminder!.id).single()).data).toEqual({ due_date: "2026-10-18" });
  });

  it("limits how much can pile up", async () => {
    const access = await giveAccess(rival);
    const future = await send(rival, access, { p_record: { ...work, service_date: "2099-01-01" } });
    expect(future.error?.code).toBe("22008");
    const tries = [];
    for (let count = 0; count < 21; count += 1) tries.push(await send(rival, access, { p_parts: [] }));
    expect(tries.filter((attempt) => attempt.error === null)).toHaveLength(20);
    expect(tries.at(-1)!.error?.hint).toBe("rate_limited");

    let refused = null;
    for (let count = 0; count < 21 && !refused; count += 1) {
      refused = (await ravi.client.rpc("invite_technician", { p_asset_id: ravi.asset, p_name: "x", p_access_days: 7, p_can_view_history: false })).error;
      if (count < 20) expect(refused).toBeNull();
    }
    expect(refused?.hint).toBe("rate_limited");
  });
});

describe("files", () => {
  const pdf = new Blob(["%PDF-1.4"], { type: "application/pdf" });

  it("stay inside their own household's folder", async () => {
    const path = `${asha.household}/${randomUUID()}.pdf`;
    const own = await asha.client.storage.from("documents").upload(path, pdf);
    expect(own.error).toBeNull();

    const intrusion = await ravi.client.storage.from("documents").upload(`${asha.household}/x.pdf`, pdf);
    expect(intrusion.error).not.toBeNull();
    expect((await ravi.client.storage.from("documents").download(path)).error).not.toBeNull();
    expect((await ravi.client.storage.from("documents").createSignedUrl(path, 60)).error).not.toBeNull();

    const open = await fetch(`${local.API_URL}/storage/v1/object/public/documents/${path}`);
    expect(open.ok).toBe(false);
    const signed = await asha.client.storage.from("documents").createSignedUrl(path, 60);
    expect((await fetch(signed.data!.signedUrl)).ok).toBe(true);

    expect((await asha.client.storage.from("documents").remove([path])).error).toBeNull();
  });

  it("must be of an allowed type", async () => {
    const html = new Blob(["<script></script>"], { type: "text/html" });
    const { error } = await asha.client.storage.from("documents").upload(`${asha.household}/x.html`, html);
    expect(error).not.toBeNull();
  });
});

describe("bill details and AI readings", () => {
  it("lets a household save its bill's number and tax, and nobody else change them", async () => {
    const bill = await asha.client.from("documents").insert({
      household_id: asha.household, asset_id: asha.asset, kind: "invoice", file_name: "Bill.pdf", storage_path: `${asha.household}/${randomUUID()}.pdf`,
      mime_type: "application/pdf", size_bytes: 10, invoice_number: "GE/1042", tax_amount: 8419.69,
    }).select("id").single();
    expect(bill.error).toBeNull();
    expect((await ravi.client.from("documents").update({ invoice_number: "X" }).eq("id", bill.data!.id).select()).data).toEqual([]);
    expect((await asha.client.from("documents").update({ tax_amount: -1 }).eq("id", bill.data!.id)).error).not.toBeNull();
    const saved = await asha.client.from("documents").update({ invoice_number: "GE/1043" }).eq("id", bill.data!.id).select("invoice_number, tax_amount").single();
    expect(saved.data).toEqual({ invoice_number: "GE/1043", tax_amount: 8419.69 });
  });
  it("allows 20 AI readings a day, each person on their own, and none to visitors", async () => {
    const claims = await Promise.all(Array.from({ length: 22 }, () => asha.client.rpc("claim_ai_scan")));
    expect(claims.filter(({ data }) => data === true)).toHaveLength(20);
    expect((await ravi.client.rpc("claim_ai_scan")).data).toBe(true);
    expect((await visitor.rpc("claim_ai_scan")).error?.code).toBe(DENIED);
  });
});

describe("contact form", () => {
  it("accepts three messages an hour from one address, then stops", async () => {
    const email = `${randomUUID()}@example.com`;
    const send = async () => (await visitor.rpc("submit_contact_message", { p_name: "Asha", p_email: email, p_message: "Hello from a test" })).data;
    expect([await send(), await send(), await send(), await send()]).toEqual(["ok", "ok", "ok", "rate_limited"]);
    await admin.from("contact_messages").delete().eq("email", email);
  });
});

describe("deleting an account", () => {
  it("removes its household and everything in it", async () => {
    const person = await createPerson("Temp");
    const removed = await admin.auth.admin.deleteUser(person.id);
    expect(removed.error).toBeNull();
    const count = { count: "exact", head: true } as const;
    const left = await Promise.all([
      admin.from("profiles").select("id", count).eq("id", person.id),
      admin.from("households").select("id", count).eq("id", person.household),
      admin.from("assets").select("id", count).eq("household_id", person.household),
      admin.from("audit_logs").select("id", count).eq("household_id", person.household),
    ]);
    expect(left.map((result) => result.count)).toEqual([0, 0, 0, 0]);
  });
});

describe("deleting your own account", () => {
  const pdf = new Blob(["%PDF-1.4"], { type: "application/pdf" });

  it("refuses visitors, and anyone who hasn't just typed their password", async () => {
    expect((await visitor.rpc("delete_my_account")).error?.code).toBe(DENIED);

    const person = await createPerson("Unlocked");
    const { data: account } = await admin.auth.admin.getUserById(person.id);
    const link = await admin.auth.admin.generateLink({ type: "magiclink", email: account.user!.email! });
    const byEmail = newClient(local.PUBLISHABLE_KEY);
    expect((await byEmail.auth.verifyOtp({ token_hash: link.data.properties!.hashed_token, type: "email" })).error).toBeNull();
    expect((await byEmail.rpc("delete_my_account")).data).toBe("login_needed");
    expect((await admin.from("assets").select("id").eq("id", person.asset)).data).toHaveLength(1);
    await admin.auth.admin.deleteUser(person.id);
  });

  it("waits until every file is gone, then removes the person and nobody else", async () => {
    const person = await createPerson("Leaving");
    const path = `${person.household}/${randomUUID()}.pdf`;
    expect((await person.client.storage.from("documents").upload(path, pdf)).error).toBeNull();
    expect((await person.client.rpc("delete_my_account")).data).toBe("files_left");
    expect((await person.client.from("assets").select("id")).data).toHaveLength(1);

    await person.client.storage.from("documents").remove([path]);
    expect((await person.client.rpc("delete_my_account")).data).toBe("deleted");
    expect((await admin.auth.admin.getUserById(person.id)).data.user).toBeNull();
    expect((await admin.from("households").select("id").eq("id", person.household)).data).toEqual([]);
    expect((await asha.client.from("assets").select("id").eq("id", asha.asset)).data).toHaveLength(1);
  });
});

describe("a stolen or shared phone", () => {
  it("can't change the password without the current one", async () => {
    const person = await createPerson("Careful");
    expect((await person.client.auth.updateUser({ password: "taken-over-1" })).error?.code).toBe("current_password_required");
    expect((await person.client.auth.updateUser({ password: "taken-over-1", current_password: "a-guess-1" })).error?.code).toBe("current_password_invalid");
    expect((await person.client.auth.updateUser({ password: "new-horse-2", current_password: password })).error).toBeNull();
    await admin.auth.admin.deleteUser(person.id);
  });
});

describe("resale passports", () => {
  type Args = Database["public"]["Functions"]["create_resale_passport"]["Args"];
  const nothing = { p_serial: false, p_price: false, p_costs: false, p_documents: false };
  const everything = { p_serial: true, p_price: true, p_costs: true, p_documents: true };
  let seller: Person;

  const preview = async (options = nothing) =>
    (await seller.client.rpc("preview_resale_passport", { p_asset_id: seller.asset, ...options })).data![0];
  const create = async (options = nothing, args: Partial<Args> = {}) => seller.client.rpc("create_resale_passport", {
    p_asset_id: seller.asset, ...options, p_days: 30, p_fingerprint: (await preview(options)).fingerprint, p_consent: true, ...args,
  });
  const view = async (token: string, client = visitor) => (await client.rpc("view_resale_passport", { p_token: token })).data;

  beforeAll(async () => {
    seller = await createPerson("Seller");
    const { id, household: household_id, asset: asset_id } = seller;
    const base = { household_id, asset_id };
    const results = await Promise.all([
      seller.client.from("assets").update({
        name: "Fridge, call 98765 43210", model_number: "FR-9876543210", serial_number: "SERIAL-1", purchase_price: 27990, purchase_date: "2024-01-05",
        purchase_location: "Private bazaar", seller_name: "Private shop", notes: "Private note", expected_resale_price: 11111,
      }).eq("id", asset_id),
      seller.client.from("warranties").insert({ ...base, end_date: "2027-01-01", provider: "Private provider", coverage_notes: "Private cover" }),
      admin.from("documents").insert({ ...base, uploaded_by: id, kind: "invoice", file_name: "Private bill.pdf", storage_path: `${household_id}/${randomUUID()}.pdf`, mime_type: "application/pdf", size_bytes: 10, invoice_number: "PRIVATE-9" }),
      ...([["customer", "not_required", "Own entry, me@example.com"], ["technician", "approved", "Approved entry"], ["technician", "pending", "Pending entry"], ["technician", "rejected", "Declined entry"]] as const)
        .map(([source, approval_status, description]) => admin.from("service_records").insert({
          ...base, created_by: id, source, approval_status, description, service_date: "2025-06-09", service_type: "repair",
          provider_name: "Private technician", provider_phone: "+919812345678", notes: "Private note", labour_charges: 8888,
        })),
    ]);
    for (const { error } of results) expect(error).toBeNull();
  });
  afterAll(async () => { await admin.auth.admin.deleteUser(seller.id); });

  it("show a visitor what was agreed to, and nothing about the owner", async () => {
    const token = (await create()).data!;
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    const [passport] = (await view(token))!;
    expect(passport.report).toEqual((await preview()).report);
    expect(Object.keys(passport).sort()).toEqual(["created_at", "expires_at", "report"]);
    expect(Object.keys(passport.report as object).sort()).toEqual([
      "brand", "category", "category_slug", "condition", "model_number", "name", "purchase_date", "services", "warranties",
    ]);
    const text = JSON.stringify(passport);
    for (const secret of [seller.id, seller.household, seller.asset, "Private", "PRIVATE", "Seller", "98765 43210", "9812345678", "me@example.com", "SERIAL-1", "27990", "11111", "8888", "Pending entry", "Declined entry"]) {
      expect(text).not.toContain(secret);
    }
    expect(passport.report).toMatchObject({ name: "Fridge, call •••", model_number: "FR-9876543210" });
    const services = (passport.report as { services: { description: string; confirmed: boolean }[] }).services;
    expect(services.map((row) => [row.description, row.confirmed]).sort()).toEqual([["Approved entry", true], ["Own entry, •••", false]]);
  });

  it("add only the extras that were chosen, and never the files", async () => {
    const [passport] = (await view((await create(everything)).data!))!;
    expect(passport.report).toMatchObject({ serial_number: "SERIAL-1", purchase_price: 27990, documents: [{ kind: "invoice", count: 1 }] });
    expect((passport.report as { services: { total: number }[] }).services.map((row) => row.total)).toEqual([8888, 8888]);
    expect(JSON.stringify(passport)).not.toMatch(/private|\.pdf/i);
  });

  it("stay a copy of what the owner checked", async () => {
    const { fingerprint } = await preview();
    const token = (await create()).data!;
    const added = await seller.client.from("service_records").insert({ household_id: seller.household, asset_id: seller.asset, service_date: "2025-07-01", service_type: "repair", description: "Later entry" }).select("id").single();
    expect(JSON.stringify(await view(token))).not.toContain("Later entry");
    const stale = await create(nothing, { p_fingerprint: fingerprint });
    expect([stale.error, stale.data]).toEqual([null, null]);
    await seller.client.from("service_records").delete().eq("id", added.data!.id);
  });

  it("need consent, a sensible length and one's own asset", async () => {
    expect((await create(nothing, { p_consent: false })).error?.code).toBe("22023");
    expect((await create(nothing, { p_days: 91 })).error?.code).toBe("22023");
    expect((await create(nothing, { p_days: 0 })).error?.code).toBe("22023");
    expect((await create(nothing, { p_asset_id: asha.asset })).error?.code).toBe("P0002");
    expect((await ravi.client.rpc("preview_resale_passport", { p_asset_id: seller.asset, ...nothing })).error?.code).toBe("P0002");
    const calls = await Promise.all([
      visitor.rpc("preview_resale_passport", { p_asset_id: seller.asset, ...nothing }),
      visitor.rpc("create_resale_passport", { p_asset_id: seller.asset, ...nothing, p_days: 7, p_fingerprint: "x", p_consent: true }),
      visitor.rpc("stop_resale_passport", { p_id: randomUUID() }),
      seller.client.from("resale_passports").select("report"),
      seller.client.from("resale_passports").update({ expires_at: "2030-01-01" }).eq("asset_id", seller.asset),
    ]);
    expect(calls.map((call) => call.error?.code)).toEqual(calls.map(() => DENIED));
  });

  it("stop at once when the owner says so, when time is up and when the asset goes", async () => {
    const newest = async () => (await seller.client.from("resale_passports").select("id").order("created_at", { ascending: false }).limit(1).single()).data!.id;
    const stopped = (await create()).data!;
    const id = await newest();
    expect((await ravi.client.rpc("stop_resale_passport", { p_id: id })).data).toBe(false);
    expect(await view(stopped)).toHaveLength(1);
    expect((await seller.client.rpc("stop_resale_passport", { p_id: id })).data).toBe(true);
    expect(await view(stopped)).toEqual([]);
    expect((await admin.from("resale_passports").select("report").eq("id", id).single()).data).toEqual({ report: {} });

    const late = (await create()).data!;
    await admin.from("resale_passports").update({ created_at: "2026-01-01T00:00:00Z", expires_at: "2026-01-08T00:00:00Z" }).eq("id", await newest());
    expect(await view(late)).toEqual([]);
    expect(await view("0".repeat(64))).toEqual([]);

    const orphan = (await create()).data!;
    await seller.client.from("assets").delete().eq("id", seller.asset);
    expect(await view(orphan)).toEqual([]);
  });

  it("are limited to 20 a day for each household", async () => {
    const fresh = await createPerson("Busy");
    try {
      const args = { p_asset_id: fresh.asset, ...nothing };
      const { fingerprint } = (await fresh.client.rpc("preview_resale_passport", args)).data![0];
      const all = await Promise.all(Array.from({ length: 22 }, () => fresh.client.rpc("create_resale_passport", { ...args, p_days: 7, p_fingerprint: fingerprint, p_consent: true })));
      expect(all.filter((result) => result.data)).toHaveLength(20);
      expect(all.filter((result) => result.error?.hint === "rate_limited")).toHaveLength(2);
    } finally {
      await admin.auth.admin.deleteUser(fresh.id);
    }
  });
});
