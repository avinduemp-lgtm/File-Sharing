# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **PII Isolation**: Recipient emails and names live exclusively in `/transfers/{transferId}` which is readable and writable only by the verified `ownerId`. `/portalShares/{shareId}` contains zero PII and is never listable by unauthenticated users (`allow get` only by exact `shareId`).
2. **Cryptographic Password Protection**: Password-protected shares never store plaintext `driveFileId` or download URLs in `/portalShares/{shareId}`; `files` must be empty (`size() == 0`) when `isPasswordProtected == true`, and `encryptedFilesPayload` holds AES-256-GCM ciphertext.
3. **Master Gate on Access Events**: An `/portalShares/{shareId}/accessEvents/{eventId}` record cannot exist unless parent `/portalShares/{shareId}` exists, is `'active'`, and its `ownerId` matches `incoming().ownerId`.
4. **Immutable Ownership & Creation Timestamps**: `ownerId`, `transferId`, `shareId`, and `createdAt` cannot be modified after creation. All `createdAt` and `updatedAt` timestamps must equal `request.time`.
5. **Verified Staff Writes**: All writes to `/transfers`, `/portalShares`, `/brandSettings`, and `/emailTemplates` require `request.auth != null` and `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Payloads
1. Unauthenticated `list` query on `/portalShares` (attempting to scrape all share links).
2. Unauthenticated `get` on `/transfers/{transferId}` (attempting to read recipient PII).
3. Authenticated non-owner `get` or `update` on another user's `/transfers/{transferId}`.
4. Creating a transfer with `ownerId` spoofed to another user's UID.
5. Creating a transfer with an extra ghost field `isAdminVerified: true` (Shadow Update / Create test).
6. Creating a transfer with unverified email claim (`email_verified: false`).
7. Creating a document with a 500-character or invalid-regex document ID (`../../etc/passwd`).
8. Creating an `AccessEvent` whose `ownerId` does not match the parent `PortalShare`'s `ownerId`.
9. Creating an `AccessEvent` against a `revoked` or non-existent `PortalShare`.
10. Updating a `Transfer` to change `ownerId` or `createdAt` (Immortal Field violation).
11. Updating a `PortalShare` with a 2MB `message` string (Denial-of-Wallet / size violation).
12. Unauthenticated `update` on `/portalShares/{shareId}/accessEvents/{eventId}` trying to tamper with `eventType` or `isRead`.
