# StudyMate AI — Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every document in `/users/{userId}` and all subcollections (`/subjects`, `/materials`, `/notes`, `/quizzes`, `/quizAttempts`, `/flashcards`, `/studySessions`, `/chatMessages`) belongs exclusively to `userId` and may only be read or written by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Parent Existence (Master Gate)**: No subcollection record may be created or updated unless the parent `/users/{userId}` document exists.
3. **Immutable Ownership & Creation Time**: Once created, `uid` / `userId` and `createdAt` cannot be modified on any update.
4. **Server Timestamps**: All `createdAt` and `updatedAt` (or `completedAt`) timestamps must equal `request.time`.
5. **Bounded Payload & Path IDs**: Every document ID must match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and every string and array field enforces strict `.size()` bounds.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Cross-User Profile Read**: Authenticated User B attempts `get` on `/users/userA`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts `create` on `/users/userA`. Expected: `PERMISSION_DENIED`.
3. **UID Spoofing on Create**: User A attempts `create` on `/users/userA/subjects/sub1` with `userId: "userB"`. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection (Profile)**: User A sends `{ ..., isAdmin: true }` when creating `/users/userA`. Expected: `PERMISSION_DENIED`.
5. **Immutable Field Mutation**: User A attempts `update` on `/users/userA/notes/n1` modifying `createdAt` or `userId`. Expected: `PERMISSION_DENIED`.
6. **Client-Forged Timestamp**: User A attempts `create` on `/users/userA/studySessions/s1` with a backdated `createdAt` instead of `request.time`. Expected: `PERMISSION_DENIED`.
7. **Oversized ID Poisoning**: User A attempts `create` on `/users/userA/subjects/<200-char-id>`. Expected: `PERMISSION_DENIED`.
8. **Oversized String Exhaustion**: User A attempts `create` on `/users/userA/chatMessages/m1` with a 100KB `content` string (> 40,000 limit). Expected: `PERMISSION_DENIED`.
9. **Unbounded Array Injection**: User A attempts `create` on `/users/userA` with 100 `subjects` (> 25 limit). Expected: `PERMISSION_DENIED`.
10. **Invalid Enum Value**: User A attempts `create` on `/users/userA/flashcards/f1` with `masteryStatus: "hacked"`. Expected: `PERMISSION_DENIED`.
11. **Terminal Attempt Mutation**: User A attempts `update` on `/users/userA/quizAttempts/a1` (attempts are immutable historical exam records). Expected: `PERMISSION_DENIED`.
12. **Subcollection Read by Non-Owner**: User B attempts `list` on `/users/userA/materials`. Expected: `PERMISSION_DENIED`.
