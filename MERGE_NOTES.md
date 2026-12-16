# BERBIECLOSET: merge notes

Base: the upgraded repo (Firebase catalog, owner auth, Firestore/Storage rules, error boundary).
Ported from the current live repo: custom domain (CNAME), mobile WhatsApp button, the live
product notes, Lagos copy on About, and the styling guarantees on product pages.

## Fixes made during the merge
- Unknown product IDs no longer show a different look (and no longer add the wrong item to the bag).
- Removed an import-time Firestore probe that hit a path the rules always deny.
- Removed unused dependencies: express, dotenv, @google/genai, motion, eslint and its security plugin, @types/express, autoprefixer, esbuild.
  The eslint plugin (0.0.2) conflicted with eslint 10 during npm install, and nothing ran eslint.
- TypeScript pinned to ^5.9.3 (was ^7.0.2).
- Removed a duplicate image folder (byte-identical to public/assets/img/collection).
- CI now runs typecheck and tests before build, uses Node 22 (Vite 8 requires a newer Node than 20),
  and deploys only from main.

## Image hosting (Cloudinary, free tier)
Firebase Storage required the paid Blaze plan, so product photos now upload to Cloudinary.
1. Create a free account at cloudinary.com. Note the cloud name on the dashboard.
2. Settings → Upload → Upload presets → Add upload preset:
   - Signing mode: **Unsigned**
   - Folder: `berbiecloset`
   - Allowed formats: `jpg, png, webp`
   - Max file size: 5 MB (or your limit)
   - Save, and note the preset name.
3. Set `VITE_CLOUDINARY_CLOUD_NAME` and `VITE_CLOUDINARY_UPLOAD_PRESET` as GitHub repository variables,
   and in a local `.env.local` for development.
4. Anyone with the cloud name and preset can upload to your account, so set the limits in step 2 and
   watch the Cloudinary usage page. Rotate the preset if it is abused.
`storage.rules` was removed because nothing uses Firebase Storage anymore.

## Before going live
1. Run `npm install` once and commit `package-lock.json`. `bun.lock` is stale and ignored by npm.
2. `firestore.rules.test.ts` mirrors the rules in TypeScript and does NOT execute `firestore.rules`.
   Add emulator-based tests (@firebase/rules-unit-testing) before relying on it.
3. The owner email is hardcoded in firebase.ts, firestore.rules, storage.rules and the tests.
   Change all four together if the owner account changes.
4. Confirm `firebase-applet-config.json` points at the intended Firebase project and database.
