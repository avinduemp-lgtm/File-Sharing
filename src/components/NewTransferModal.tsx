import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  FileUp,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { generateStrongPasscode } from '../lib/crypto';
import { getAccessToken } from '../lib/firebase';
import {
  ensureEmpFolder,
  sendTransferEmailViaGmail,
  uploadFileToDriveResumable,
} from '../lib/googleWorkspace';
import { createTransferPackage } from '../lib/transfersService';
import {
  buildPortalShareUrl,
  BUILT_IN_EMAIL_TEMPLATES,
  CATEGORY_LABELS,
  EmailTemplateRecord,
  formatBytes,
  formatDateShort,
  PortalBranding,
  TransferCategory,
  TransferFileItem,
  VALIDATION_LIMITS,
} from '../types/transfer';
import { ConfirmDialog } from './ConfirmDialog';
import { interpolateTemplate } from './EmailSendModal';

interface NewTransferModalProps {
  open: boolean;
  ownerId: string;
  senderName: string;
  senderEmail: string;
  branding: PortalBranding;
  customTemplates: EmailTemplateRecord[];
  onClose: () => void;
  onCreated: (result: { transferId: string; shareId: string }) => void;
  onNeedReauth: () => void;
}

interface UploadProgressItem {
  name: string;
  size: number;
  loaded: number;
  status: 'queued' | 'uploading' | 'done' | 'error';
}

export const NewTransferModal: React.FC<NewTransferModalProps> = ({
  open,
  ownerId,
  senderName,
  senderEmail,
  branding,
  customTemplates,
  onClose,
  onCreated,
  onNeedReauth,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TransferCategory>('datasheet');
  const [message, setMessage] = useState('');
  const [expiryDays, setExpiryDays] = useState<number>(7);

  const [requirePasscode, setRequirePasscode] = useState(true);
  const [passcode, setPasscode] = useState(() => generateStrongPasscode());
  const [copiedPasscode, setCopiedPasscode] = useState(false);

  const [sendEmailNow, setSendEmailNow] = useState(true);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientName, setRecipientName] = useState('');

  const allTemplates = useMemo(
    () => [
      ...customTemplates,
      ...BUILT_IN_EMAIL_TEMPLATES.map((t) => ({ ...t, ownerId: 'builtin' })),
    ],
    [customTemplates]
  );

  const [templateId, setTemplateId] = useState(
    BUILT_IN_EMAIL_TEMPLATES[0].templateId
  );
  const [emailSubject, setEmailSubject] = useState(
    BUILT_IN_EMAIL_TEMPLATES[0].subject
  );
  const [emailBody, setEmailBody] = useState(BUILT_IN_EMAIL_TEMPLATES[0].body);

  const [showSendConfirm, setShowSendConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgressItem[]>(
    []
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const totalBytes = selectedFiles.reduce((sum, f) => sum + f.size, 0);

  const handleFilesAdded = (fileList: FileList | null) => {
    if (!fileList) return;
    const incoming = Array.from(fileList);
    setSelectedFiles((prev) => {
      const merged = [...prev, ...incoming].slice(
        0,
        VALIDATION_LIMITS.maxFilesPerTransfer
      );
      if (!title && merged.length > 0) {
        const baseName = merged[0].name.replace(/\.[^.]+$/, '');
        setTitle(
          merged.length === 1
            ? baseName
            : `${baseName} + ${merged.length - 1} files`
        );
      }
      return merged;
    });
  };

  const removeFileAt = (idx: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleTemplateSelect = (nextId: string) => {
    setTemplateId(nextId);
    const tpl = allTemplates.find((t) => t.templateId === nextId);
    if (tpl) {
      setEmailSubject(tpl.subject);
      setEmailBody(tpl.body);
    }
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (selectedFiles.length === 0) {
      setErrorMsg(
        'Please attach at least one panel datasheet, catalog, GA drawing, or document.'
      );
      return;
    }
    if (!title.trim()) {
      setErrorMsg('Please provide a title for this transfer package.');
      return;
    }
    if (requirePasscode && passcode.trim().length < 4) {
      setErrorMsg('Passcode must be at least 4 characters long.');
      return;
    }
    if (sendEmailNow && !recipientEmail.trim()) {
      setErrorMsg('Please enter the client email address to send via Gmail.');
      return;
    }

    if (sendEmailNow) {
      setShowSendConfirm(true);
    } else {
      void executeTransfer();
    }
  };

  const executeTransfer = async () => {
    setShowSendConfirm(false);
    const token = getAccessToken();
    if (!token) {
      onNeedReauth();
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    setUploadProgress(
      selectedFiles.map((f) => ({
        name: f.name,
        size: f.size,
        loaded: 0,
        status: 'queued',
      }))
    );

    try {
      const folderId = await ensureEmpFolder(token);
      const uploadedItems: TransferFileItem[] = [];

      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        setUploadProgress((prev) =>
          prev.map((item, idx) =>
            idx === i ? { ...item, status: 'uploading' } : item
          )
        );

        const driveItem = await uploadFileToDriveResumable(
          token,
          file,
          folderId,
          (loaded) => {
            setUploadProgress((prev) =>
              prev.map((item, idx) =>
                idx === i ? { ...item, loaded } : item
              )
            );
          }
        );

        uploadedItems.push(driveItem);
        setUploadProgress((prev) =>
          prev.map((item, idx) =>
            idx === i ? { ...item, loaded: file.size, status: 'done' } : item
          )
        );
      }

      const expiresAtMs = Date.now() + expiryDays * 24 * 60 * 60 * 1000;
      const fileSummary = `${uploadedItems.length} file${uploadedItems.length > 1 ? 's' : ''} (${formatBytes(totalBytes)})`;

      const created = await createTransferPackage({
        ownerId,
        senderName,
        senderEmail,
        recipientName: recipientName.trim(),
        recipientEmail: recipientEmail.trim(),
        title: title.trim(),
        category,
        message: message.trim(),
        password: requirePasscode ? passcode.trim() : undefined,
        expiresAtMs,
        files: uploadedItems,
        branding,
        emailSent: false,
        emailSubject: '',
        emailSentAtMs: 0,
      });

      if (sendEmailNow && recipientEmail.trim()) {
        const portalUrl = buildPortalShareUrl(created.shareId);
        const expiryDateText = formatDateShort(expiresAtMs);
        const vars = {
          client_name: recipientName.trim() || 'Valued Client',
          transfer_title: title.trim(),
          download_link: portalUrl,
          expiry_date: expiryDateText,
          file_summary: fileSummary,
          sender_name: senderName || branding.companyName,
          security_note: requirePasscode
            ? 'Security Note: This transfer is passcode protected. Please use the passcode provided separately.'
            : 'You can preview all documents online before downloading.',
        };

        const renderedSubject = interpolateTemplate(emailSubject, vars);
        const renderedBody = interpolateTemplate(emailBody, vars);

        await sendTransferEmailViaGmail(token, {
          toEmail: recipientEmail.trim(),
          toName: recipientName.trim(),
          subject: renderedSubject,
          plainBody: renderedBody,
          transferTitle: title.trim(),
          portalUrl,
          fileSummary,
          expiryDateText,
          isPasswordProtected: requirePasscode,
          accentColor: branding.accentColor,
          companyName: branding.companyName,
          senderName: senderName || branding.companyName,
        });

        const { recordEmailSent } = await import('../lib/transfersService');
        await recordEmailSent(created.transferId, renderedSubject);
      }

      // Reset form cleanly
      setSelectedFiles([]);
      setTitle('');
      setMessage('');
      setRecipientEmail('');
      setRecipientName('');
      setPasscode(generateStrongPasscode());
      setUploadProgress([]);
      onCreated(created);
      onClose();
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_EXPIRED') {
        onNeedReauth();
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Upload or transfer creation failed.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-label="New file transfer"
      >
        <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Create Secure File Transfer
              </h2>
              <p className="text-xs text-slate-500">
                Uploads directly to Google Drive — ideal for packages exceeding 25 MB email attachment limits.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              aria-label="Close transfer builder"
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form
            onSubmit={handleSubmitForm}
            className="flex-1 overflow-y-auto p-6 space-y-6"
          >
            {errorMsg && (
              <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed break-words">
                {errorMsg.split(/(https:\/\/[^\s]+)/g).map((part, idx) =>
                  part.startsWith('https://') ? (
                    <a
                      key={idx}
                      href={part}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-semibold text-red-900 hover:text-red-700"
                    >
                      {part}
                    </a>
                  ) : (
                    <span key={idx}>{part}</span>
                  )
                )}
              </div>
            )}

            {/* File Dropzone */}
            <div>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  handleFilesAdded(e.dataTransfer.files);
                }}
                onClick={() => !isSubmitting && fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-6 text-center transition-colors cursor-pointer ${
                  dragOver
                    ? 'border-orange-600 bg-orange-50/60'
                    : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFilesAdded(e.target.files)}
                />
                <UploadCloud className="w-8 h-8 text-orange-600 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-900">
                  Drop panel datasheets, LV switchboard catalogs, GA drawings, or FAT PDFs here
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Or click to browse · Up to {VALIDATION_LIMITS.maxFilesPerTransfer} files per package · Resumable Drive Upload
                </p>
              </div>

              {selectedFiles.length > 0 && (
                <div className="mt-3 border border-slate-200 rounded-xl divide-y divide-slate-200">
                  <div className="px-4 py-2.5 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
                    <span className="font-medium">
                      {selectedFiles.length} file
                      {selectedFiles.length > 1 ? 's' : ''} queued ·{' '}
                      <span className="font-mono text-slate-900">
                        {formatBytes(totalBytes)}
                      </span>
                    </span>
                    {totalBytes > 25 * 1024 * 1024 && (
                      <span className="text-orange-700 font-medium">
                        Exceeds 25 MB mail limit — routed via Google Drive
                      </span>
                    )}
                  </div>
                  <div className="max-h-44 overflow-y-auto divide-y divide-slate-100">
                    {selectedFiles.map((file, idx) => {
                      const prog = uploadProgress[idx];
                      const pct =
                        prog && file.size > 0
                          ? Math.min(
                              100,
                              Math.round((prog.loaded / file.size) * 100)
                            )
                          : 0;
                      return (
                        <div
                          key={`${file.name}-${idx}`}
                          className="px-4 py-2.5 flex items-center justify-between gap-4"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <FileUp className="w-4 h-4 text-slate-500 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-medium text-slate-900 truncate">
                                {file.name}
                              </p>
                              <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono">
                                <span>{formatBytes(file.size)}</span>
                                {prog && (
                                  <span>
                                    · {prog.status === 'done' ? 'Uploaded' : `${pct}%`}
                                  </span>
                                )}
                              </div>
                              {prog && prog.status === 'uploading' && (
                                <div className="mt-1.5 h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-orange-600 transition-all duration-150"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                          {!isSubmitting ? (
                            <button
                              type="button"
                              onClick={() => removeFileAt(idx)}
                              aria-label={`Remove ${file.name}`}
                              className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          ) : prog?.status === 'done' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Package Metadata + Security */}
            <div className="grid md:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
              <div className="space-y-4">
                <h3 className="text-xs font-semibold text-slate-500 tracking-wide">
                  Package Details
                </h3>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Transfer Title
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.titleMax}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., 1600A Main LV Switchboard — GA Drawings & Datasheets"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) =>
                        setCategory(e.target.value as TransferCategory)
                      }
                      className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
                    >
                      {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Link Expiry
                    </label>
                    <select
                      value={expiryDays}
                      onChange={(e) => setExpiryDays(Number(e.target.value))}
                      className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
                    >
                      <option value={1}>24 Hours</option>
                      <option value={3}>3 Days</option>
                      <option value={7}>7 Days</option>
                      <option value={14}>14 Days</option>
                      <option value={30}>30 Days</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Portal Note for Client (optional)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={VALIDATION_LIMITS.messageMax}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Add switchboard specification notes, drawing revision numbers, or inspection instructions shown on the portal."
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
                  />
                </div>
              </div>

              {/* Security & Passcode */}
              <div className="space-y-4">
                <h3 className="text-xs font-semibold text-slate-500 tracking-wide">
                  Link Security &amp; Client Email
                </h3>

                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <Lock className="w-4 h-4 text-orange-600 shrink-0" />
                      <div>
                        <span className="block text-sm font-semibold text-slate-900">
                          Password-Protected Link
                        </span>
                        <span className="block text-xs text-slate-500">
                          AES-256 encrypts file links until client enters passcode.
                        </span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={requirePasscode}
                      onChange={(e) => setRequirePasscode(e.target.checked)}
                      className="w-4 h-4 accent-orange-600 cursor-pointer"
                    />
                  </label>

                  {requirePasscode && (
                    <div className="flex items-center gap-2 pt-1">
                      <div className="relative flex-1">
                        <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={passcode}
                          onChange={(e) => setPasscode(e.target.value)}
                          className="w-full pl-8 pr-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-orange-600"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setPasscode(generateStrongPasscode())}
                        title="Generate new passcode"
                        className="p-2 text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(passcode);
                          setCopiedPasscode(true);
                          setTimeout(() => setCopiedPasscode(false), 1800);
                        }}
                        title="Copy passcode"
                        className="px-2.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                      >
                        {copiedPasscode ? 'Copied' : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  )}
                </div>

                {/* Integrated Email Dispatch */}
                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <Mail className="w-4 h-4 text-slate-700 shrink-0" />
                      <div>
                        <span className="block text-sm font-semibold text-slate-900">
                          Send Link via Gmail Template
                        </span>
                        <span className="block text-xs text-slate-500">
                          Sends a branded email immediately after upload finishes.
                        </span>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={sendEmailNow}
                      onChange={(e) => setSendEmailNow(e.target.checked)}
                      className="w-4 h-4 accent-orange-600 cursor-pointer"
                    />
                  </label>

                  {sendEmailNow && (
                    <div className="space-y-3 pt-2 border-t border-slate-100">
                      <div className="grid sm:grid-cols-2 gap-2.5">
                        <input
                          type="email"
                          required={sendEmailNow}
                          maxLength={VALIDATION_LIMITS.emailMax}
                          value={recipientEmail}
                          onChange={(e) => setRecipientEmail(e.target.value)}
                          placeholder="Client email (required)"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-orange-600"
                        />
                        <input
                          type="text"
                          maxLength={VALIDATION_LIMITS.nameMax}
                          value={recipientName}
                          onChange={(e) => setRecipientName(e.target.value)}
                          placeholder="Client name"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-orange-600"
                        />
                      </div>

                      <select
                        value={templateId}
                        onChange={(e) => handleTemplateSelect(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-orange-600"
                      >
                        {allTemplates.map((tpl) => (
                          <option key={tpl.templateId} value={tpl.templateId}>
                            Template: {tpl.name}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        maxLength={VALIDATION_LIMITS.emailSubjectMax}
                        value={emailSubject}
                        onChange={(e) => setEmailSubject(e.target.value)}
                        placeholder="Email subject"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-orange-600"
                      />

                      <textarea
                        rows={4}
                        value={emailBody}
                        onChange={(e) => setEmailBody(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-orange-600"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </form>

          <div className="flex items-center justify-between gap-4 px-6 py-4 bg-slate-50 border-t border-slate-200">
            <span className="text-xs text-slate-500">
              {isSubmitting
                ? 'Uploading to Google Drive...'
                : `${selectedFiles.length} file(s) · ${formatBytes(totalBytes)}`}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmitting || selectedFiles.length === 0}
                onClick={handleSubmitForm}
                className="px-5 py-2 text-sm font-semibold text-white bg-orange-600 rounded-lg hover:bg-orange-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {isSubmitting
                  ? 'Uploading & Creating...'
                  : sendEmailNow
                  ? 'Upload & Send Email'
                  : 'Upload & Generate Link'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={showSendConfirm}
        title="Confirm Upload & Gmail Dispatch"
        description="Files will be uploaded to your Electro Metal Pressings Google Drive folder and a branded transfer email will be sent from your Gmail account."
        details={[
          `Package: ${title} (${selectedFiles.length} file(s), ${formatBytes(totalBytes)})`,
          `Recipient: ${recipientName ? `${recipientName} <${recipientEmail}>` : recipientEmail}`,
          `Security: ${requirePasscode ? 'Passcode Protected (AES-256)' : 'Direct Portal Link'}`,
        ]}
        confirmLabel="Upload & Send Email"
        busy={isSubmitting}
        onConfirm={() => void executeTransfer()}
        onCancel={() => setShowSendConfirm(false)}
      />
    </>
  );
};
