# Database and access rules

The browser talks to Supabase directly, so the database itself decides who may read or change each row. The app's own checks are only for convenience.

The migrations in `supabase/migrations` are the source of truth. `tests/db/access-rules.test.ts` checks the rules through the same API the browser uses.

## How the data fits together

- Signing up creates a `profiles` row, a `households` row and an owner entry in `household_members`.
- Almost everything belongs to a household: `assets`, and through them `documents`, `warranties`, `maintenance_reminders`, `service_records` and `service_parts`.
- `technicians`, `technician_services` and `access_permissions` are for phase 5. `resale_passports`, `subscriptions` and `payments` are for phase 6.
- `asset_categories` is a fixed list that anyone can read.
- `notifications` holds the alerts that the daily job creates. `private.job_settings` and `private.job_runs` belong to that job, and the API can't reach them.
- `audit_logs` records changes. Triggers write it, and nobody can edit it through the API.

## Who can do what

| Data | Signed-in household member | Visitor |
| --- | --- | --- |
| Own profile | Read, edit | Nothing |
| Household | Read; the owner can rename it and remove members | Nothing |
| Assets, documents, warranties, reminders | Read, add, edit, delete | Nothing |
| Service records and parts | Read, add, delete; edit only the ones the household wrote | Nothing |
| Technician profile | A technician manages their own | Nothing |
| Access permissions, resale passports | Read | Nothing |
| Notifications | Read, mark as read, delete own | Nothing |
| Subscriptions, payments, activity log | Read | Nothing |
| Contact messages | Send only | Send only |

Nobody sees another household's rows.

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
