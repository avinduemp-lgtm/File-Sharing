import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Bell,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  KeyRound,
  LayoutGrid,
  Lock,
  LogOut,
  Mail,
  Palette,
  Plus,
  Search,
  Send,
  ShieldOff,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { generateStrongPasscode } from '../lib/crypto';
import { getAccessToken } from '../lib/firebase';
import {
  deleteDriveFile,
  sendTransferEmailViaGmail,
} from '../lib/googleWorkspace';
import {
  deleteEmailTemplate,
  deleteTransferPackage,
  extendTransferExpiry,
  getBrandSettings,
  markAccessEventRead,
  markAllAccessEventsRead,
  recordEmailSent,
  saveBrandSettings,
  saveEmailTemplate,
  subscribeAccessEvents,
  subscribeEmailTemplates,
  subscribeTransfers,
  updateTransferPassword,
  updateTransferStatus,
} from '../lib/transfersService';
import {
  AccessEventRecord,
  buildPortalShareUrl,
  CATEGORY_LABELS,
  DEFAULT_BRANDING,
  EmailTemplateRecord,
  EMP_LOGO_PATH,
  EMP_WEBSITE_LABEL,
  EMP_WEBSITE_URL,
  formatBytes,
  formatDateShort,
  formatDateTime,
  getEffectiveTransferState,
  PortalBranding,
  TransferRecord,
} from '../types/transfer';
import { BrandingStudioView } from './BrandingStudioView';
import { ConfirmDialog } from './ConfirmDialog';
import { EmailSendModal } from './EmailSendModal';
import { EmailTemplatesView } from './EmailTemplatesView';
import { NewTransferModal } from './NewTransferModal';
import { NotificationsDrawer } from './NotificationsDrawer';

interface DashboardViewProps {
  user: User;
  onSignOut: () => Promise<void>;
  onNeedReauth: () => void;
  onOpenPortalPreview: (shareId: string) => void;
}

type NavTab = 'transfers' | 'templates' | 'branding';
type StatusFilter = 'all' | 'active' | 'expiring_soon' | 'expired' | 'revoked';

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  onSignOut,
  onNeedReauth,
  onOpenPortalPreview,
}) => {
  const [activeTab, setActiveTab] = useState<NavTab>('transfers');
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);
  const [events, setEvents] = useState<AccessEventRecord[]>([]);
  const [customTemplates, setCustomTemplates] = useState<EmailTemplateRecord[]>(
    []
  );
  const [branding, setBranding] = useState<PortalBranding>(DEFAULT_BRANDING);
  const [loadingData, setLoadingData] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [showNewModal, setShowNewModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [emailModalTransfer, setEmailModalTransfer] =
    useState<TransferRecord | null>(null);
  const [selectedTransfer, setSelectedTransfer] =
    useState<TransferRecord | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<TransferRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastEvent, setToastEvent] = useState<AccessEventRecord | null>(null);
  const seenEventIdsRef = useRef<Set<string>>(new Set());
  const initialEventsLoadedRef = useRef(false);

  const [newPasscodeInput, setNewPasscodeInput] = useState('');
  const [updatingSecurity, setUpdatingSecurity] = useState(false);
  const [emblemError, setEmblemError] = useState(false);

  useEffect(() => {
    setLoadingData(true);
    const unsubTransfers = subscribeTransfers(user.uid, (list) => {
      setTransfers(list);
      setLoadingData(false);
      setSelectedTransfer((curr) =>
        curr ? list.find((item) => item.transferId === curr.transferId) || null : null
      );
    });

    const unsubEvents = subscribeAccessEvents(user.uid, (list) => {
      setEvents(list);
      if (!initialEventsLoadedRef.current) {
        list.forEach((ev) => seenEventIdsRef.current.add(ev.eventId));
        initialEventsLoadedRef.current = true;
      } else {
        const newestUnread = list.find(
          (ev) => !ev.isRead && !seenEventIdsRef.current.has(ev.eventId)
        );
        list.forEach((ev) => seenEventIdsRef.current.add(ev.eventId));
        if (newestUnread) {
          setToastEvent(newestUnread);
          setTimeout(() => setToastEvent(null), 5000);
        }
      }
    });

    const unsubTemplates = subscribeEmailTemplates(
      user.uid,
      setCustomTemplates
    );

    void getBrandSettings(user.uid).then(setBranding);

    return () => {
      unsubTransfers();
      unsubEvents();
      unsubTemplates();
    };
  }, [user.uid]);

  const nowMs = Date.now();

  const metrics = useMemo(() => {
    let activeCount = 0;
    let expiringCount = 0;
    let totalBytes = 0;
    for (const t of transfers) {
      totalBytes += t.totalSizeBytes;
      const st = getEffectiveTransferState(t, nowMs);
      if (st === 'active' || st === 'expiring_soon') activeCount++;
      if (st === 'expiring_soon') expiringCount++;
    }
    const downloadCount = events.filter(
      (e) => e.eventType === 'downloaded'
    ).length;
    return { activeCount, expiringCount, totalBytes, downloadCount };
  }, [transfers, events, nowMs]);

  const filteredTransfers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transfers.filter((t) => {
      const state = getEffectiveTransferState(t, nowMs);
      if (statusFilter !== 'all' && state !== statusFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.recipientEmail.toLowerCase().includes(q) ||
        t.recipientName.toLowerCase().includes(q) ||
        t.files.some((f) => f.name.toLowerCase().includes(q))
      );
    });
  }, [transfers, statusFilter, searchQuery, nowMs]);

  const unreadEventCount = events.filter((e) => !e.isRead).length;
  const expiryAlertCount = transfers.filter((t) => {
    const s = getEffectiveTransferState(t, nowMs);
    return s === 'expiring_soon' || s === 'expired';
  }).length;
  const totalAlertBadge = unreadEventCount + expiryAlertCount;

  const copyShareLink = (shareId: string) => {
    const url = buildPortalShareUrl(shareId);
    void navigator.clipboard.writeText(url);
    setCopiedId(shareId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const token = getAccessToken();
    if (!token) {
      onNeedReauth();
      return;
    }
    setDeleting(true);
    try {
      for (const file of deleteTarget.files) {
        await deleteDriveFile(token, file.driveFileId);
      }
      await deleteTransferPackage(
        deleteTarget.transferId,
        deleteTarget.shareId
      );
      if (selectedTransfer?.transferId === deleteTarget.transferId) {
        setSelectedTransfer(null);
      }
      setDeleteTarget(null);
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_EXPIRED') {
        onNeedReauth();
      } else {
        throw err;
      }
    } finally {
      setDeleting(false);
    }
  };

  const handleSendEmail = async (params: {
    transfer: TransferRecord;
    toEmail: string;
    toName: string;
    subject: string;
    body: string;
  }) => {
    const token = getAccessToken();
    if (!token) {
      onNeedReauth();
      throw new Error('Google session expired. Please reconnect.');
    }

    const portalUrl = buildPortalShareUrl(params.transfer.shareId);
    const fileSummary = `${params.transfer.fileCount} file${params.transfer.fileCount > 1 ? 's' : ''} (${formatBytes(params.transfer.totalSizeBytes)})`;

    await sendTransferEmailViaGmail(token, {
      toEmail: params.toEmail,
      toName: params.toName,
      subject: params.subject,
      plainBody: params.body,
      transferTitle: params.transfer.title,
      portalUrl,
      fileSummary,
      expiryDateText: formatDateShort(params.transfer.expiresAtMs),
      isPasswordProtected: params.transfer.isPasswordProtected,
      accentColor: branding.accentColor,
      companyName: branding.companyName,
      senderName: user.displayName || branding.companyName,
    });

    await recordEmailSent(params.transfer.transferId, params.subject);
  };

  const selectedTransferEvents = useMemo(() => {
    if (!selectedTransfer) return [];
    return events.filter((e) => e.shareId === selectedTransfer.shareId);
  }, [events, selectedTransfer]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-slate-900 text-slate-200 border-r border-slate-800">
        <div className="px-5 py-5 border-b border-slate-800 flex items-center gap-3">
          {!emblemError ? (
            <div className="bg-white rounded-lg px-2 py-1 shrink-0 border border-slate-700/60">
              <img
                src={EMP_LOGO_PATH}
                alt="Electro Metal Pressings (Pvt) Ltd"
                referrerPolicy="no-referrer"
                onError={() => setEmblemError(true)}
                className="h-9 w-auto object-contain"
              />
            </div>
          ) : (
            <div className="w-10 h-10 rounded-lg bg-orange-600 text-white flex items-center justify-center font-display font-bold text-xs shrink-0">
              EMP
            </div>
          )}
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-white truncate">
              Electro Metal Pressings
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              Panel Transfer Hub ·{' '}
              <a
                href={EMP_WEBSITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-orange-400 hover:text-orange-300 underline"
              >
                {EMP_WEBSITE_LABEL}
              </a>
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          <button
            type="button"
            onClick={() => setActiveTab('transfers')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              activeTab === 'transfers'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            <LayoutGrid className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">Client Transfers</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('templates')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              activeTab === 'templates'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            <Mail className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">Email Templates</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('branding')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
              activeTab === 'branding'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            <Palette className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">Portal Branding</span>
          </button>
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="px-2">
            <p className="text-xs font-medium text-white truncate">
              {user.displayName || 'EMP Staff'}
            </p>
            <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 bg-slate-800/80 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <span className="lg:hidden font-display text-sm font-bold text-slate-900 whitespace-nowrap">
                EMP Transfer
              </span>
              <h1 className="hidden lg:block font-display text-base font-semibold text-slate-900 truncate">
                {activeTab === 'transfers'
                  ? 'Client Transfers / Drive Ledger'
                  : activeTab === 'templates'
                  ? 'Email Templates / Gmail Dispatch'
                  : 'Portal Branding / Electro Metal Pressings Pvt Ltd'}
              </h1>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowNotifications(true)}
                aria-label="Open notifications and expiry alerts"
                className="relative inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Bell className="w-4 h-4 text-slate-600" />
                <span className="hidden sm:inline">Alerts</span>
                {totalAlertBadge > 0 && (
                  <span className="font-mono text-[11px] font-semibold text-orange-800 bg-orange-100 px-1.5 py-0.5 rounded">
                    {totalAlertBadge}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-orange-600 rounded-lg hover:bg-orange-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>New Transfer</span>
              </button>

              <button
                type="button"
                onClick={() => void onSignOut()}
                aria-label="Sign out"
                className="lg:hidden p-2 text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mobile Section Navigation */}
          <div className="flex lg:hidden items-center gap-1 mt-3 pt-2.5 border-t border-slate-100 overflow-x-auto">
            {(
              [
                ['transfers', 'Transfers'],
                ['templates', 'Email Templates'],
                ['branding', 'Branding'],
              ] as [NavTab, string][]
            ).map(([tabKey, label]) => (
              <button
                key={tabKey}
                type="button"
                onClick={() => setActiveTab(tabKey)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tabKey
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </header>

        {/* Real-Time Toast Notification */}
        {toastEvent && (
          <div className="fixed bottom-5 right-5 z-40 max-w-sm bg-slate-900 text-white border border-slate-700 rounded-xl shadow-xl p-4 flex items-start gap-3">
            <Bell className="w-4 h-4 text-orange-400 mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-orange-300">
                Real-Time File Access
              </p>
              <p className="text-xs text-white mt-0.5 truncate">
                {toastEvent.transferTitle} — {toastEvent.eventType}
                {toastEvent.fileName ? ` (${toastEvent.fileName})` : ''}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {toastEvent.deviceLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setToastEvent(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {activeTab === 'branding' && (
            <BrandingStudioView
              branding={branding}
              onSave={async (next) => {
                const saved = await saveBrandSettings(user.uid, next);
                setBranding(saved);
              }}
            />
          )}

          {activeTab === 'templates' && (
            <EmailTemplatesView
              customTemplates={customTemplates}
              onSaveTemplate={(input) => saveEmailTemplate(user.uid, input)}
              onDeleteTemplate={(id) => deleteEmailTemplate(id)}
            />
          )}

          {activeTab === 'transfers' && (
            <div className="space-y-6">
              {/* 4-Column Metric Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Active Transfers</p>
                  <p className="font-mono text-2xl font-semibold text-slate-900 mt-1.5">
                    {metrics.activeCount}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Total Volume Shared</p>
                  <p className="font-mono text-2xl font-semibold text-slate-900 mt-1.5">
                    {formatBytes(metrics.totalBytes)}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Expiring Within 48h</p>
                  <p
                    className={`font-mono text-2xl font-semibold mt-1.5 ${
                      metrics.expiringCount > 0
                        ? 'text-orange-700'
                        : 'text-slate-900'
                    }`}
                  >
                    {metrics.expiringCount}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Client Downloads</p>
                  <p className="font-mono text-2xl font-semibold text-emerald-700 mt-1.5">
                    {metrics.downloadCount}
                  </p>
                </div>
              </div>

              {/* Search & Segmented Status Filter */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search panel datasheets, catalogs, GA drawings, or client emails..."
                    className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
                  {(
                    [
                      ['all', 'All'],
                      ['active', 'Active'],
                      ['expiring_soon', 'Expiring Soon'],
                      ['expired', 'Expired'],
                      ['revoked', 'Revoked'],
                    ] as [StatusFilter, string][]
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setStatusFilter(key)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        statusFilter === key
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Transfers Ledger */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                {loadingData ? (
                  <div className="p-6 space-y-3 animate-pulse">
                    <div className="h-10 bg-slate-100 rounded" />
                    <div className="h-10 bg-slate-100 rounded" />
                    <div className="h-10 bg-slate-100 rounded" />
                  </div>
                ) : filteredTransfers.length === 0 ? (
                  <div className="p-12 text-center">
                    <FileText className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
                      {transfers.length === 0
                        ? 'No file transfers yet'
                        : 'No matching transfers'}
                    </h2>
                    <p className="text-sm text-slate-500 max-w-md mx-auto mb-6">
                      {transfers.length === 0
                        ? 'Upload electrical panel board datasheets, LV switchboard catalogs, GA drawings, or FAT packages to Google Drive and generate branded client download portals.'
                        : 'Try clearing your search query or switching the status filter.'}
                    </p>
                    {transfers.length === 0 && (
                      <button
                        type="button"
                        onClick={() => setShowNewModal(true)}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-orange-600 rounded-lg hover:bg-orange-700 transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        Create First Transfer
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {filteredTransfers.map((t) => {
                      const state = getEffectiveTransferState(t, nowMs);
                      const transferDownloadCount = events.filter(
                        (e) =>
                          e.shareId === t.shareId && e.eventType === 'downloaded'
                      ).length;

                      return (
                        <div
                          key={t.transferId}
                          className="p-4 sm:px-6 sm:py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedTransfer(t)}
                                className="font-display text-sm font-semibold text-slate-900 hover:text-orange-700 text-left truncate cursor-pointer"
                              >
                                {t.title}
                              </button>
                              {t.isPasswordProtected && (
                                <span
                                  title="Password-protected link"
                                  className="inline-flex items-center gap-1 text-xs text-slate-600"
                                >
                                  <Lock className="w-3.5 h-3.5 text-orange-600" />
                                  Protected
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                              <span>
                                {t.recipientEmail ||
                                  t.recipientName ||
                                  'Direct Share Link'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">
                                {t.fileCount} file{t.fileCount > 1 ? 's' : ''} (
                                {formatBytes(t.totalSizeBytes)})
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{CATEGORY_LABELS[t.category]}</span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`font-medium ${
                                  state === 'expired' || state === 'revoked'
                                    ? 'text-red-700'
                                    : state === 'expiring_soon'
                                    ? 'text-orange-700'
                                    : 'text-emerald-700'
                                }`}
                              >
                                {state === 'active'
                                  ? `Expires ${formatDateShort(t.expiresAtMs)}`
                                  : state === 'expiring_soon'
                                  ? `Expiring soon (${formatDateShort(t.expiresAtMs)})`
                                  : state === 'expired'
                                  ? 'Expired'
                                  : 'Revoked'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">
                                {transferDownloadCount} download
                                {transferDownloadCount === 1 ? '' : 's'}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => copyShareLink(t.shareId)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              {copiedId === t.shareId ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  Copy Link
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => onOpenPortalPreview(t.shareId)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              Portal
                            </button>

                            <button
                              type="button"
                              onClick={() => setEmailModalTransfer(t)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                              {t.emailSent ? 'Resend' : 'Email'}
                            </button>

                            <button
                              type="button"
                              onClick={() => setSelectedTransfer(t)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-900 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Manage
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Transfer Details & Security Drawer */}
      {selectedTransfer && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-slate-950/45 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Manage transfer"
        >
          <div className="w-full max-w-lg bg-white h-full border-l border-slate-200 flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div className="min-w-0">
                <h2 className="font-display text-base font-semibold text-slate-900 truncate">
                  {selectedTransfer.title}
                </h2>
                <p className="text-xs text-slate-500 font-mono truncate">
                  Share ID: {selectedTransfer.shareId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTransfer(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Quick Actions */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => copyShareLink(selectedTransfer.shareId)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copiedId === selectedTransfer.shareId
                    ? 'Link Copied'
                    : 'Copy Portal URL'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPortalPreview(selectedTransfer.shareId)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Preview Client Portal
                </button>
                <button
                  type="button"
                  onClick={() => setEmailModalTransfer(selectedTransfer)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-orange-600 rounded-lg hover:bg-orange-700 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Send via Gmail
                </button>
              </div>

              {/* Files List */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-500 tracking-wide">
                  Google Drive Files ({selectedTransfer.files.length})
                </h3>
                <div className="border border-slate-200 rounded-xl divide-y divide-slate-200">
                  {selectedTransfer.files.map((f) => (
                    <div
                      key={f.driveFileId}
                      className="p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-900 truncate">
                          {f.name}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono">
                          {formatBytes(f.size)}
                        </p>
                      </div>
                      <a
                        href={f.previewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-medium text-orange-700 hover:underline whitespace-nowrap shrink-0"
                      >
                        Drive Preview
                      </a>
                    </div>
                  ))}
                </div>
              </div>

              {/* Access & Expiry Controls */}
              <div className="space-y-3 pt-4 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-500 tracking-wide">
                  Link Lifecycle &amp; Passcode Control
                </h3>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Current Expiry:
                    </span>
                    <span className="font-mono font-medium text-slate-900">
                      {formatDateTime(selectedTransfer.expiresAtMs)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void extendTransferExpiry(
                          selectedTransfer.transferId,
                          selectedTransfer.shareId,
                          Math.max(selectedTransfer.expiresAtMs, Date.now()) +
                            7 * 24 * 60 * 60 * 1000
                        )
                      }
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
                    >
                      Extend +7 Days
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void updateTransferStatus(
                          selectedTransfer.transferId,
                          selectedTransfer.shareId,
                          selectedTransfer.status === 'active'
                            ? 'revoked'
                            : 'active'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
                    >
                      <ShieldOff className="w-3.5 h-3.5" />
                      {selectedTransfer.status === 'active'
                        ? 'Revoke Link'
                        : 'Reactivate Link'}
                    </button>
                  </div>
                </div>

                {/* Passcode management */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5" />
                      Passcode Status:
                    </span>
                    <span className="font-medium text-slate-900">
                      {selectedTransfer.isPasswordProtected
                        ? 'AES-256 Protected'
                        : 'Open Link (No Passcode)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newPasscodeInput}
                      onChange={(e) => setNewPasscodeInput(e.target.value)}
                      placeholder="Set new passcode..."
                      className="flex-1 px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setNewPasscodeInput(generateStrongPasscode())
                      }
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
                    >
                      Generate
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={updatingSecurity || newPasscodeInput.trim().length < 4}
                      onClick={async () => {
                        setUpdatingSecurity(true);
                        try {
                          await updateTransferPassword(
                            selectedTransfer.transferId,
                            selectedTransfer.shareId,
                            selectedTransfer.files,
                            newPasscodeInput.trim()
                          );
                          setNewPasscodeInput('');
                        } finally {
                          setUpdatingSecurity(false);
                        }
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                    >
                      Apply Passcode
                    </button>
                    {selectedTransfer.isPasswordProtected && (
                      <button
                        type="button"
                        disabled={updatingSecurity}
                        onClick={async () => {
                          setUpdatingSecurity(true);
                          try {
                            await updateTransferPassword(
                              selectedTransfer.transferId,
                              selectedTransfer.shareId,
                              selectedTransfer.files,
                              null
                            );
                          } finally {
                            setUpdatingSecurity(false);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        Remove Passcode
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Client Access Log */}
              <div className="space-y-2 pt-4 border-t border-slate-200">
                <h3 className="text-xs font-semibold text-slate-500 tracking-wide">
                  Client Access Log ({selectedTransferEvents.length})
                </h3>
                {selectedTransferEvents.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No client activity recorded for this link yet.
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                    {selectedTransferEvents.slice(0, 20).map((ev) => {
                      const ts =
                        (
                          ev.createdAt as { toMillis?: () => number } | undefined
                        )?.toMillis?.() ?? 0;
                      return (
                        <div
                          key={ev.eventId}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-medium text-slate-900 capitalize">
                              {ev.eventType}
                            </span>
                            {ev.fileName && (
                              <span className="text-slate-600">
                                {' '}
                                · {ev.fileName}
                              </span>
                            )}
                            <p className="text-[11px] text-slate-500">
                              {ev.deviceLabel}
                            </p>
                          </div>
                          <span className="font-mono text-[11px] text-slate-500 shrink-0">
                            {ts ? formatDateTime(ts) : 'Just now'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Destructive Delete */}
              <div className="pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(selectedTransfer)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete Transfer &amp; Remove Files from Google Drive
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <NewTransferModal
        open={showNewModal}
        ownerId={user.uid}
        senderName={user.displayName || 'EMP Engineering'}
        senderEmail={user.email || ''}
        branding={branding}
        customTemplates={customTemplates}
        onClose={() => setShowNewModal(false)}
        onCreated={() => {
          setShowNewModal(false);
        }}
        onNeedReauth={onNeedReauth}
      />

      <EmailSendModal
        transfer={emailModalTransfer}
        templates={customTemplates}
        branding={branding}
        onClose={() => setEmailModalTransfer(null)}
        onSendEmail={handleSendEmail}
      />

      <NotificationsDrawer
        open={showNotifications}
        onClose={() => setShowNotifications(false)}
        events={events}
        transfers={transfers}
        onMarkEventRead={(shareId, eventId) =>
          void markAccessEventRead(shareId, eventId)
        }
        onMarkAllRead={() => void markAllAccessEventsRead(events)}
        onSelectTransfer={(t) => {
          setActiveTab('transfers');
          setSelectedTransfer(t);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Transfer & Google Drive Files?"
        description="This will permanently delete the portal link and move the associated files out of your Google Drive transfer folder. This action cannot be undone."
        details={
          deleteTarget
            ? deleteTarget.files.map(
                (f) => `${f.name} (${formatBytes(f.size)})`
              )
            : []
        }
        confirmLabel="Delete Files & Link"
        variant="danger"
        busy={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
