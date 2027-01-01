# Phase 2 plan (draft for approval)

Look and features: as approved in Phase 1. Database: [`supabase/migrations`](../../supabase/migrations), checked by `supabase/schema.test.sh`.

## How the pieces fit
- Next.js, TypeScript and Tailwind on Vercel. The app name stays in one config value.
- MapLibre in globe mode with OpenFreeMap tiles, restyled to the Phase 1 colors. Photo pins and grouping carry over.
- Supabase for sign-in, database and private photo storage.
- Photos are still resized and stripped of metadata on the phone, before upload.
- The Phase 1 outbox carries over, so a failed save never loses work.

## Privacy decisions
- Every table is closed to signed-out visitors; signed-in people reach only their own rows and files.
- Share pages are built by our server, which gets only what that link may show. Approximate pins snap to a grid of about 10 km. The town name still shows.
- Live location and the 100 m check run on the phone. Live location is not sent to our server unless the person pins a memento there.
- Map tiles come from OpenFreeMap, so it can see which map area is being viewed. The privacy policy will say so.
- The age question asks for a birth date, checks it, and keeps only "confirmed 13+" and when.
- Server keys live only in Vercel's settings, never in the code.

## Stages (each one tested and committed)
1. App shell, design, installable PWA, and the map with street detail.
2. (Added on request in stage 1: a home button. Home is kept on the device only, not in the database.) Accounts (built and tested against a local Supabase with `npm run test:accounts`; switched on by setting `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`): email sign-in by code or link, 13+ question, terms, moving device mementos in, photo limit, account deletion. Two-account privacy tests run from here on.
3. (Started early on request: everything in this stage works except the storage limit, stored on the device until accounts exist.) Mementos: add, GPS and date, city search, move pin, edit, delete, tags, bulk import, "needs a location", storage limit.
4. (Built, on the device.) Then-and-now slider, passport, demo trip.
5. (Built.) Live location, in-app camera with the old photo as an overlay, "You've been here before" within 100 m.
6. Share links: preview image, approximate or exact place, turn off, "Make your own map".
7. Data export (built: a zip of photos and details, which can also be restored), account deletion, leftover-file cleanup, draft privacy policy and terms.
8. Full phone test, security review, launch checklist with costs.

## Known limits
- Supabase's built-in email (checked January 2027) only writes to members of the Supabase team, 2 emails an hour, and new free projects can't add the code to it, so it sends a link only. Typed codes, and sign-up for anyone else, need a custom email sender, which the free plan allows. Use `supabase/templates/sign-in.html` for both "Confirm sign up" and "Magic link or OTP".
- "You've been here before" works only while the app is open, as specified.
- iPhone users install through Share > Add to Home Screen; a web app can't show its own install button there.
- Sign-in uses a typed code, because on iPhone an emailed link opens Safari instead of the installed app.
