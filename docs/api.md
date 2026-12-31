# Server routes

Fixfolio has few routes of its own. Pages read data on the server as the signed-in person, under the [database's access rules](database.md).

## `GET /auth/confirm`

Where links in emails land. It signs the person in and redirects.

| Parameters | Sent by | Works on |
| --- | --- | --- |
| `token_hash`, `type` (`email`, `signup` or `recovery`), optional `next` | Our templates in `supabase/templates` | Any device |
| `code`, optional `next` | Supabase's default templates | The browser that asked for the email |

- Success: goes to `next`, or to `/reset-password` for a `recovery` link. `next` only accepts paths inside Fixfolio.
- Failure: goes to `/login` or `/forgot-password` with a `notice` that explains what to do.

## `POST /auth/signout`

Signs out this device and redirects to `/login`. It only accepts POST, so a link or prefetch cannot sign anyone out.

## Contact form

A server action in `src/app/(marketing)/contact/actions.ts`. It checks the fields and calls the database function `submit_contact_message(p_name, p_email, p_message)`, which returns `rate_limited` after 3 messages an hour from one address or 60 an hour in total.

## Page protection

`src/proxy.ts` refreshes the session and sends signed-out visitors from private pages to `/login?next=...`. When you add a private page, add its path to `src/lib/auth/routes.ts` and to the `matcher` in `src/proxy.ts`.

## `GET /documents/[id]/open`

Redirects to a private file through a link that works for one minute. If the file isn't in the signed-in person's household, it goes to `/documents`.

## Asset actions

Server actions in `src/app/(app)/assets/actions.ts`. Each one checks who is signed in, checks the input again and then writes under the access rules.

| Action | What it does |
| --- | --- |
| `createAsset(input, files)` | Adds the asset with its warranty dates and bill. If any part fails, none of it is kept. |
| `updateAsset(id, input, files)` | Saves the form. Deletes the old photo if it was replaced or removed. |
| `deleteAsset(id)` | Deletes the asset, everything saved under it, and its files. |

`input` is the form's text, checked by `src/lib/assets/validation.ts` in the browser and again on the server. Files go straight from the browser to private storage first, so large bills don't pass through the web server. `files` then carries only their paths, and the server asks storage for the real type and size.

A scanned bill arrives in `files.bill` with its number and tax. `files.warrantyFromBill` records that the warranty dates came from the bill. `loadAssetInput(id)` returns a saved asset as form text, for adding a bill to it.

## Bill scanner

The browser reads the file itself (`src/lib/scan/read-file.ts`) and saves through the asset actions, only after the person confirms.

`readBillWithAi(text)` in `src/app/(app)/assets/scan/actions.ts` is the optional AI reading. It does nothing without `OPENAI_API_KEY`. It checks who is signed in, asks the database function `claim_ai_scan()` for one of the day's 20 readings, and then sends the text to OpenAI with storage turned off.

## `GET /assets/search`

The household's assets as JSON, for the search box, which filters them in the browser. Never cached.

## Actions for records

They follow the same pattern as the asset actions: check who is signed in, check the input again, then write under the access rules.

| File in `src/app/(app)` | Actions |
| --- | --- |
| `service-history/actions.ts` | `saveServiceRecord(id, input, parts, extras)`, `deleteServiceRecord(id)` |
| `documents/actions.ts` | `addDocument(input, path)`, `updateDocument(id, input)`, `deleteDocument(id)` |
| `assets/warranty-actions.ts` | `saveWarranty(assetId, id, input, alerts)`, `deleteWarranty(id)` |
| `reminders/actions.ts` | `saveReminder(id, input, alerts)`, `completeReminder(id)`, `restoreReminder(id, before)`, `deleteReminder(id)` |
| `technicians/actions.ts` | `inviteTechnician(input)`, `endAccess(id)`, `reviewRecord(id, version, decision)` |
| `notifications/actions.ts` | `markRead(id?)`, `setEmailReminders(on)`, `savePushDevice(device)`, `removePushDevice(endpoint)` |

`id` is `null` when adding. `saveServiceRecord` calls the database function `save_service_record`, which saves the record, its parts, its receipt and the reminder it settles together or not at all. A repeating reminder counts its next date from the day the work was done.

An asset's service interval is a repeating reminder marked `is_service_interval`, at most one for each asset. The asset form adds, changes and removes it, and `src/lib/reminders/interval.ts` works out its next date.

## Technicians

`/invite/[token]` is where an invitation link lands. Signed-out visitors learn nothing about the customer. `acceptInvitation(token)` beside it opens the access.

The technician's area is `/provider`, and its actions are in `src/app/provider/actions.ts`: `saveBusiness(input, categories)`, `sendRecord(id, input, parts)` and `withdrawRecord(id)`. All of them go through the [database functions](database.md#technicians-and-consent), which make the real checks.

## Resale passports

`/passport/[token]` is the buyer's page. It needs no login, is kept out of search engines, and gives the same answer for every link that doesn't work.

The owner's actions are in `src/app/(app)/assets/[id]/passport/actions.ts`: `loadPreview(assetId, options)`, `createPassport(assetId, options, days, fingerprint, consent)` and `stopPassport(id)`. The [database functions](database.md#resale-passports) build the report and make the real checks.

## `GET /service-history/export`

Downloads the service records as a CSV file. It takes the same filters as the page (`asset`, `type`, `year`). Text that a spreadsheet would run as a formula is made harmless.

## Reminder emails: `send-reminder-emails`

A Supabase Edge Function in `supabase/functions`. The daily job in the database calls it with a secret that only the database knows, so calls from anyone else are refused. Its settings are in the [README](../README.md#reminder-emails).

1. It asks the database for the day's alerts. The database marks them as sent at the same moment, so two runs can't send the same one twice.
2. It sends each person one email through Brevo that covers all their alerts.
3. It reports back. Alerts that could not be sent are put back for the next run, for up to two days.

Only people with a confirmed address and "Email me too" switched on get emails, and only about alerts they haven't read in the app.

## Alerts on a device: `send-phone-alerts`

The second Edge Function that the daily job calls, with the same secret. It uses Web Push, so it costs nothing and needs no account.

1. On its first run it makes the site's key pair and gives it to the database. Browsers get the public half from `push_public_key()`.
2. It asks the database for each person's unread warranty and reminder alerts from the last two days, with their devices.
3. It sends each device one encrypted message for the day. `public/alerts.js`, the service worker, shows it.
4. It reports back. Devices that are gone are forgotten, and alerts that reached no device wait for the next run.

A device is tied to the login that turned it on, so logging out ends its alerts.

## Settings

- `GET /settings/export` downloads everything saved about the signed-in person and their household as JSON: whole tables, without files and without the hashes of links. If any part can't be read it fails, so a download is never quietly incomplete.
- `deleteAccount()` in `src/app/(app)/settings/delete-account/actions.ts` removes the household's files and then the account. The [database function](database.md#deleting-an-account) makes the real checks.
- `/settings/password` asks for the current password. `/reset-password` works only for people who came from an email link, and sends everyone else there.

## Profile action

`saveProfile(input)` in `src/lib/profile/actions.ts` saves personal and household details. Its first success also finishes onboarding.
