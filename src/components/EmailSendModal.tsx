import React, { useEffect, useState } from 'react';
import { Mail, Send, X } from 'lucide-react';
import {
  buildPortalShareUrl,
  BUILT_IN_EMAIL_TEMPLATES,
  EmailTemplateRecord,
  formatBytes,
  formatDateShort,
  PortalBranding,
  TransferRecord,
  VALIDATION_LIMITS,
} from '../types/transfer';
import { ConfirmDialog } from './ConfirmDialog';

interface EmailSendModalProps {
  transfer: TransferRecord | null;
  templates: EmailTemplateRecord[];
  branding: PortalBranding;
  onClose: () => void;
  onSendEmail: (params: {
    transfer: TransferRecord;
    toEmail: string;
    toName: string;
    subject: string;
    body: string;
  }) => Promise<void>;
}

export function interpolateTemplate(
  raw: string,
  vars: Record<string, string>
): string {
  let result = raw;
  for (const [key, val] of Object.entries(vars)) {
    result = result.split(`{{${key}}}`).join(val);
  }
  return result;
}

export const EmailSendModal: React.FC<EmailSendModalProps> = ({
  transfer,
  templates,
  branding,
  onClose,
  onSendEmail,
}) => {
  const allTemplates = [
    ...templates,
    ...BUILT_IN_EMAIL_TEMPLATES.map((t) => ({ ...t, ownerId: 'builtin' })),
  ];

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    BUILT_IN_EMAIL_TEMPLATES[0].templateId
  );
  const [toEmail, setToEmail] = useState('');
  const [toName, setToName] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!transfer) return;
    setToEmail(transfer.recipientEmail || '');
    setToName(transfer.recipientName || '');

    const matching =
      allTemplates.find((t) => t.category === transfer.category) ||
      allTemplates[0];
    setSelectedTemplateId(matching.templateId);

    const vars = {
      client_name: transfer.recipientName || 'Valued Client',
      transfer_title: transfer.title,
      download_link: buildPortalShareUrl(transfer.shareId),
      expiry_date: formatDateShort(transfer.expiresAtMs),
      file_summary: `${transfer.fileCount} file${transfer.fileCount > 1 ? 's' : ''} (${formatBytes(transfer.totalSizeBytes)})`,
      sender_name: transfer.senderName || branding.companyName,
      security_note: transfer.isPasswordProtected
        ? 'Security Note: This link is passcode protected. Please use the passcode shared with you separately.'
        : 'You may preview all files online prior to downloading.',
    };

    setSubject(interpolateTemplate(matching.subject, vars));
    setBody(interpolateTemplate(matching.body, vars));
    setErrorMsg(null);
  }, [transfer]);

  if (!transfer) return null;

  const applyTemplate = (tplId: string) => {
    setSelectedTemplateId(tplId);
    const tpl = allTemplates.find((t) => t.templateId === tplId);
    if (!tpl) return;
    const vars = {
      client_name: toName || transfer.recipientName || 'Valued Client',
      transfer_title: transfer.title,
      download_link: buildPortalShareUrl(transfer.shareId),
      expiry_date: formatDateShort(transfer.expiresAtMs),
      file_summary: `${transfer.fileCount} file${transfer.fileCount > 1 ? 's' : ''} (${formatBytes(transfer.totalSizeBytes)})`,
      sender_name: transfer.senderName || branding.companyName,
      security_note: transfer.isPasswordProtected
        ? 'Security Note: This link is passcode protected. Please use the passcode shared with you separately.'
        : 'You may preview all files online prior to downloading.',
    };
    setSubject(interpolateTemplate(tpl.subject, vars));
    setBody(interpolateTemplate(tpl.body, vars));
  };

  const handleConfirmSend = async () => {
    setSending(true);
    setErrorMsg(null);
    try {
      await onSendEmail({
        transfer,
        toEmail: toEmail.trim(),
        toName: toName.trim(),
        subject: subject.trim(),
        body,
      });
      setShowConfirm(false);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send email.');
      setShowConfirm(false);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Send transfer link via Gmail"
      >
        <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
            <div className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-orange-600" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                Send Transfer Link via Gmail
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close email composer"
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 overflow-y-auto space-y-4">
            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed break-words">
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

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Client Email Address
                </label>
                <input
                  type="email"
                  required
                  maxLength={VALIDATION_LIMITS.emailMax}
                  value={toEmail}
                  onChange={(e) => setToEmail(e.target.value)}
                  placeholder="client@company.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Client Contact Name
                </label>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.nameMax}
                  value={toName}
                  onChange={(e) => setToName(e.target.value)}
                  placeholder="Procurement / Engineering Lead"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Email Template
              </label>
              <select
                value={selectedTemplateId}
                onChange={(e) => applyTemplate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
              >
                {allTemplates.map((tpl) => (
                  <option key={tpl.templateId} value={tpl.templateId}>
                    {tpl.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Subject
              </label>
              <input
                type="text"
                required
                maxLength={VALIDATION_LIMITS.emailSubjectMax}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Message Body
              </label>
              <textarea
                rows={9}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!toEmail.trim() || !subject.trim()}
              onClick={() => setShowConfirm(true)}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-orange-600 rounded-lg hover:bg-orange-700 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              Review &amp; Send Email
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={showConfirm}
        title="Confirm Gmail Dispatch"
        description="This will send a branded Electro Metal Pressings transfer email from your connected Gmail account."
        details={[
          `To: ${toName ? `${toName} <${toEmail}>` : toEmail}`,
          `Subject: ${subject}`,
          `Portal: ${buildPortalShareUrl(transfer.shareId)}`,
        ]}
        confirmLabel="Send Email Now"
        busy={sending}
        onConfirm={handleConfirmSend}
        onCancel={() => setShowConfirm(false)}
      />
    </>
  );
};
