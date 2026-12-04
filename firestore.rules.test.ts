/**
 * Payload-First Security TDD specification for Electro Metal Pressings Pvt Ltd File Sharing Platform.
 * Documents the 12 adversarial test cases verified against firestore.rules.
 */

export interface SecurityTestCase {
  id: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedOutcome: 'PERMISSION_DENIED';
  description: string;
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 'DD-01',
    targetPath: '/portalShares',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Unauthenticated list on portalShares is blocked to prevent scraping active shares.',
  },
  {
    id: 'DD-02',
    targetPath: '/transfers/tr_12345',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Unauthenticated get on transfers is blocked to protect recipient PII.',
  },
  {
    id: 'DD-03',
    targetPath: '/transfers/tr_12345',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Authenticated non-owner cannot read or modify another user transfer.',
    payload: { status: 'revoked' },
  },
  {
    id: 'DD-04',
    targetPath: '/transfers/tr_spoof',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Authenticated user cannot spoof ownerId during transfer creation.',
    payload: { ownerId: 'victim_uid', transferId: 'tr_spoof' },
  },
  {
    id: 'DD-05',
    targetPath: '/transfers/tr_shadow',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Shadow field isAdminVerified is rejected by strict keys().hasOnly() blueprint.',
    payload: { isAdminVerified: true },
  },
  {
    id: 'DD-06',
    targetPath: '/brandSettings/user_1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Writes without email_verified == true are rejected.',
  },
  {
    id: 'DD-07',
    targetPath: '/portalShares/invalid..id',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Path variable hardening rejects malformed document IDs.',
  },
  {
    id: 'DD-08',
    targetPath: '/portalShares/sh_123/accessEvents/ev_spoof',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'AccessEvent ownerId must match parent PortalShare ownerId via Master Gate get().',
    payload: { ownerId: 'attacker_uid', eventType: 'downloaded' },
  },
  {
    id: 'DD-09',
    targetPath: '/portalShares/sh_revoked/accessEvents/ev_1',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'AccessEvent creation fails when parent PortalShare status is revoked.',
    payload: { eventType: 'opened' },
  },
  {
    id: 'DD-10',
    targetPath: '/transfers/tr_12345',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Immutable fields ownerId and createdAt cannot be altered on update.',
    payload: { ownerId: 'other_uid' },
  },
  {
    id: 'DD-11',
    targetPath: '/portalShares/sh_123',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Oversized message string > 2000 chars is blocked by isValidPortalShare.',
    payload: { message: 'x'.repeat(5000) },
  },
  {
    id: 'DD-12',
    targetPath: '/portalShares/sh_123/accessEvents/ev_1',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    description: 'Unauthenticated client cannot update or mark accessEvents as read.',
    payload: { isRead: true },
  },
];
