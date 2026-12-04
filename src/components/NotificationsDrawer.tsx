import React from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  Clock,
  Download,
  ExternalLink,
  Eye,
  KeyRound,
  X,
} from 'lucide-react';
import {
  AccessEventRecord,
  formatDateTime,
  getEffectiveTransferState,
  TransferRecord,
} from '../types/transfer';

interface NotificationsDrawerProps {
  open: boolean;
  onClose: () => void;
  events: AccessEventRecord[];
  transfers: TransferRecord[];
  onMarkEventRead: (shareId: string, eventId: string) => void;
  onMarkAllRead: () => void;
  onSelectTransfer: (transfer: TransferRecord) => void;
}

function eventIcon(type: AccessEventRecord['eventType']) {
  switch (type) {
    case 'downloaded':
      return <Download className="w-4 h-4 text-emerald-700" />;
    case 'previewed':
      return <Eye className="w-4 h-4 text-orange-600" />;
    case 'unlocked':
      return <KeyRound className="w-4 h-4 text-slate-700" />;
    default:
      return <ExternalLink className="w-4 h-4 text-slate-600" />;
  }
}

function eventActionText(ev: AccessEventRecord): string {
  switch (ev.eventType) {
    case 'downloaded':
      return ev.fileName ? `Downloaded "${ev.fileName}"` : 'Downloaded package file';
    case 'previewed':
      return ev.fileName ? `Previewed "${ev.fileName}"` : 'Previewed file in portal';
    case 'unlocked':
      return 'Unlocked password-protected portal';
    default:
      return 'Opened transfer portal';
  }
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  open,
  onClose,
  events,
  transfers,
  onMarkEventRead,
  onMarkAllRead,
  onSelectTransfer,
}) => {
  if (!open) return null;

  const nowMs = Date.now();
  const expiryAlerts = transfers.filter((t) => {
    const state = getEffectiveTransferState(t, nowMs);
    return state === 'expiring_soon' || state === 'expired';
  });

  const unreadCount = events.filter((e) => !e.isRead).length;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Notifications and expiry alerts"
    >
      <div className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <Bell className="w-4 h-4 text-orange-600" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Activity &amp; Expiry Alerts
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
          {/* Link Expiry Alerts Section */}
          <section className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-slate-500 tracking-wide">
                Link Expiry Alerts ({expiryAlerts.length})
              </h3>
            </div>

            {expiryAlerts.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                All active transfer links have more than 48 hours remaining.
              </p>
            ) : (
              <div className="space-y-2.5">
                {expiryAlerts.map((t) => {
                  const state = getEffectiveTransferState(t, nowMs);
                  const isExpired = state === 'expired';
                  return (
                    <button
                      key={t.transferId}
                      type="button"
                      onClick={() => {
                        onSelectTransfer(t);
                        onClose();
                      }}
                      className="w-full text-left p-3.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-slate-50/70 transition-colors cursor-pointer"
                    >
                      <div className="flex items-start gap-3">
                        {isExpired ? (
                          <AlertTriangle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                        ) : (
                          <Clock className="w-4 h-4 text-orange-600 mt-0.5 shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {t.title}
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            {isExpired ? 'Expired' : 'Expiring soon'} ·{' '}
                            <span className="font-mono">
                              {formatDateTime(t.expiresAtMs)}
                            </span>
                          </p>
                          <p className="text-xs text-slate-500 mt-1 truncate">
                            Client: {t.recipientEmail || t.recipientName || 'Direct Link'}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Real-Time Client Access Events */}
          <section className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold text-slate-500 tracking-wide">
                Real-Time File Access ({events.length})
              </h3>
            </div>

            {events.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                When clients open a link, unlock a passcode, preview a panel datasheet or schematic, or download files, events appear here immediately.
              </p>
            ) : (
              <div className="space-y-2">
                {events.slice(0, 40).map((ev) => {
                  const tsMs =
                    (ev.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ??
                    0;
                  const matchingTransfer = transfers.find(
                    (t) => t.shareId === ev.shareId
                  );
                  return (
                    <div
                      key={ev.eventId}
                      className={`p-3.5 rounded-lg border transition-colors ${
                        ev.isRead
                          ? 'bg-white border-slate-200'
                          : 'bg-orange-50/60 border-orange-200'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 shrink-0">{eventIcon(ev.eventType)}</div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-medium text-slate-900 truncate">
                              {ev.transferTitle}
                            </p>
                            {!ev.isRead && (
                              <button
                                type="button"
                                onClick={() => onMarkEventRead(ev.shareId, ev.eventId)}
                                className="text-[11px] font-medium text-orange-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                          <p className="text-xs text-slate-700 mt-0.5">
                            {eventActionText(ev)}
                          </p>
                          <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1.5">
                            <span>{ev.deviceLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">
                              {tsMs ? formatDateTime(tsMs) : 'Just now'}
                            </span>
                            {matchingTransfer && (
                              <>
                                <span aria-hidden="true">·</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectTransfer(matchingTransfer);
                                    onClose();
                                  }}
                                  className="text-slate-800 hover:underline font-medium cursor-pointer"
                                >
                                  Inspect
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
