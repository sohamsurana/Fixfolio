# Server routes

Phase 1 has few routes of its own. The browser signs in and reads data through Supabase's API, under the [database's access rules](database.md).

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
