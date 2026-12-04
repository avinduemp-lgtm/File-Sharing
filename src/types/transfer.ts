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

export const EMP_LOGO_PATH = '/assets/aistudio/1000212140-removebg-preview__1__426c4e0e.png';
export const EMP_WEBSITE_URL = 'https://www.emp.lk';
export const EMP_WEBSITE_LABEL = 'www.emp.lk';

export const CATEGORY_LABELS: Record<TransferCategory, string> = {
  datasheet: 'Panel Board & Switchgear Datasheet',
  catalog: 'LV Switchboard & Enclosure Catalog',
  cad_drawing: 'GA Drawing & Single-Line Schematic',
  quality_cert: 'FAT / Type-Test & IEC Certificate',
  rfq_package: 'Panel Board BOQ & Tender Package',
  general: 'As-Built Panel Documentation',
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
  companyName: 'Electro Metal Pressings (Pvt) Ltd',
  tagline: 'Electrical Panel Boards, LV Switchgear & Enclosures · Since 1992',
  accentColor: '#EA580C',
  welcomeHeadline: 'Your Electrical Panel Board Engineering Package is Ready',
  supportContact: 'www.emp.lk · info@emp.lk',
  footerNote: 'Official electrical panel board documentation issued by Electro Metal Pressings (Pvt) Ltd (www.emp.lk).',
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
    name: 'Switchgear & Panel Datasheet Dispatch',
    category: 'datasheet',
    subject: 'Electro Metal Pressings (emp.lk): Panel Datasheets — {{transfer_title}}',
    body: `Dear {{client_name}},

Please find the requested electrical panel board datasheets, breaker schedules, and component specifications for {{transfer_title}} prepared by Electro Metal Pressings (Pvt) Ltd.

Because these detailed engineering files exceed the standard 25 MB email attachment limit, we have hosted them on our secure client download portal:

Package Summary: {{file_summary}}
Access Portal: {{download_link}}
Link Expires: {{expiry_date}}

You can preview all datasheets directly in your browser before downloading. Please reply to this email if you require additional busbar ratings or IP enclosure details.

Best regards,
{{sender_name}}
Electro Metal Pressings (Pvt) Ltd | Since 1992
Web: www.emp.lk`,
  },
  {
    templateId: 'tpl_catalog_release',
    name: 'LV Switchboard & Enclosure Catalog',
    category: 'catalog',
    subject: 'Electro Metal Pressings (emp.lk) — Panel Board Catalog: {{transfer_title}}',
    body: `Hello {{client_name}},

Thank you for your inquiry with Electro Metal Pressings (Pvt) Ltd. We have compiled our latest electrical panel board, MCC/PCC switchboard, and enclosure product catalog ({{transfer_title}}) for your engineering and procurement review.

Package Summary: {{file_summary}}
Open Branded Portal: {{download_link}}
Available Until: {{expiry_date}}

You may preview the catalog pages online or download the complete package for your project team.

Warm regards,
{{sender_name}}
Electro Metal Pressings (Pvt) Ltd | Since 1992
Web: www.emp.lk`,
  },
  {
    templateId: 'tpl_cad_tooling',
    name: 'GA Drawings & Single-Line Schematics',
    category: 'cad_drawing',
    subject: 'Panel GA Drawings & Wiring Schematics: {{transfer_title}}',
    body: `Dear {{client_name}},

The General Arrangement (GA) panel drawings, Single-Line Diagrams (SLD), and control wiring schematics for {{transfer_title}} are ready for your engineering review and approval.

Package Summary: {{file_summary}}
Secure Portal Link: {{download_link}}
Expiry Date: {{expiry_date}}

{{security_note}}

Kindly review and confirm drawing sign-off prior to panel fabrication and assembly.

Regards,
{{sender_name}}
Electro Metal Pressings (Pvt) Ltd | Since 1992
Web: www.emp.lk`,
  },
  {
    templateId: 'tpl_quality_compliance',
    name: 'FAT / IEC Type-Test & QA Certificates',
    category: 'quality_cert',
    subject: 'Panel FAT Reports & IEC Compliance — {{transfer_title}}',
    body: `Dear {{client_name}},

Enclosed via our secure transfer portal are the Factory Acceptance Test (FAT) reports, dielectric/insulation test records, and IEC 61439 compliance certificates for {{transfer_title}}.

Package Summary: {{file_summary}}
Download & Preview Link: {{download_link}}
Valid Until: {{expiry_date}}

Please reach out if your commissioning or QA team requires additional inspection documentation.

Sincerely,
{{sender_name}}
Electro Metal Pressings (Pvt) Ltd | Since 1992
Web: www.emp.lk`,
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
