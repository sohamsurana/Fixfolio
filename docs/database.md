# Database and access rules

The browser talks to Supabase directly, so the database itself decides who may read or change each row. The app's own checks are only for convenience.

The migrations in `supabase/migrations` are the source of truth. `tests/db/access-rules.test.ts` checks the rules through the same API the browser uses.

## How the data fits together

- Signing up creates a `profiles` row, a `households` row and an owner entry in `household_members`.
- Almost everything belongs to a household: `assets`, and through them `documents`, `warranties`, `maintenance_reminders`, `service_records` and `service_parts`.
- `technicians` and `technician_services` hold a technician's own profile. `access_permissions` holds each customer's consent. `resale_passports` holds each link to a buyer's report, with the report itself. `subscriptions` and `payments` wait for a payment provider.
- `asset_categories` is a fixed list that anyone can read.
- `notifications` holds the alerts that the daily job creates. `private.job_settings` and `private.job_runs` belong to that job, and the API can't reach them.
- `push_devices` holds the browsers that asked for alerts. `save_push_device` accepts only the addresses of real push services, because the server sends to them.
- `audit_logs` records changes. Triggers write it, and nobody can edit it through the API.

## Who can do what

| Data | Signed-in household member | Visitor |
| --- | --- | --- |
| Own profile | Read, edit | Nothing |
| Household | Read; the owner can rename it and remove members | Nothing |
| Assets, documents, warranties, reminders | Read, add, edit, delete | Nothing |
| Service records and parts | Read, add, delete; edit only the ones the household wrote; approve or decline a technician's | Nothing |
| Technician profile | A technician manages their own | Nothing |
| Access permissions | Read; give and end through functions | Nothing |
| Resale passports | Read, except the report and the link's hash; create and stop through functions | One report, with its link |
| Notifications | Read, mark as read, delete own | Nothing |
| Devices with alerts on | See that they exist, never their address or keys; add and remove through functions | Nothing |
| Subscriptions, payments, activity log | Read | Nothing |
| Contact messages | Send only | Send only |
| Own account | Delete, right after typing the password | Nothing |

Nobody sees another household's rows.

## Technicians and consent

A technician never reads a customer's tables. No access rule lets them. They call functions that check, on every call, that their access is accepted, not ended and not out of time.

| Function | Who | What it does |
| --- | --- | --- |
| `invite_technician` | Customer | Creates an invitation for one asset and returns its secret, once. 20 a day for each household |
| `end_technician_access` | Customer | Ends access, or cancels an invitation |
| `household_technicians` | Customer | Lists who was invited, with contact details of those who accepted |
| `review_service_record` | Customer | Approves or declines a record, and settles a reminder with it |
| `save_technician_profile` | Technician | Saves the profile and its categories together |
| `preview_invitation`, `accept_invitation` | Technician | Shows an invitation, and accepts it |
| `technician_assets`, `technician_asset_history`, `technician_records` | Technician | What they may see |
| `send_service_record`, `withdraw_service_record` | Technician | Sends or corrects a record, or takes it back |

- **The link.** `private.invitation_links` holds only a hash, out of the API's reach. The first person to accept uses it up. `expires_at` is the last day to accept, and after that the last day of access.
- **What they see.** The customer's name, and the asset's name, category, brand, model and serial number. Past service is shared only if the customer ticked it, and without costs, notes or who did it.
- **When access ends.** They keep the records they wrote, but no longer see the customer's name or what the asset is called.
- **Approval.** A record starts as `pending` and counts in no total until it is approved. The customer approves the exact version they saw: if it changed since, nothing happens. After approval nobody can edit it, though the customer can delete it.
- **Who sent it** comes from the technician's profile, never from the form. Nobody can accept an invitation to their own household.

## Resale passports

| Function | Who | What it does |
| --- | --- | --- |
| `preview_resale_passport` | Owner | Returns the exact report a buyer would see, with a fingerprint |
| `create_resale_passport` | Owner | Stores that report and returns the link's secret, once. 20 a day for each household, 90 days at most |
| `stop_resale_passport` | Owner | Ends the link and wipes the report |
| `view_resale_passport` | Anyone with the link | Returns the report and its dates, or nothing |

- **A copy, not a window.** The report is stored when the owner agrees to it. Records added later are not in it. Whether a warranty is still running is worked out on the day someone reads it.
- **What was agreed is what is shared.** Creating needs the fingerprint from the preview. If anything changed since, nothing is created.
- **Left out, always:** the owner, the shop, who did each service, phone numbers, notes, file names and files, and records that are waiting or declined. Mobile numbers and email addresses typed into a name or description are replaced with dots. Other private text in them is up to the owner, who sees the preview first.
- **Only if the owner adds them:** serial number, price paid, service costs and the kinds of papers saved.
- **The link** is a random 256-bit secret, kept only as a hash. A wrong, stopped or expired link gets the same answer.

## Plans

No live row in `subscriptions` means the free plan. Only the server can write there. `src/lib/plans/data.ts` reads the plan, and nothing is limited by it yet, because there is no way to upgrade.

## Deleting an account

`delete_my_account()` deletes the signed-in person, their household and everything in it. It answers `login_needed` unless they typed their password in the last 10 minutes, which it reads from the signed login token. It answers `files_left` while any of their files are in storage, because files can only be deleted through the storage service. A technician's records stay with the customers they were sent to.

## The daily job

Supabase Cron runs `private.run_daily_reminders()` at 02:30 UTC, which is 8:00 in the morning in India.

- It adds a notification for each reminder or warranty that has reached one of its alert days (`notify_days_before`). A key for each person, entry, date and alert day stops duplicates.
- If runs were missed, it adds only the nearest alert from the past seven days. Alert days before the entry was created are skipped.
- It then calls the [email function](api.md#reminder-emails-send-reminder-emails), if `private.job_settings.email_function_url` is set.

## Rules to keep when adding to it

1. Every new table starts closed. Turn on row level security, revoke all access, then grant only what is needed.
2. Grant updates by column, so people cannot change fields such as `household_id`.
3. Put helper functions that skip access rules in the `private` schema, which the API does not expose.
4. Anything about money or plan limits is written by the server, never by the browser.
5. Add a test in `tests/db` for both the allowed and the refused case.

## Files

A document can carry its bill's number and tax (`invoice_number`, `tax_amount`). `private.ai_scans` counts AI readings per person and day, and holds nothing from the bills. Only `claim_ai_scan()` can touch it.

The `documents` bucket takes PDF, JPEG and PNG files up to 10 MB. The `asset-images` bucket takes JPEG, PNG and WebP files up to 5 MB. Both are private, and each file's path starts with its household's id.
