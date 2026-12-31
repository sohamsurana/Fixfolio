# What is done, and what isn't

Checked against the product specification when phase 7 was built.

## Working

- **Public site:** landing, features, how it works, pricing, about, contact, privacy, terms.
- **Accounts:** sign-up with email confirmation, login, logout, password reset and change, onboarding, profile.
- **Assets:** add, edit, delete, photo, bill, six tabs, search and filters.
- **Service history:** parts, charges, receipts, totals, filters, CSV download.
- **Warranties, documents, maintenance reminders** and alerts in the app every morning.
- **Service intervals:** how often an asset needs a service. The next date is worked out, and recording a service restarts it.
- **Bill scanner** that reads photos and PDFs on the person's own device.
- **Dashboard and spending charts**, all from saved records.
- **Technicians:** invitations for one asset, time limits, approval of every record.
- **Resale passports:** a link that expires and can be stopped.
- **Settings:** reminder emails, data download, account deletion.

## Built, but waiting for an account or a key

| Feature | What it needs |
| --- | --- |
| Sign-up for people outside your Supabase team | An SMTP provider, such as Brevo's free plan, in Supabase's Authentication settings |
| Alerts on phones and computers | The `send-phone-alerts` function deployed, and its address in the database. See the README |
| Reminder emails | `BREVO_API_KEY`, `EMAIL_FROM` and `SITE_URL` as Edge Function secrets |
| AI reading of bills | `OPENAI_API_KEY` on the server. OpenAI charges for it |

None of these has been tried with a real account.

## Not built

- **Payments.** Left out for now. The tables exist, and prices and limits are shown but not enforced.
- **Login by phone OTP.** It needs a paid SMS provider.
- **WhatsApp notifications.** The spec marks them as a later addition.
- **Hindi.** All interface text is in `src/i18n`, ready to translate.
- **Sharing a household.** The database supports members, but there is no way to invite one yet.

## Before charging customers

- A lawyer's review of the privacy policy and terms.
- Hosting that allows commercial use. Vercel's free plan doesn't.
- A payment provider with verified webhooks, and the limits of each plan switched on.

The smaller limits are in the [README](../README.md#known-limits).
