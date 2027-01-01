# AUVEN Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`meals`, `workouts`, `weights`, `water`) belongs exclusively to `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. `userId` and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
3. `meals`, `workouts`, `weights`, and `water` require the parent `/users/{userId}` profile document to exist before creation.
4. No shadow/extra keys are permitted on create (`hasAll` + `hasOnly`) or update (`affectedKeys().hasOnly(...)`).
5. All strings enforce strict `.size()` limits; arrays (`items`, `exercises`) are bounded (`1..25` elements) with first-element type validation (`map`); numeric biometric/nutrition fields enforce sane non-negative bounds.
6. Every `allow list` rule evaluates `resource.data.userId == request.auth.uid` alongside `isVerifiedOwner(userId)` — never delegating filtering to the client.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Cross-user profile read: User B attempts `get /users/userA`.
2. Unverified email spoof: Token has `email_verified: false` attempting write to `/users/userA`.
3. Shadow field injection on create: `POST /users/userA` with extra `isAdmin: true`.
4. Shadow field injection on update: `PATCH /users/userA/meals/m1` adding `role: "admin"`.
5. Owner UID hijack on create: User B writes `/users/userB/meals/m1` with `userId: "userA"`.
6. Owner UID mutation on update: User A changes `userId` on existing meal log.
7. Backdated timestamp spoofing: Client sends custom `createdAt` instead of `request.time`.
8. Document ID poisoning: Creating `/users/userA/meals/<1500-char-invalid-id>`.
9. Unbounded array DoS: Creating a meal log with `items` containing 50 entries (>25 max).
10. Value poisoning on update: Updating `totalCalories` to `"not-a-number"` or `-500`.
11. Blank/oversized string injection: Setting `title` to a 500-character string (>140 max).
12. Cross-user collection listing: User B attempts `list /users/userA/meals`.
