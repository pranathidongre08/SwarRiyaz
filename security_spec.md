# SwarRiyaz Firestore Security Specification

## 1. Data Invariants
1. **Strict Owner Isolation (PII Protection):** A `UserProfile` at `/users/{userId}` contains `email` and `contact`. Only the authenticated, email-verified user whose `request.auth.uid == userId` may `get`, `create`, or `update` that document. Listing `/users` is forbidden.
2. **Relational Subcollection Sync:** Every document in `/users/{userId}/practiceHistory/{entryId}` and `/users/{userId}/gameAttempts/{attemptId}` must belong to an existing `/users/{userId}` parent document and store `ownerId == request.auth.uid == userId`.
3. **Immutable Ownership & Timestamps:** `uid`, `ownerId`, and `createdAt` can never be mutated after creation. `createdAt` and `updatedAt` must always equal `request.time`.
4. **No Shadow or Poisoned Fields:** Every `create` checks exact required and allowed keys (`hasAll` + `hasOnly`). Every `update` is action-partitioned with `affectedKeys().hasOnly(...)` and runs `isValidUserProfile(incoming(), userId)` to block type/boundary poisoning.
5. **Bounded Sizes & Safe URLs:** Every string has strict `.size()` bounds. `avatarUrl` must be empty or begin with `https://` (no base64 blobs or `javascript:` URLs). All path IDs match `^[a-zA-Z0-9_\\-]+$` and are `<= 128` chars.
6. **Monotonic Practice & Game Integrity:** `practiceSeconds`, `gameScore`, `gameAttemptsCount`, and `gameHitsCount` are strictly bounded integers and never negative.
7. **Secure List Queries:** Both subcollection `allow list` rules explicitly enforce `resource.data.ownerId == request.auth.uid` on top of parent wildcard `userId == request.auth.uid`.

## 2. Dirty Dozen Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated read of profile:** `GET /users/alice` with `auth = null`.
2. **Cross-user PII read:** `GET /users/alice` with `auth.uid = 'bob', email_verified = true`.
3. **Collection scraping:** `LIST /users` with `auth.uid = 'bob', email_verified = true`.
4. **Unverified email write:** `CREATE /users/alice` with `auth.uid = 'alice', email_verified = false`.
5. **Identity spoofing on create:** `CREATE /users/alice` with `uid: 'bob'` when `auth.uid = 'alice'`.
6. **Shadow field injection:** `CREATE /users/alice` including extra field `isAdmin: true`.
7. **ID poisoning:** `CREATE /users/alice/practiceHistory/bad$id!!` with illegal characters.
8. **Type / boundary poisoning on update:** `UPDATE /users/alice` setting `defaultBpm: 9999` or `displayName: 12345`.
9. **Avatar XSS / blob injection:** `UPDATE /users/alice` setting `avatarUrl: "javascript:alert(1)"` or > 500 char data URI.
10. **Client-forged timestamp:** `CREATE /users/alice/practiceHistory/h1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
11. **Immutable ownerId tampering:** `UPDATE /users/alice` trying to change `uid` or `createdAt`.
12. **Orphaned subcollection write:** `CREATE /users/alice/gameAttempts/g1` when `/users/alice` does not exist.
