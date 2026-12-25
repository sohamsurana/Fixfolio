import { expect, test, type Browser, type Page } from "@playwright/test";
import { addDays, todayInIndia } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { admin, createAccount, expectToFit, login } from "./helpers";

const today = todayInIndia();
type Account = Awaited<ReturnType<typeof createAccount>>;

async function addAsset(account: Account, name: string) {
  const { data: category } = await admin.from("asset_categories").select("id").eq("slug", "air-conditioners").single();
  const { data, error } = await admin.from("assets")
    .insert({ household_id: account.household, created_by: account.id, category_id: category!.id, name, brand: "Sample", model_number: "SB-15T", purchase_price: 38490 })
    .select("id").single();
  if (error) throw error;
  return data.id;
}

/** A second person, with a browser of their own. */
async function newPerson(browser: Browser) {
  const { viewport, isMobile, userAgent, deviceScaleFactor } = test.info().project.use;
  return (await browser.newContext({ viewport, isMobile, userAgent, deviceScaleFactor, baseURL: test.info().project.use.baseURL })).newPage();
}

async function invite(page: Page, asset: string, { history = false } = {}) {
  await page.goto(`/technicians/new?asset=${asset}`);
  await page.getByLabel("Who is it for?").fill("AC person");
  await page.getByText("7 days", { exact: true }).click();
  if (history) await page.getByLabel("Show them past service too").check();
  await page.getByRole("button", { name: "Create invitation link" }).click();
  return page.getByLabel("Invitation link").inputValue();
}

async function setUpBusiness(page: Page) {
  await page.getByLabel("Business name").fill("Sharma Cooling");
  await page.getByLabel("Mobile number").fill("98765 43210");
  await page.getByText("Air conditioners", { exact: true }).click();
  await page.getByLabel("State or union territory").selectOption("Rajasthan");
  await page.getByLabel("City or town").fill("Jaipur");
  await page.getByRole("button", { name: "Save and continue" }).click();
}

test("a technician is invited, sends a record, corrects it, and loses access", async ({ page, browser }) => {
  test.slow();
  const customer = await createAccount({ name: "Meera Joshi" });
  const asset = await addAsset(customer, "Bedroom AC");
  await addAsset(customer, "Secret fridge");
  await admin.from("service_records").insert({ household_id: customer.household, asset_id: asset, created_by: customer.id, service_date: addDays(today, -200), service_type: "repair", description: "Fan motor changed", labour_charges: 4321 });
  await login(page, customer.email);

  // The form says what is missing, and what will be shared.
  await page.goto("/technicians");
  await expect(page.getByRole("heading", { name: "Nobody has access" })).toBeVisible();
  await page.getByRole("link", { name: "Invite a technician" }).click();
  await page.getByRole("button", { name: "Create invitation link" }).click();
  await expect(page.getByText("This is needed.")).toHaveCount(2);
  await expect(page.getByText("its past service without costs")).toHaveCount(0);
  await page.getByLabel("Show them past service too").check();
  await expect(page.getByText("its past service without costs")).toBeVisible();
  await expectToFit(page);
  const link = await invite(page, asset, { history: true });
  expect(link).toMatch(/\/invite\/[0-9a-f]{64}$/);
  const share = await page.getByRole("link", { name: "Send on WhatsApp" }).getAttribute("href");
  expect(decodeURIComponent(share!)).toContain(link);
  await expectToFit(page);

  // A technician who has never used Fixfolio. They are never asked to set up a home.
  const technician = await createAccount({ onboarded: false, name: "Vikas Sharma" });
  const theirs = await newPerson(browser);
  await theirs.goto(link);
  await expect(theirs.getByRole("link", { name: "Create a free account" })).toHaveAttribute("href", /\/register\?next=/);
  await expect(theirs.getByText("Meera")).toHaveCount(0);
  await theirs.getByRole("link", { name: "Log in" }).click();
  await theirs.getByLabel("Email address").fill(technician.email);
  await theirs.getByRole("textbox", { name: "Password" }).fill("test-password-1");
  await theirs.getByRole("button", { name: "Log in" }).click();
  await expect(theirs.getByRole("heading", { name: "Meera Joshi invited you" })).toBeVisible();
  await expectToFit(theirs);
  await theirs.getByRole("link", { name: "Set up business details" }).click();
  await theirs.getByRole("button", { name: "Save and continue" }).click();
  await expect(theirs.getByText("Choose at least one.")).toBeVisible();
  await expectToFit(theirs);
  await setUpBusiness(theirs);
  await theirs.getByRole("button", { name: "Accept invitation" }).click();

  // They see the one asset, its past work, and nothing about money.
  await expect(theirs.getByRole("heading", { name: "Bedroom AC" })).toBeVisible();
  await expect(theirs.getByText("SB-15T")).toBeVisible();
  await expect(theirs.getByText("Fan motor changed")).toBeVisible();
  await expect(theirs.getByText(/4,321|38,490|Secret fridge/)).toHaveCount(0);
  await expectToFit(theirs);

  await theirs.getByRole("link", { name: "Add service record" }).click();
  await theirs.getByLabel("Work done").fill("Gas refilled");
  await theirs.getByRole("button", { name: "Add a part" }).click();
  await theirs.getByLabel("Part", { exact: true }).fill("Valve");
  await theirs.getByLabel("Price each (₹)").fill("300");
  await theirs.getByLabel("Labour (₹)").fill("9000");
  await theirs.getByLabel("Next service recommended on").fill(addDays(today, 180));
  await expect(theirs.locator("output")).toHaveText("₹9,300");
  await expectToFit(theirs);
  await theirs.getByRole("button", { name: "Send for approval" }).click();
  await expect(theirs.getByText("Waiting for the customer")).toBeVisible();

  // The customer hears about it. It counts for nothing until they agree.
  await page.goto("/notifications");
  await expect(page.getByText("Sharma Cooling accepted your invitation")).toBeVisible();
  await page.goto("/service-history");
  await expect(page.getByText("₹4,321 in total")).toBeVisible();
  await expect(page.getByText("Waiting for your approval")).toBeVisible();
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "1 service record is waiting for your approval" }).click();
  await expect(page.getByText("Sharma Cooling sent this for Bedroom AC.")).toBeVisible();
  await expect(page.getByText("Valve, ₹300")).toBeVisible();
  await expectToFit(page);
  await page.getByRole("button", { name: "Decline" }).click();
  await page.getByLabel("What is wrong with it?").fill("Labour was 900");
  await page.getByRole("button", { name: "Decline record" }).click();
  await expect(page.getByText("Record declined")).toBeVisible();

  await theirs.goto("/provider/records");
  await expect(theirs.getByText("Labour was 900")).toBeVisible();
  await expectToFit(theirs);
  await theirs.getByRole("link", { name: "Correct and send again" }).click();
  await expect(theirs.getByLabel("Part", { exact: true })).toHaveValue("Valve");
  await theirs.getByLabel("Labour (₹)").fill("950");
  await theirs.getByRole("button", { name: "Send for approval" }).click();
  await expect(theirs.getByText("Sent for approval")).toBeVisible();

  // The amount changes once more while the customer has the page open.
  await page.goto("/technicians");
  await page.getByRole("link", { name: "Review" }).click();
  await expect(page.getByText("₹1,250")).toBeVisible();
  await theirs.locator("summary", { hasText: "Gas refilled" }).click();
  await theirs.getByRole("link", { name: "Edit" }).click();
  await theirs.getByLabel("Labour (₹)").fill("900");
  await theirs.getByRole("button", { name: "Send for approval" }).click();
  await expect(theirs.getByText("₹1,200")).toBeVisible();
  await page.getByRole("button", { name: "Approve and add to history" }).click();
  await expect(page.getByText("This record changed while you were looking at it.")).toBeVisible();
  await expect(page.getByText("₹1,200")).toBeVisible();
  await page.getByRole("button", { name: "Approve and add to history" }).click();
  await expect(page).toHaveURL(new RegExp(`/assets/${asset}\\?tab=service$`));
  await expect(page.getByText("Confirmed by technician")).toBeVisible();
  await expect(page.getByText("₹5,521 spent on service so far")).toBeVisible();
  await page.locator("summary", { hasText: "Gas refilled" }).click();
  await expect(page.locator("details[open]").getByRole("link", { name: "Edit" })).toHaveCount(0);
  const reminder = await admin.from("maintenance_reminders").select("due_date").eq("asset_id", asset).single();
  expect(reminder.data).toEqual({ due_date: addDays(today, 180) });

  await page.goto("/technicians");
  await expect(page.getByText(`Until ${formatDate(addDays(today, 7))}`)).toBeVisible();
  await expect(page.getByRole("link", { name: "+91 98765 43210" })).toBeVisible();
  await expectToFit(page);
  await page.getByRole("button", { name: "End access" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "End access" }).click();
  await expect(page.getByText("Access ended")).toBeVisible();

  await theirs.goto("/provider");
  await expect(theirs.getByRole("heading", { name: "No items yet" })).toBeVisible();
  await theirs.goto("/provider/records");
  await expect(theirs.getByText("Air conditioners · Access has ended")).toBeVisible();
  await expect(theirs.getByText(/Meera|Bedroom AC/)).toHaveCount(0);

  // Their usual way in leads to their own area, and a home is there if they want one.
  await theirs.goto("/dashboard");
  await expect(theirs).toHaveURL(/\/provider$/);
  await theirs.getByRole("link", { name: "My own home" }).click();
  await expect(theirs.getByRole("heading", { name: "First, a little about you" })).toBeVisible();
  await theirs.context().close();
});

test("a used, cancelled or own invitation link explains itself", async ({ page }) => {
  const customer = await createAccount();
  const asset = await addAsset(customer, "Hall AC");
  await login(page, customer.email);
  const link = await invite(page, asset);
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "This is your own invitation" })).toBeVisible();
  await page.getByRole("link", { name: "See your invitations" }).click();
  await page.getByRole("button", { name: "Cancel invitation" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Cancel invitation" }).click();
  await expect(page.getByText("Invitation cancelled")).toBeVisible();
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "This link doesn't work" })).toBeVisible();
  await page.goto("/invite/nonsense");
  await expect(page.getByRole("heading", { name: "This link doesn't work" })).toBeVisible();
});

test("the technician area asks for a login, then for business details", async ({ page }) => {
  await page.goto("/provider/records");
  await expect(page).toHaveURL(/\/login\?next=%2Fprovider%2Frecords$/);
  const person = await createAccount();
  await login(page, person.email);
  await page.goto("/profile");
  await page.getByRole("link", { name: "Set up technician profile" }).click();
  await expect(page.getByRole("heading", { name: "Set up your business" })).toBeVisible();
  await setUpBusiness(page);
  await expect(page.getByRole("heading", { name: "No items yet" })).toBeVisible();
  await page.getByRole("link", { name: "My own home" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});
