export type TransferCategory =
  | 'datasheet'
  | 'catalog'
  | 'cad_drawing'
  | 'quality_cert'
  | 'rfq_package'
  | 'general';

export type TransferStatus = 'active' | 'revoked';

export type AccessEventType = 'opened' | 'unlocked' | 'previewed' | 'downloaded';

export const VALIDATION_LIMITS = {
  idMin: 4,
  idMax: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  titleMax: 160,
  messageMax: 2000,
  nameMax: 120,
  emailMax: 160,
  emailSubjectMax: 200,
  fileNameMax: 255,
  maxFilesPerTransfer: 50,
  taglineMax: 180,
  welcomeHeadlineMax: 160,
  supportContactMax: 160,
  footerNoteMax: 240,
  accentColorPattern: /^#[0-9a-fA-F]{6}$/,
  templateNameMax: 100,
  templateBodyMax: 4000,
} as const;

export const CATEGORY_LABELS: Record<TransferCategory, string> = {
  datasheet: 'Technical Datasheet',
  catalog: 'Product Catalog',
  cad_drawing: 'CAD & Tooling Drawing',
  quality_cert: 'Quality & Compliance Certificate',
  rfq_package: 'RFQ Engineering Package',
  general: 'Client Document Package',
};

export interface TransferFileItem {
  driveFileId: string;
  name: string;
  size: number;
  mimeType: string;
  previewUrl: string;
  downloadUrl: string;
  thumbnailUrl?: string;
}

export interface PortalBranding {
  companyName: string;
  tagline: string;
  accentColor: string;
  welcomeHeadline: string;
  supportContact: string;
  footerNote: string;
  showBanner: boolean;
}

export const DEFAULT_BRANDING: PortalBranding = {
  companyName: 'Electro Metal Pressings Pvt Ltd',
  tagline: 'Precision Electrical Stampings, Busbars & Progressive Tooling',
  accentColor: '#B45309',
  welcomeHeadline: 'Your Engineering & Technical Document Package is Ready',
  supportContact: 'engineering@electrometalpressings.com',
  footerNote: 'Confidential client documentation issued by Electro Metal Pressings Pvt Ltd. Verified via Google Drive.',
  showBanner: true,
};

export interface BrandSettingsRecord extends PortalBranding {
  ownerId: string;
  updatedAt?: unknown;
}

export interface TransferRecord {
  transferId: string;
  shareId: string;
  ownerId: string;
  senderName: string;
  senderEmail: string;
  recipientName: string;
  recipientEmail: string;
  title: string;
  category: TransferCategory;
  message: string;
  isPasswordProtected: boolean;
  status: TransferStatus;
  expiresAtMs: number;
  fileCount: number;
  totalSizeBytes: number;
  files: TransferFileItem[];
  emailSent: boolean;
  emailSubject: string;
  emailSentAtMs: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PortalShareRecord {
  shareId: string;
  ownerId: string;
  title: string;
  category: TransferCategory;
  message: string;
  senderCompany: string;
  senderDisplayName: string;
  branding: PortalBranding;
  isPasswordProtected: boolean;
  passwordSalt: string;
  encryptedFilesPayload: string;
  files: TransferFileItem[];
  fileCount: number;
  totalSizeBytes: number;
  status: TransferStatus;
  expiresAtMs: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AccessEventRecord {
  eventId: string;
  shareId: string;
  ownerId: string;
  transferTitle: string;
  eventType: AccessEventType;
  fileName: string;
  deviceLabel: string;
  isRead: boolean;
  createdAt?: unknown;
}

export interface EmailTemplateRecord {
  templateId: string;
  ownerId: string;
  name: string;
  category: TransferCategory;
  subject: string;
  body: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const BUILT_IN_EMAIL_TEMPLATES: Omit<EmailTemplateRecord, 'ownerId'>[] = [
  {
    templateId: 'tpl_datasheet_dispatch',
    name: 'Technical Datasheet Dispatch',
    category: 'datasheet',
    subject: 'Electro Metal Pressings: Technical Datasheets — {{transfer_title}}',
    body: `Dear {{client_name}},

Please find the requested technical datasheets and material specifications for {{transfer_title}} prepared by Electro Metal Pressings Pvt Ltd.

Because these high-resolution engineering documents exceed standard 25 MB email attachment limits, we have hosted them on our secure client download portal:

Package Summary: {{file_summary}}
Access Portal: {{download_link}}
Link Expires: {{expiry_date}}

You can preview all documents directly in your browser before downloading. Please reply to this email if you require additional dimensional tolerances or test reports.

Best regards,
{{sender_name}}
Electro Metal Pressings Pvt Ltd`,
  },
  {
    templateId: 'tpl_catalog_release',
    name: 'Product Catalog & Spec Book',
    category: 'catalog',
    subject: 'Electro Metal Pressings Pvt Ltd — Product Catalog: {{transfer_title}}',
    body: `Hello {{client_name}},

Thank you for your interest in Electro Metal Pressings Pvt Ltd. We have compiled our latest product catalog and component specifications ({{transfer_title}}) for your review.

Package Summary: {{file_summary}}
Open Branded Portal: {{download_link}}
Available Until: {{expiry_date}}

You may inspect the catalog pages online or download the complete package for your procurement and engineering teams.

Warm regards,
{{sender_name}}
Electro Metal Pressings Pvt Ltd`,
  },
  {
    templateId: 'tpl_cad_tooling',
    name: 'CAD & Tooling Drawing Package',
    category: 'cad_drawing',
    subject: 'Confidential Tooling & CAD Files: {{transfer_title}}',
    body: `Dear {{client_name}},

The CAD models, progressive die layouts, and tolerance drawings for {{transfer_title}} are ready for your engineering review.

Package Summary: {{file_summary}}
Secure Portal Link: {{download_link}}
Expiry Date: {{expiry_date}}

{{security_note}}

Kindly review and confirm drawing sign-off prior to production tooling release.

Regards,
{{sender_name}}
Electro Metal Pressings Pvt Ltd`,
  },
  {
    templateId: 'tpl_quality_compliance',
    name: 'Quality & Inspection Certificates',
    category: 'quality_cert',
    subject: 'QA / Material Compliance Certificates — {{transfer_title}}',
    body: `Dear {{client_name}},

Enclosed via our secure transfer portal are the material test certificates, RoHS/REACH compliance records, and dimensional inspection reports for {{transfer_title}}.

Package Summary: {{file_summary}}
Download & Preview Link: {{download_link}}
Valid Until: {{expiry_date}}

Please reach out if your quality assurance team requires batch-specific traceability documentation.

Sincerely,
{{sender_name}}
Electro Metal Pressings Pvt Ltd`,
  },
];

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, index);
  return `${value >= 100 || index === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[index]}`;
}

export function formatDateTime(ms: number): string {
  if (!ms) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

export function formatDateShort(ms: number): string {
  if (!ms) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(ms));
}

export function getEffectiveTransferState(
  transfer: Pick<TransferRecord, 'status' | 'expiresAtMs'>,
  nowMs = Date.now()
): 'active' | 'expiring_soon' | 'expired' | 'revoked' {
  if (transfer.status === 'revoked') return 'revoked';
  if (transfer.expiresAtMs <= nowMs) return 'expired';
  const fortyEightHoursMs = 48 * 60 * 60 * 1000;
  if (transfer.expiresAtMs - nowMs <= fortyEightHoursMs) return 'expiring_soon';
  return 'active';
}

export function buildPortalShareUrl(shareId: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('share', shareId);
  return url.toString();
}
