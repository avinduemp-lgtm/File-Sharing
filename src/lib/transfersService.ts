import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { encryptFilesPayload, generateSecureId } from './crypto';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  AccessEventRecord,
  AccessEventType,
  BrandSettingsRecord,
  DEFAULT_BRANDING,
  EmailTemplateRecord,
  PortalBranding,
  PortalShareRecord,
  TransferCategory,
  TransferFileItem,
  TransferRecord,
  TransferStatus,
  VALIDATION_LIMITS,
} from '../types/transfer';

function truncate(str: string, max: number): string {
  return str.slice(0, max);
}

function sanitizeId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, VALIDATION_LIMITS.idMax);
  return cleaned.length >= VALIDATION_LIMITS.idMin ? cleaned : generateSecureId('id');
}

function sanitizeBranding(b: PortalBranding): PortalBranding {
  const accent = VALIDATION_LIMITS.accentColorPattern.test(b.accentColor)
    ? b.accentColor
    : DEFAULT_BRANDING.accentColor;
  return {
    companyName: truncate(b.companyName.trim() || DEFAULT_BRANDING.companyName, VALIDATION_LIMITS.nameMax),
    tagline: truncate(b.tagline.trim(), VALIDATION_LIMITS.taglineMax),
    accentColor: accent,
    welcomeHeadline: truncate(b.welcomeHeadline.trim(), VALIDATION_LIMITS.welcomeHeadlineMax),
    supportContact: truncate(b.supportContact.trim(), VALIDATION_LIMITS.supportContactMax),
    footerNote: truncate(b.footerNote.trim(), VALIDATION_LIMITS.footerNoteMax),
    showBanner: Boolean(b.showBanner),
  };
}

function sanitizeFiles(files: TransferFileItem[]): TransferFileItem[] {
  return files.slice(0, VALIDATION_LIMITS.maxFilesPerTransfer).map((f) => ({
    driveFileId: truncate(f.driveFileId, 256),
    name: truncate(f.name || 'file', VALIDATION_LIMITS.fileNameMax),
    size: Math.max(0, Math.round(Number(f.size) || 0)),
    mimeType: truncate(f.mimeType || 'application/octet-stream', 160),
    previewUrl: truncate(f.previewUrl || '', 1000),
    downloadUrl: truncate(f.downloadUrl || '', 1000),
    ...(f.thumbnailUrl ? { thumbnailUrl: truncate(f.thumbnailUrl, 1000) } : {}),
  }));
}

export function subscribeTransfers(
  ownerId: string,
  onData: (transfers: TransferRecord[]) => void
): () => void {
  const path = 'transfers';
  const q = query(collection(db, path), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    (snap) => {
      const list: TransferRecord[] = snap.docs.map((d) => d.data() as TransferRecord);
      list.sort((a, b) => {
        const aTime = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        const bTime = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        return bTime - aTime;
      });
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeAccessEvents(
  ownerId: string,
  onData: (events: AccessEventRecord[]) => void
): () => void {
  const path = 'accessEvents';
  const q = query(collectionGroup(db, path), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    (snap) => {
      const list: AccessEventRecord[] = snap.docs.map((d) => d.data() as AccessEventRecord);
      list.sort((a, b) => {
        const aTime = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        const bTime = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        return bTime - aTime;
      });
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export interface CreateTransferInput {
  ownerId: string;
  senderName: string;
  senderEmail: string;
  recipientName: string;
  recipientEmail: string;
  title: string;
  category: TransferCategory;
  message: string;
  password?: string;
  expiresAtMs: number;
  files: TransferFileItem[];
  branding: PortalBranding;
  emailSent: boolean;
  emailSubject: string;
  emailSentAtMs: number;
}

export async function createTransferPackage(
  input: CreateTransferInput
): Promise<{ transferId: string; shareId: string }> {
  const transferId = sanitizeId(generateSecureId('tr'));
  const shareId = sanitizeId(generateSecureId('emp'));
  const safeFiles = sanitizeFiles(input.files);
  const totalSizeBytes = safeFiles.reduce((sum, f) => sum + f.size, 0);
  const safeBranding = sanitizeBranding(input.branding);

  const trimmedPassword = (input.password ?? '').trim();
  const isPasswordProtected = trimmedPassword.length > 0;
  let passwordSalt = '';
  let encryptedFilesPayload = '';
  let publicFiles: TransferFileItem[] = safeFiles;

  if (isPasswordProtected) {
    const encrypted = await encryptFilesPayload(safeFiles, trimmedPassword);
    passwordSalt = encrypted.saltBase64;
    encryptedFilesPayload = encrypted.encryptedBase64;
    publicFiles = [];
  }

  const batch = writeBatch(db);
  const shareRef = doc(db, 'portalShares', shareId);
  const transferRef = doc(db, 'transfers', transferId);

  const sharePayload: PortalShareRecord = {
    shareId,
    ownerId: input.ownerId,
    title: truncate(input.title.trim() || 'Document Package', VALIDATION_LIMITS.titleMax),
    category: input.category,
    message: truncate(input.message.trim(), VALIDATION_LIMITS.messageMax),
    senderCompany: safeBranding.companyName,
    senderDisplayName: truncate(input.senderName.trim() || 'EMP Engineering', VALIDATION_LIMITS.nameMax),
    branding: safeBranding,
    isPasswordProtected,
    passwordSalt,
    encryptedFilesPayload,
    files: publicFiles,
    fileCount: safeFiles.length,
    totalSizeBytes,
    status: 'active',
    expiresAtMs: input.expiresAtMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const transferPayload: TransferRecord = {
    transferId,
    shareId,
    ownerId: input.ownerId,
    senderName: truncate(input.senderName.trim() || 'EMP Team', VALIDATION_LIMITS.nameMax),
    senderEmail: truncate(input.senderEmail.trim(), VALIDATION_LIMITS.emailMax),
    recipientName: truncate(input.recipientName.trim(), VALIDATION_LIMITS.nameMax),
    recipientEmail: truncate(input.recipientEmail.trim(), VALIDATION_LIMITS.emailMax),
    title: truncate(input.title.trim() || 'Document Package', VALIDATION_LIMITS.titleMax),
    category: input.category,
    message: truncate(input.message.trim(), VALIDATION_LIMITS.messageMax),
    isPasswordProtected,
    status: 'active',
    expiresAtMs: input.expiresAtMs,
    fileCount: safeFiles.length,
    totalSizeBytes,
    files: safeFiles,
    emailSent: input.emailSent,
    emailSubject: truncate(input.emailSubject.trim(), VALIDATION_LIMITS.emailSubjectMax),
    emailSentAtMs: input.emailSentAtMs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  batch.set(shareRef, sharePayload);
  batch.set(transferRef, transferPayload);

  try {
    await batch.commit();
    return { transferId, shareId };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `transfers/${transferId}`);
  }
}

export async function updateTransferStatus(
  transferId: string,
  shareId: string,
  status: TransferStatus
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'transfers', transferId), {
    status,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'portalShares', shareId), {
    status,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `transfers/${transferId}`);
  }
}

export async function extendTransferExpiry(
  transferId: string,
  shareId: string,
  newExpiresAtMs: number
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'transfers', transferId), {
    expiresAtMs: newExpiresAtMs,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'portalShares', shareId), {
    expiresAtMs: newExpiresAtMs,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `transfers/${transferId}`);
  }
}

export async function updateTransferPassword(
  transferId: string,
  shareId: string,
  files: TransferFileItem[],
  newPassword: string | null
): Promise<void> {
  const safeFiles = sanitizeFiles(files);
  const trimmed = (newPassword ?? '').trim();
  const isPasswordProtected = trimmed.length > 0;
  let passwordSalt = '';
  let encryptedFilesPayload = '';
  let publicFiles: TransferFileItem[] = safeFiles;

  if (isPasswordProtected) {
    const encrypted = await encryptFilesPayload(safeFiles, trimmed);
    passwordSalt = encrypted.saltBase64;
    encryptedFilesPayload = encrypted.encryptedBase64;
    publicFiles = [];
  }

  const batch = writeBatch(db);
  batch.update(doc(db, 'transfers', transferId), {
    isPasswordProtected,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'portalShares', shareId), {
    isPasswordProtected,
    passwordSalt,
    encryptedFilesPayload,
    files: publicFiles,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `portalShares/${shareId}`);
  }
}

export async function recordEmailSent(transferId: string, subject: string): Promise<void> {
  const path = `transfers/${transferId}`;
  try {
    await updateDoc(doc(db, 'transfers', transferId), {
      emailSent: true,
      emailSubject: truncate(subject.trim(), VALIDATION_LIMITS.emailSubjectMax),
      emailSentAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTransferPackage(transferId: string, shareId: string): Promise<void> {
  try {
    const eventsSnap = await getDocs(collection(db, 'portalShares', shareId, 'accessEvents'));
    const batch = writeBatch(db);
    for (const ev of eventsSnap.docs) {
      batch.delete(ev.ref);
    }
    batch.delete(doc(db, 'portalShares', shareId));
    batch.delete(doc(db, 'transfers', transferId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `transfers/${transferId}`);
  }
}

export async function getPortalShare(shareId: string): Promise<PortalShareRecord | null> {
  if (!VALIDATION_LIMITS.idPattern.test(shareId) || shareId.length < 4) {
    return null;
  }
  const path = `portalShares/${shareId}`;
  try {
    const snap = await getDoc(doc(db, 'portalShares', shareId));
    if (!snap.exists()) return null;
    return snap.data() as PortalShareRecord;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

function getDeviceLabel(): string {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS Mobile';
  if (/Android/i.test(ua)) return 'Android Mobile';
  if (/Mac/i.test(ua)) return 'macOS Desktop';
  if (/Windows/i.test(ua)) return 'Windows Desktop';
  if (/Linux/i.test(ua)) return 'Linux Desktop';
  return 'Web Browser';
}

export async function logPortalAccessEvent(
  shareId: string,
  ownerId: string,
  transferTitle: string,
  eventType: AccessEventType,
  fileName = ''
): Promise<void> {
  const eventId = generateSecureId('ev');
  const path = `portalShares/${shareId}/accessEvents/${eventId}`;
  const payload: AccessEventRecord = {
    eventId,
    shareId,
    ownerId,
    transferTitle: truncate(transferTitle, VALIDATION_LIMITS.titleMax),
    eventType,
    fileName: truncate(fileName, VALIDATION_LIMITS.fileNameMax),
    deviceLabel: getDeviceLabel(),
    isRead: false,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'portalShares', shareId, 'accessEvents', eventId), payload);
  } catch (err) {
    // Non-blocking audit log on expired/revoked shares
    console.warn('Could not log portal event:', path, err);
  }
}

export async function markAccessEventRead(shareId: string, eventId: string): Promise<void> {
  const path = `portalShares/${shareId}/accessEvents/${eventId}`;
  try {
    await updateDoc(doc(db, 'portalShares', shareId, 'accessEvents', eventId), {
      isRead: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markAllAccessEventsRead(events: AccessEventRecord[]): Promise<void> {
  const unread = events.filter((e) => !e.isRead).slice(0, 100);
  if (unread.length === 0) return;
  const batch = writeBatch(db);
  for (const ev of unread) {
    batch.update(doc(db, 'portalShares', ev.shareId, 'accessEvents', ev.eventId), {
      isRead: true,
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'accessEvents');
  }
}

export async function getBrandSettings(ownerId: string): Promise<PortalBranding> {
  const path = `brandSettings/${ownerId}`;
  try {
    const snap = await getDoc(doc(db, 'brandSettings', ownerId));
    if (!snap.exists()) return DEFAULT_BRANDING;
    const data = snap.data() as BrandSettingsRecord;
    return {
      companyName: data.companyName,
      tagline: data.tagline,
      accentColor: data.accentColor,
      welcomeHeadline: data.welcomeHeadline,
      supportContact: data.supportContact,
      footerNote: data.footerNote,
      showBanner: data.showBanner,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveBrandSettings(ownerId: string, branding: PortalBranding): Promise<PortalBranding> {
  const clean = sanitizeBranding(branding);
  const path = `brandSettings/${ownerId}`;
  const payload: BrandSettingsRecord = {
    ownerId,
    ...clean,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'brandSettings', ownerId), payload);
    return clean;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeEmailTemplates(
  ownerId: string,
  onData: (templates: EmailTemplateRecord[]) => void
): () => void {
  const path = 'emailTemplates';
  const q = query(collection(db, path), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => d.data() as EmailTemplateRecord);
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function saveEmailTemplate(
  ownerId: string,
  input: {
    templateId?: string;
    name: string;
    category: TransferCategory;
    subject: string;
    body: string;
  }
): Promise<string> {
  const isUpdate = Boolean(input.templateId);
  const templateId = input.templateId
    ? sanitizeId(input.templateId)
    : sanitizeId(generateSecureId('tpl'));
  const path = `emailTemplates/${templateId}`;

  try {
    if (isUpdate) {
      await updateDoc(doc(db, 'emailTemplates', templateId), {
        name: truncate(input.name.trim(), VALIDATION_LIMITS.templateNameMax),
        category: input.category,
        subject: truncate(input.subject.trim(), VALIDATION_LIMITS.emailSubjectMax),
        body: truncate(input.body.trim(), VALIDATION_LIMITS.templateBodyMax),
        updatedAt: serverTimestamp(),
      });
    } else {
      const payload: EmailTemplateRecord = {
        templateId,
        ownerId,
        name: truncate(input.name.trim(), VALIDATION_LIMITS.templateNameMax),
        category: input.category,
        subject: truncate(input.subject.trim(), VALIDATION_LIMITS.emailSubjectMax),
        body: truncate(input.body.trim(), VALIDATION_LIMITS.templateBodyMax),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'emailTemplates', templateId), payload);
    }
    return templateId;
  } catch (err) {
    handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteEmailTemplate(templateId: string): Promise<void> {
  const path = `emailTemplates/${templateId}`;
  try {
    await deleteDoc(doc(db, 'emailTemplates', templateId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
