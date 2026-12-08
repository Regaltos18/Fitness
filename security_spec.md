# Cadence Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Private PII Isolation**: `/users/{userId}` documents contain private email addresses and preferences. Only the authenticated owner (`request.auth.uid == userId`) can `get`, `create`, `update`, or `delete` their profile. Listing `/users` is universally denied.
2. **Strict Ownership & Query Enforcement**: Every `/goals/{goalId}` and `/activities/{activityId}` document must have `userId == request.auth.uid`. Both `get` and `list` enforce `resource.data.userId == request.auth.uid` server-side—never trusting client queries.
3. **Verified Identity for Mutations**: Every create, update, and delete operation requires `request.auth != null && request.auth.token.email_verified == true`.
4. **Relational Integrity on Goal References**: When creating an activity with a `goalId`, the referenced `/goals/{goalId}` document must exist post-batch (`existsAfter`) and belong to `request.auth.uid` (`getAfter(...).data.userId == request.auth.uid`).
5. **Terminal State Locking**: Once a `/goals/{goalId}` document reaches `status == 'completed'` or `status == 'archived'`, all subsequent updates are denied.
6. **Temporal Integrity & Immutability**: `createdAt` must equal `request.time` on creation and never change on update. `updatedAt` must equal `request.time` on creation and update. `userId` and `uid` are strictly immutable.
7. **Volumetric & Key Guarding**: All IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), all strings enforce explicit `.size()` bounds synchronized with `firebase-blueprint.json`, and all writes enforce exact `hasAll` / `hasOnly` and `affectedKeys().hasOnly(...)` allowlists.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Adversarial Payload / Context | Expected Result |
|---|---------------|-------------|-------------------------------|-----------------|
| 1 | **Identity Spoofing** | `POST /goals/goal_01` | `{ userId: "victim_uid", title: "Run", ... }` by `attacker_uid` | `PERMISSION_DENIED` |
| 2 | **Unverified Email Write** | `POST /goals/goal_02` | Valid goal payload with `email_verified: false` | `PERMISSION_DENIED` |
| 3 | **Shadow / Ghost Field Injection** | `POST /users/u1` | Valid profile + `{ isAdmin: true, role: "superadmin" }` | `PERMISSION_DENIED` |
| 4 | **PII Cross-User Read** | `GET /users/victim_uid` | Authenticated as `attacker_uid` | `PERMISSION_DENIED` |
| 5 | **User Enumeration List** | `LIST /users` | Authenticated user attempting to scrape profiles | `PERMISSION_DENIED` |
| 6 | **ID Poisoning (1.5KB ID)** | `POST /goals/<1500 chars>` | Document ID exceeding 128 chars or containing spaces/`/` | `PERMISSION_DENIED` |
| 7 | **Orphaned Cross-Tenant Goal Link** | `POST /activities/act_01` | `{ userId: "attacker", goalId: "victim_goal_id", ... }` | `PERMISSION_DENIED` |
| 8 | **Terminal State Bypass** | `PATCH /goals/goal_done` | Updating `currentValue` or `status: "active"` when existing `status == "completed"` | `PERMISSION_DENIED` |
| 9 | **Client Timestamp Forgery** | `POST /activities/act_02` | `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` | `PERMISSION_DENIED` |
| 10 | **Immutable Field Tampering** | `PATCH /goals/goal_01` | Changing `userId` or `createdAt` on an existing active goal | `PERMISSION_DENIED` |
| 11 | **Value Poisoning / Exhaustion** | `PATCH /goals/goal_01` | Updating `title` to a 5,000-character string or `targetValue` to `-50` | `PERMISSION_DENIED` |
| 12 | **Unscoped List Scraping** | `LIST /activities` | Query returning a document where `resource.data.userId != request.auth.uid` | `PERMISSION_DENIED` |
