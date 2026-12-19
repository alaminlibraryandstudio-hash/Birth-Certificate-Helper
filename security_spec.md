# Security Specification — জন্ম নিবন্ধন সহায়ক

## 1. Data Invariants
1. Every document in `/applications/{applicationId}` belongs strictly to a single verified Google Auth user identified by `ownerId == request.auth.uid`.
2. Unauthenticated users and users with `email_verified != true` cannot read, list, create, update, or delete any application document.
3. No user may read, list, update, or delete another user's birth registration PII (`applicantNameBn`, `fatherNid`, `motherNid`, address, dates of birth).
4. `ownerId` and `createdAt` are immutable after creation.
5. `createdAt` and `updatedAt` must equal `request.time` (server timestamp).
6. Document IDs must match `^[a-zA-Z0-9_\-]+$` and be `<= 128` characters.
7. Every string field has strict `maxLength` bounds matching `firebase-blueprint.json`; no shadow/ghost keys are allowed.
8. Once an application reaches `status == 'submitted'`, content fields remain readable/deletable or can be edited only through explicit draft transitions; updates are strictly allowlisted via `affectedKeys().hasOnly(...)` and validated with `isValidBirthApplication(incoming())`.
9. No base64 images or document blobs are stored in Firestore. Only `docCount` (bounded `0..20`) is persisted.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated read/write**: `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified email write**: `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
3. **Owner spoofing on create**: `incoming().ownerId = "other-user-uid"` -> `PERMISSION_DENIED`.
4. **Cross-user get**: Reading `/applications/otherUserApp` -> `PERMISSION_DENIED`.
5. **Cross-user list without `where('ownerId', '==', uid)`**: Listing all `/applications` -> `PERMISSION_DENIED`.
6. **Shadow/ghost field on create**: Adding `isVerified: true` -> `PERMISSION_DENIED`.
7. **Shadow/ghost field on update**: Adding `adminOverride: true` -> `PERMISSION_DENIED`.
8. **Immutable `ownerId` tampering**: Changing `ownerId` on update -> `PERMISSION_DENIED`.
9. **Client-forged timestamp**: Sending past/future `createdAt` or `updatedAt != request.time` -> `PERMISSION_DENIED`.
10. **ID poisoning**: Document ID longer than 128 chars or containing special chars -> `PERMISSION_DENIED`.
11. **Value poisoning / oversized string**: `applicantNameBn` of 5,000 characters or `docCount: 999` -> `PERMISSION_DENIED`.
12. **Invalid status enum**: `status: "approved_by_admin"` -> `PERMISSION_DENIED`.
