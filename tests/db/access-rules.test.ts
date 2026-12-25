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
