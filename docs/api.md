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

Redirects to a private file through a link that works for one minute. If the file isn't in the signed-in person's household, it goes to `/assets`.

## Asset actions

Server actions in `src/app/(app)/assets/actions.ts`. Each one checks who is signed in, checks the input again and then writes under the access rules.

| Action | What it does |
| --- | --- |
| `createAsset(input, files)` | Adds the asset with its warranty dates and bill. If any part fails, none of it is kept. |
| `updateAsset(id, input, files)` | Saves the form. Deletes the old photo if it was replaced or removed. |
| `deleteAsset(id)` | Deletes the asset, everything saved under it, and its files. |
| `deleteDocument(id)` | Deletes one file and its record. |

`input` is the form's text, checked by `src/lib/assets/validation.ts` in the browser and again on the server. Files go straight from the browser to private storage first, so large bills don't pass through the web server. `files` then carries only their paths, and the server asks storage for the real type and size.

## Profile action

`saveProfile(input)` in `src/lib/profile/actions.ts` saves personal and household details. Its first success also finishes onboarding.
