# Fixfolio

**Your Home. Your Assets. Their Entire History.**

A digital home for Indian households to keep the bills, warranties and repair history of everything they own.

Built with Next.js 16, React 19, TypeScript, Tailwind CSS 4 and Supabase (database, login and file storage).

## What works today

Fixfolio is built in seven phases. All seven are built, except for payments.

- Public pages, sign-up with email confirmation, login, logout and password reset
- The full database, with access rules that keep each household's data separate
- A three-step setup for new accounts, and a profile page to correct those details later
- Bill scanner: reads a photo or PDF on the device, fills in the form, marks what it isn't sure about and saves nothing until you confirm
- Assets: add, edit, delete, search, filter and sort, with a photo, a bill and warranty dates
- A page for each asset with six tabs: overview, service history, documents, warranty, maintenance and resale
- A dashboard with totals, warranties about to end, recent activity and spending charts, all worked out from saved records
- Service history: each visit with its parts, charges, technician and receipt, filters, and a CSV download for Excel or Google Sheets
- Spending: what your things cost to buy and to look after, by asset, year and kind of work, with the costs you expect from open reminders
- Search from any page (press `/` on a keyboard), and filters for warranty, category, purchase year, service and recently added
- Documents: bills, warranty cards and manuals for one asset or the whole home
- Warranties: more than one for each asset, with cover, the warranty card and alerts before the end date
- A service interval for each asset: the next service date is worked out, and starts again when a service is recorded
- Alerts on a phone or computer, even when Fixfolio is closed, once [they are set up](#alerts-on-phones)
- Maintenance reminders that can repeat, and notifications in the app every morning. Emails start once [Brevo is set up](#reminder-emails)
- Technicians: invite one to a single asset with a private link, for as long as you choose, and approve or decline each record they send. They have their own area at `/provider`
- Resale passports: a read-only copy of one asset's history for a buyer, with a link that expires and can be stopped. You see exactly what is shared before you agree
- Settings: password, theme, reminder emails, a download of everything saved about you, and account deletion
- A plan page with what you're using and the planned prices
- Dark mode: light, dark or the same as the device. The switch is in the side menu, in the "More" menu on a phone, and at the foot of the public pages

**Payments are left out for now.** Nobody can pay, so nothing is locked and the planned limits aren't enforced. The database already has tables for subscriptions and payments that only the server can write. `src/config/plans.ts` holds the planned prices, and `src/config/features.ts` the switches for the public pages.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.13 or newer. Then, in the project folder:

```bash
npm install
```

### Option A: your hosted Supabase project

1. Copy `.env.example` to `.env.local`.
2. In the Supabase dashboard, copy the project URL and the **publishable** key into it. Never use a secret or `service_role` key here.
3. Apply the [Supabase settings](#supabase-settings) below.
4. Run `npm run dev` and open <http://localhost:3000>.

### Option B: a local database

This also needs [Docker](https://docs.docker.com/get-docker/). It is the option the tests use, and it catches every email so nothing is really sent.

```bash
npm run db:start    # prints the API URL and publishable key for .env.local
npm run db:reset    # rebuilds the database and adds a demo account
npm run dev
```

- Demo account: `demo@fixfolio.test` / `fixfolio-demo-1` (local only), with five made-up assets, their service records and notifications
- Demo technician: `technician@fixfolio.test`, same password, with access to one of those assets and a record waiting for approval
- Emails the app sends: <http://127.0.0.1:54324>
- Database browser: <http://127.0.0.1:54323>

## Supabase settings

`supabase/config.jsonc` sets these for the local database. A hosted project needs them set once in its dashboard, under **Authentication**.

| Setting | Value |
| --- | --- |
| Site URL | `http://localhost:3000`, then your live address once deployed |
| Redirect URLs | `http://localhost:3000/**`, plus `https://your-live-address/**` |
| Confirm email | On |
| Minimum password length | 8 |
| Password requirements | Letters and digits |
| Require current password when updating | On, so that an unlocked phone is not enough to take over an account |

**Email.** Supabase's built-in email service only delivers to members of your own Supabase team, and only a few messages an hour. That is enough to try the app yourself. Real users need an SMTP provider connected under Authentication. The free Brevo account below can do that too: enter its SMTP details there.

**Email templates (recommended).** If the dashboard lets you edit them, paste `supabase/templates/confirmation.html` into "Confirm signup" and `supabase/templates/recovery.html` into "Reset password". Their links work on any device. Supabase's default links also work, but only sign you in when opened in the browser that asked for them.

## Technicians

Invitations need no email service. The customer creates a link and sends it themselves, on WhatsApp or any other way. It works once, within 7 days, and only its hash is stored.

To try both sides on one computer, open the link in a private browser window and log in there as a different user. A link made on `localhost` opens only on that computer.

What a technician can see, and what happens when access ends, is in [docs/database.md](docs/database.md#technicians-and-consent). Fixfolio doesn't check who technicians are, and the app says so.

## Bill scanner

It needs no account, no key and no money. `npm run dev` and `npm run build` copy the reader (Tesseract and PDF.js) into `public/scanner`, and it runs in the browser, so a bill is not sent anywhere to be read. The first photo downloads about 5 MB. The rules that pick details out of the text are in `src/lib/scan`.

**AI reading (optional, costs money).** With `OPENAI_API_KEY` set on the server, the review page offers to send the bill's text to OpenAI when something is missing. It happens only when the person presses that button, at most 20 times a day each. A value that isn't printed on the bill is thrown away, and the rest is marked to check. Without a key the page says that AI reading isn't set up. It has not been tried with a real key.

## Reminder emails

Notifications in the app need no setup beyond the database changes. Emails are optional, and until they are set up the Notifications page says that they can't be sent yet.

1. Create a free account at [brevo.com](https://www.brevo.com). Its free plan sends 300 emails a day, and Fixfolio uses at most 200 of them for reminders.
2. In Brevo, add and confirm a sender address, then create an API key.
3. Deploy the function that sends the emails, if it isn't deployed yet: `npx supabase functions deploy send-reminder-emails`
4. In the Supabase dashboard, open **Edge Functions**, then **Secrets**, and add these three. They stay there and never go into `.env.local`.

| Secret | Value |
| --- | --- |
| `BREVO_API_KEY` | The API key from Brevo |
| `EMAIL_FROM` | The confirmed sender address |
| `SITE_URL` | Where Fixfolio runs, for the links in the email |

5. In the SQL editor, tell the daily job where the function is (once):

```sql
update private.job_settings
set email_function_url = 'https://your-project-ref.supabase.co/functions/v1/send-reminder-emails';
```

The job runs in Supabase at 8:00 in the morning, Indian time, whether or not the site is deployed. To run it right away, use `select private.run_daily_reminders();` in the SQL editor, and see how it went with `select * from private.job_runs order by id desc;`. Running it twice never sends the same alert twice.

## Alerts on phones

Free, and without another account: they go through the push service of each person's own browser. Set it up once.

1. Deploy the function: `npx supabase functions deploy send-phone-alerts`
2. In the SQL editor, tell the daily job where it is, then run the job once, so that the function makes the site's keys:

```sql
update private.job_settings
set push_function_url = 'https://your-project-ref.supabase.co/functions/v1/send-phone-alerts';
select private.run_daily_reminders();
```

Each person then turns on "Alerts on this device" under Notifications or Settings. `select push_status, pushes_sent from private.job_runs order by id desc;` shows how each morning went. Never delete the keys in `private.job_settings`: every device would have to turn alerts on again.

Supabase pauses free projects that nobody uses for a week, and the job stops with them.

## Database changes

Every change is a file in `supabase/migrations`. **Apply new ones before you run or deploy the version that brings them.** If a page says that it needs a database update, this step was missed. To apply new ones to a hosted project:

```bash
npx supabase login
npx supabase link --project-ref your-project-ref
npx supabase db push --remote
```

Then run `npm run db:types`, which reads the local database, to refresh `src/lib/supabase/database.types.ts`. `supabase/seed.sql` is demo data for local use; `db push` does not send it unless you ask it to.

## Checks

```bash
npm run lint
npm run typecheck
npm test                          # unit tests
npm run test:db                   # access rules, needs the local database
npx playwright install chromium   # once
npm run test:e2e                  # whole flows in a browser, needs the local database
```

The browser tests need `.env.local` to point at the local database. GitHub runs all of these on each pull request.

## Deploy on Vercel

1. Apply any new [database changes](#database-changes) first.
2. Import the GitHub repository at <https://vercel.com/new>. The defaults are correct.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, with the same values as in `.env.local`. The site's own address is filled in by Vercel. Set `NEXT_PUBLIC_SITE_URL` only for a domain that Vercel doesn't know about.
4. Deploy, then add the live address to the [Supabase settings](#supabase-settings) as the Site URL and a redirect URL. Until then, links in emails lead to `localhost`.
5. Connect an SMTP provider there too. Until then, only members of your Supabase team receive the email that confirms a new account, so nobody else can sign up.

These variables are built into the site, so redeploy after changing one. `vercel.json` runs the server code in Dublin, next to the database in Ireland. If the database moves, move that too: every page asks the database several questions, and each would cross an ocean.

Vercel's free plan is for personal, non-commercial use only: move to a paid plan or another host before charging customers.

## Android app

`android/` builds an APK that opens the live site as an app, installable without Google Play. See [its README](android/README.md) for the signing key and how to make a new version. Keep `public/.well-known/assetlinks.json` in place: without it, the app shows an address bar.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/app` | Pages and server routes |
| `src/components` | Shared interface pieces |
| `src/i18n` | All interface text, ready for a Hindi version |
| `src/config` | Prices, plan limits, categories and feature switches |
| `src/content/legal.ts` | Privacy policy and terms |
| `src/lib` | Login, asset, service, reminder and dashboard rules, Supabase clients, Indian number and date formats |
| `supabase` | Migrations, the functions that send reminder emails and phone alerts, email templates, local settings and demo data |
| `docs` | [Database and access rules](docs/database.md), [server routes](docs/api.md), [what is and isn't done](docs/status.md) |

**Colours.** `src/app/globals.css` holds every colour twice, for light and for dark, so use its names (`bg-card`, `text-muted-foreground`) and not a fixed colour. The slate scale is turned around in dark mode, so `text-slate-600` works in both. Large navy areas use `bg-band`, because `bg-primary` is pale in dark mode.

## Known limits

- The privacy policy and terms are drafts. Have a lawyer review them before launch.
- Contact form messages are saved in the `contact_messages` table. Read them in the Supabase table editor; nothing is emailed yet.
- Reminder emails have only been tested against a stand-in for Brevo, never with a real account.
- The bill scanner has been tested on made-up bills, photographed in many ways by a script, and on one real photo. It finds the paper, straightens it and turns it the right way up, but a blurred or strongly curled bill still loses details. It reads English print, not handwriting or Hindi, and only the first 3 pages. A PDF from the shop reads best.
- News about technicians and their records appears in the app only. It is not emailed.
- A technician can't attach a photo or a bill to a record. The customer can add it under Documents.
- With the email templates above, someone who signs up from an invitation has to open the link again after confirming their email.
- There is no way to pay yet, so every feature, including the technician area, is free.
- Alerts on phones have been tested against a stand-in for the browsers' push services. On an iPhone they don't work, because Safari allows them only for sites added to the home screen in a way that Fixfolio doesn't offer yet.
- Alerts go out once a day. If a run is missed, the next one catches up on the past week.
- Warranty and reminder dates follow Indian time.
- The interface is in English only.
- The light or dark choice is kept in the browser, not on the account, so each device has its own. Emails are always light.
- Date boxes follow the language set in the browser, so some show MM/DD/YYYY while typing. Saved dates always appear as DD/MM/YYYY.
- The free plan's limits (10 assets, 100 MB) are shown on the pricing and plan pages but not enforced.
- A resale passport has no photo, and a buyer can't open the bill. It shows what the owner entered: Fixfolio doesn't check the item or who owns it.
- A passport link can't be shown again after it is created. Make a new one if it gets lost.
- "Expected costs" counts a repeating reminder once, for its next date.
- If someone uploads a file and closes the page before saving, the file stays in private storage, unused, until they delete their account.
- Nothing limits how much one account can upload. Supabase's free plan holds 1 GB for everyone together, so watch its storage page once other people join.
- The data download lists files but doesn't contain them.
- After a password change, another device can keep working for up to an hour, until its login needs renewing.
