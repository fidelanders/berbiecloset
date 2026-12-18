# BERBIECLOSET Firestore Security Specification

## 1. Data Invariants
1. **Default-Deny Baseline**: Every unspecified path in Firestore is denied for all reads and writes.
2. **Verified Admin-Only Catalog Mutations**: Only a verified Firebase user matching the bootstrapped owner email (`alt312678@gmail.com` with `email_verified == true`) or an authorized `/admins/{uid}` record may create, update, or delete `/products/{productId}` documents.
3. **Public Active Storefront Reads**: Unauthenticated and authenticated shoppers may only `get` or `list` `/products/{productId}` records where `resource.data.active == true`. Hidden or archived products (`active == false`) are readable only by verified admins.
4. **Strict Schema & No Base64 Blobs**: Every `/products/{productId}` write enforces strict `hasAll` + `hasOnly` keys, category enum allowlist (`DRESSES`, `OUTFITS`, `CO-ORDS`, `DENIM`, `TOPS`, `JACKETS`), bounded string sizes, HTTPS/asset path URL prefix on `image` (`https://` or `/`), numeric bounds on `price`, immutable `id`/`ownerUid`/`createdAt`, and server-enforced `request.time` timestamps.
5. **Admin PII Isolation**: `/admins/{adminUid}` contains admin email addresses and is strictly restricted to verified admins (or the admin reading their own doc), with zero public or cross-user read/list access.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Create**: Anonymous caller attempts `create` on `/products/99`. -> `PERMISSION_DENIED`
2. **Unverified Admin Email Spoof**: Caller has `email == 'alt312678@gmail.com'` with `email_verified == false` and attempts `create` on `/products/99`. -> `PERMISSION_DENIED`
3. **Non-Admin Authenticated Write**: Signed-in verified customer (`other@example.com`) attempts `update` on `/products/1`. -> `PERMISSION_DENIED`
4. **Shadow Field Injection**: Admin attempts `create` on `/products/99` with an extra ghost key `isFeatured: true`. -> `PERMISSION_DENIED`
5. **ID Poisoning**: Admin attempts `create` on `/products/bad$id..1500chars` failing `isValidId()`. -> `PERMISSION_DENIED`
6. **Base64 / Payload Bloat in `image`**: Admin attempts `create` on `/products/99` with `image: "data:image/jpeg;base64,..."` (fails `^(https://|/).+` and/or `maxLength: 1000`). -> `PERMISSION_DENIED`
7. **Invalid Category Enum**: Admin attempts `update` setting `category: "SHOES"`. -> `PERMISSION_DENIED`
8. **Negative or Out-of-Bounds Price**: Admin attempts `update` setting `price: -500`. -> `PERMISSION_DENIED`
9. **Spoofed `ownerUid` or Immutable Field Tamper**: Admin attempts `create` with `ownerUid: "someone-else"` or `update` changing `id` or `createdAt`. -> `PERMISSION_DENIED`
10. **Forged Client Timestamp**: Admin attempts `create` with `createdAt` not equal to `request.time`. -> `PERMISSION_DENIED`
11. **Inactive Product Scraping**: Unauthenticated shopper runs `list` on `/products` without `where('active', '==', true)` (attempting to read `active == false` tombstones). -> `PERMISSION_DENIED`
12. **Admin Self-Escalation / PII Snooping**: Non-admin signed-in user attempts `get`, `list`, or `create` on `/admins/{uid}`. -> `PERMISSION_DENIED`
