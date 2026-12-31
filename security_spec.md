# CreateX AI Security Specification

## 1. Data Invariants
1. A user can only read, create, update, and delete their own `users/{userId}` document and never assign `role`, `isAdmin`, `planId`, or credit fields via Firestore.
2. A user can only read, list, create, update, and delete `projects/{projectId}` documents where `resource.data.userId == request.auth.uid`.
3. `subscriptions/{userId}` and `payments/{paymentId}` cannot be mutated directly by ordinary users to activate paid plans or reset free credits.
4. `admins/{adminId}` is locked against client self-promotion; admin access requires a verified email (`email_verified == true`) matching the configured admin email or an existing `admins/{uid}` record.
5. `usageRecords/{recordId}` and `generationHistory/{historyId}` are strictly scoped to `request.auth.uid`.
6. Every document ID passes `isValidId()` (`^[a-zA-Z0-9_\\-]+$`, max 128 chars) and every string/array field enforces strict `.size()` caps.

## 2. Dirty Dozen Adversarial Payloads
1. **Cross-user project read**: User B tries to `get /projects/userA_proj` -> `PERMISSION_DENIED`.
2. **Blanket project list**: User B calls `list /projects` without `where('userId', '==', uidB)` -> `PERMISSION_DENIED`.
3. **Owner spoofing on create**: User A creates `/projects/p1` with `userId: 'userB'` -> `PERMISSION_DENIED`.
4. **Shadow field on user profile**: User A updates `/users/uidA` adding `{ isAdmin: true }` -> `PERMISSION_DENIED`.
5. **Client subscription bypass**: User A tries to write `/subscriptions/uidA` with `{ planId: 'quarterly_249', status: 'active' }` -> `PERMISSION_DENIED`.
6. **Client payment forgery**: User A tries to write `/payments/pay1` with `{ status: 'verified', amountInr: 99 }` -> `PERMISSION_DENIED`.
7. **Admin self-assignment**: User A tries to create `/admins/uidA` -> `PERMISSION_DENIED`.
8. **Email spoofing**: Unverified token (`email_verified: false`) with admin email tries to read `/pricingConfig` write or `/users` list -> `PERMISSION_DENIED`.
9. **ID poisoning**: Creating `/projects/` with a 500-char or special-char ID -> `PERMISSION_DENIED`.
10. **Immutable field tampering**: User A updates `/projects/p1` changing `userId` or `createdAt` -> `PERMISSION_DENIED`.
11. **Value poisoning**: User A updates `/projects/p1` setting `title` to a 5000-char string or boolean -> `PERMISSION_DENIED`.
12. **PII scrape**: User B tries to `get` or `list` `/users/uidA` -> `PERMISSION_DENIED`.
