import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileArchive,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  Lock,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { decryptFilesPayload } from '../lib/crypto';
import { getPortalShare, logPortalAccessEvent } from '../lib/transfersService';
import {
  CATEGORY_LABELS,
  DEFAULT_BRANDING,
  EMP_LOGO_PATH,
  EMP_WEBSITE_LABEL,
  EMP_WEBSITE_URL,
  formatBytes,
  formatDateTime,
  PortalShareRecord,
  TransferFileItem,
} from '../types/transfer';
import { FilePreviewModal } from './FilePreviewModal';

interface ClientPortalViewProps {
  shareId: string;
  isAdminPreview?: boolean;
  onExitPreview?: () => void;
}

function getFileIcon(mime: string, name: string) {
  const lower = name.toLowerCase();
  if (mime.startsWith('image/') || /\.(png|jpg|jpeg|webp|svg)$/i.test(lower)) {
    return <FileImage className="w-5 h-5 text-slate-600 shrink-0" />;
  }
  if (mime.includes('spreadsheet') || mime.includes('excel') || /\.(xlsx|xls|csv)$/i.test(lower)) {
    return <FileSpreadsheet className="w-5 h-5 text-emerald-700 shrink-0" />;
  }
  if (mime.includes('zip') || /\.(zip|rar|7z|tar)$/i.test(lower)) {
    return <FileArchive className="w-5 h-5 text-orange-600 shrink-0" />;
  }
  if (/\.(dwg|dxf|step|stp|iges|igs)$/i.test(lower)) {
    return <FileCode2 className="w-5 h-5 text-slate-700 shrink-0" />;
  }
  return <FileText className="w-5 h-5 text-slate-600 shrink-0" />;
}

export const ClientPortalView: React.FC<ClientPortalViewProps> = ({
  shareId,
  isAdminPreview = false,
  onExitPreview,
}) => {
  const [share, setShare] = useState<PortalShareRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [unlockedFiles, setUnlockedFiles] = useState<TransferFileItem[]>([]);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  const [previewFile, setPreviewFile] = useState<TransferFileItem | null>(null);
  const [bannerImgFailed, setBannerImgFailed] = useState(false);
  const [emblemImgFailed, setEmblemImgFailed] = useState(false);
  const [downloadedIds, setDownloadedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);

    getPortalShare(shareId)
      .then((data) => {
        if (!active) return;
        setShare(data);
        if (data && !data.isPasswordProtected) {
          setUnlockedFiles(data.files || []);
        } else {
          setUnlockedFiles([]);
        }
        if (
          data &&
          data.status === 'active' &&
          data.expiresAtMs > Date.now() &&
          !isAdminPreview
        ) {
          void logPortalAccessEvent(
            data.shareId,
            data.ownerId,
            data.title,
            'opened',
            ''
          );
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : 'Unable to load transfer portal.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [shareId, isAdminPreview]);

  const branding = share?.branding || DEFAULT_BRANDING;
  const accentColor = branding.accentColor || '#EA580C';

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!share || !passcodeInput.trim()) return;
    setUnlocking(true);
    setUnlockError(null);
    try {
      const decrypted = await decryptFilesPayload(
        share.encryptedFilesPayload,
        share.passwordSalt,
        passcodeInput.trim()
      );
      setUnlockedFiles(decrypted);
      if (!isAdminPreview) {
        void logPortalAccessEvent(
          share.shareId,
          share.ownerId,
          share.title,
          'unlocked',
          ''
        );
      }
    } catch (err) {
      setUnlockError(
        err instanceof Error ? err.message : 'Incorrect access passcode.'
      );
    } finally {
      setUnlocking(false);
    }
  };

  const triggerDownload = (file: TransferFileItem) => {
    if (!share) return;
    setDownloadedIds((prev) => ({ ...prev, [file.driveFileId]: true }));
    if (!isAdminPreview) {
      void logPortalAccessEvent(
        share.shareId,
        share.ownerId,
        share.title,
        'downloaded',
        file.name
      );
    }
    const anchor = document.createElement('a');
    anchor.href = file.downloadUrl;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.download = file.name;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const handlePreview = (file: TransferFileItem) => {
    if (!share) return;
    setPreviewFile(file);
    if (!isAdminPreview) {
      void logPortalAccessEvent(
        share.shareId,
        share.ownerId,
        share.title,
        'previewed',
        file.name
      );
    }
  };

  const handleDownloadAll = () => {
    unlockedFiles.forEach((file, index) => {
      setTimeout(() => {
        triggerDownload(file);
      }, index * 450);
    });
  };

  const isExpired = Boolean(share && share.expiresAtMs <= Date.now());
  const isRevoked = Boolean(share && share.status === 'revoked');
  const needsUnlock = Boolean(
    share &&
      share.isPasswordProtected &&
      unlockedFiles.length === 0 &&
      !isExpired &&
      !isRevoked
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Three-Zone Portal Top Bar */}
      <header className="w-full bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            {!emblemImgFailed ? (
              <img
                src={EMP_LOGO_PATH}
                alt={branding.companyName}
                referrerPolicy="no-referrer"
                onError={() => setEmblemImgFailed(true)}
                className="h-10 w-auto object-contain shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-lg bg-orange-600 text-white flex items-center justify-center font-display font-bold text-xs shrink-0">
                EMP
              </div>
            )}
            <span className="font-display text-sm sm:text-base font-bold text-slate-900 truncate whitespace-nowrap">
              {branding.companyName}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-3 text-xs text-slate-500 whitespace-nowrap shrink-0">
            <a
              href={EMP_WEBSITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono font-medium text-orange-700 hover:underline"
            >
              {EMP_WEBSITE_LABEL}
            </a>
            <span aria-hidden="true">·</span>
            <span>{branding.supportContact}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdminPreview && onExitPreview ? (
              <button
                type="button"
                onClick={onExitPreview}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Dashboard
              </button>
            ) : unlockedFiles.length > 1 && !isExpired && !isRevoked ? (
              <button
                type="button"
                onClick={handleDownloadAll}
                style={{ backgroundColor: accentColor }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download All ({unlockedFiles.length})
              </button>
            ) : (
              <span className="text-xs font-mono text-slate-500 whitespace-nowrap shrink-0">
                Verified Transfer
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {loading && (
          <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4 animate-pulse">
            <div className="h-6 bg-slate-200 rounded w-1/3" />
            <div className="h-4 bg-slate-100 rounded w-2/3" />
            <div className="h-20 bg-slate-100 rounded w-full mt-4" />
          </div>
        )}

        {!loading && (loadError || !share) && (
          <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-12 text-center max-w-xl mx-auto">
            <AlertTriangle className="w-10 h-10 text-orange-600 mx-auto mb-4" />
            <h1 className="font-display text-xl font-bold text-slate-900 mb-2">
              Transfer Link Unavailable
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {loadError ||
                'This file transfer link could not be found or may have been permanently deleted by Electro Metal Pressings (Pvt) Ltd.'}
            </p>
          </div>
        )}

        {!loading && share && (
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {/* Branded Banner */}
            {branding.showBanner ? (
              <div className="relative h-40 sm:h-48 bg-slate-900 overflow-hidden">
                {!bannerImgFailed && (
                  <img
                    src="/src/assets/images/emp_panel_banner_1796383915644.jpg"
                    alt="Electro Metal Pressings electrical panel boards and switchgear"
                    referrerPolicy="no-referrer"
                    onError={() => setBannerImgFailed(true)}
                    className="w-full h-full object-cover opacity-80"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/25" />
                <div
                  className="absolute bottom-0 inset-x-0 h-1.5"
                  style={{ backgroundColor: accentColor }}
                />
                <div className="absolute bottom-5 left-6 right-6 text-white">
                  <p className="text-xs text-orange-300 font-medium mb-1">
                    {branding.tagline}
                  </p>
                  <h1
                    className="font-display text-xl sm:text-2xl font-bold leading-snug"
                    style={{ textWrap: 'balance' }}
                  >
                    {branding.welcomeHeadline}
                  </h1>
                </div>
              </div>
            ) : (
              <div
                className="px-6 py-6 bg-slate-900 text-white border-b-4"
                style={{ borderBottomColor: accentColor }}
              >
                <p className="text-xs text-slate-300 mb-1">{branding.tagline}</p>
                <h1 className="font-display text-xl sm:text-2xl font-bold">
                  {branding.welcomeHeadline}
                </h1>
              </div>
            )}

            {/* Transfer Summary Strip */}
            <div className="p-6 sm:p-8 border-b border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{CATEGORY_LABELS[share.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">
                      {share.fileCount} file{share.fileCount > 1 ? 's' : ''}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">
                      {formatBytes(share.totalSizeBytes)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Prepared by {share.senderDisplayName}</span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    {share.title}
                  </h2>
                </div>

                <div className="text-xs text-slate-600 flex items-center gap-2 shrink-0">
                  <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                  <span className="font-mono">
                    {isExpired
                      ? `Expired ${formatDateTime(share.expiresAtMs)}`
                      : `Expires ${formatDateTime(share.expiresAtMs)}`}
                  </span>
                </div>
              </div>

              {share.message && (
                <p className="mt-4 text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-4 whitespace-pre-line">
                  {share.message}
                </p>
              )}
            </div>

            {/* State: Revoked or Expired */}
            {(isRevoked || isExpired) && (
              <div className="p-8 sm:p-12 text-center">
                <AlertTriangle className="w-10 h-10 text-red-600 mx-auto mb-3" />
                <h3 className="font-display text-lg font-semibold text-slate-900 mb-1.5">
                  {isRevoked
                    ? 'Transfer Access Revoked'
                    : 'This Transfer Link Has Expired'}
                </h3>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  {isRevoked
                    ? 'The sender at Electro Metal Pressings (Pvt) Ltd has deactivated access to these files.'
                    : 'For security compliance, download links expire automatically. Please contact our team to request an updated link.'}
                </p>
                <p className="text-xs text-slate-500 mt-4">
                  Contact: {branding.supportContact}
                </p>
              </div>
            )}

            {/* State: Password Protected Lock Gate */}
            {needsUnlock && (
              <div className="p-6 sm:p-10 max-w-md mx-auto">
                <div className="text-center mb-6">
                  <div className="w-12 h-12 rounded-xl bg-orange-50 border border-orange-200 text-orange-700 flex items-center justify-center mx-auto mb-3">
                    <Lock className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    Passcode Required
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Enter the access passcode provided by Electro Metal Pressings (Pvt) Ltd to decrypt and preview these panel documents.
                  </p>
                </div>

                <form onSubmit={handleUnlock} className="space-y-4">
                  {unlockError && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                      {unlockError}
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Access Passcode
                    </label>
                    <input
                      type="password"
                      required
                      autoFocus
                      value={passcodeInput}
                      onChange={(e) => setPasscodeInput(e.target.value)}
                      placeholder="Enter passcode (e.g. EMP-XXXX-XXXX)"
                      className="w-full px-4 py-3 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={unlocking || !passcodeInput.trim()}
                    style={{ backgroundColor: accentColor }}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white rounded-lg hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60"
                  >
                    <Unlock className="w-4 h-4" />
                    {unlocking ? 'Decrypting Files...' : 'Unlock Documents'}
                  </button>
                </form>
              </div>
            )}

            {/* State: Files Ready for Preview & Download */}
            {!isRevoked && !isExpired && !needsUnlock && (
              <div className="p-6 sm:p-8 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>
                      Preview any file before downloading · Google Drive Verified
                    </span>
                  </div>
                  {unlockedFiles.length > 1 && (
                    <button
                      type="button"
                      onClick={handleDownloadAll}
                      style={{ backgroundColor: accentColor }}
                      className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      Download All Files ({unlockedFiles.length})
                    </button>
                  )}
                </div>

                <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
                  {unlockedFiles.map((file) => {
                    const wasDownloaded = Boolean(downloadedIds[file.driveFileId]);
                    return (
                      <div
                        key={file.driveFileId}
                        className="p-4 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          {getFileIcon(file.mimeType, file.name)}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {file.name}
                            </p>
                            <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                              <span className="font-mono">
                                {formatBytes(file.size)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[220px]">
                                {file.mimeType}
                              </span>
                              {wasDownloaded && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Downloaded
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handlePreview(file)}
                            className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => triggerDownload(file)}
                            style={{ backgroundColor: accentColor }}
                            className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                            Download
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Portal Footer */}
            <div className="px-6 sm:px-8 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                {branding.footerNote} ·{' '}
                <a
                  href={EMP_WEBSITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-orange-700 hover:underline font-medium"
                >
                  {EMP_WEBSITE_LABEL}
                </a>
              </span>
              <span className="whitespace-nowrap shrink-0">
                Support: {branding.supportContact}
              </span>
            </div>
          </div>
        )}
      </main>

      <FilePreviewModal
        file={previewFile}
        accentColor={accentColor}
        onClose={() => setPreviewFile(null)}
        onDownload={triggerDownload}
      />
    </div>
  );
};
