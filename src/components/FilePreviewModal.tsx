import React from 'react';
import { Download, ExternalLink, FileText, X } from 'lucide-react';
import { formatBytes, TransferFileItem } from '../types/transfer';

interface FilePreviewModalProps {
  file: TransferFileItem | null;
  accentColor: string;
  onClose: () => void;
  onDownload: (file: TransferFileItem) => void;
}

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({
  file,
  accentColor,
  onClose,
  onDownload,
}) => {
  if (!file) return null;

  const isPreviewable =
    file.previewUrl.startsWith('https://drive.google.com/') &&
    !file.mimeType.includes('zip') &&
    !file.mimeType.includes('x-rar') &&
    !file.mimeType.includes('x-7z');

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${file.name}`}
    >
      <div className="w-full max-w-5xl h-[88vh] bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <FileText className="w-5 h-5 text-slate-600 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 truncate">
                {file.name}
              </h2>
              <p className="text-xs text-slate-500 font-mono truncate">
                {formatBytes(file.size)} · {file.mimeType}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={file.previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open in Drive
            </a>
            <button
              type="button"
              onClick={() => onDownload(file)}
              style={{ backgroundColor: accentColor }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white rounded-lg hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download File
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-slate-100 relative overflow-hidden">
          {isPreviewable ? (
            <iframe
              src={file.previewUrl}
              title={`Preview of ${file.name}`}
              className="w-full h-full border-0 bg-white"
              allow="autoplay"
            />
          ) : (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center">
              <div className="w-16 h-16 rounded-xl bg-white border border-slate-200 flex items-center justify-center mb-4">
                <FileText className="w-8 h-8 text-slate-500" />
              </div>
              <h3 className="font-display text-base font-semibold text-slate-900 mb-1.5">
                Archive or CAD Binary File
              </h3>
              <p className="text-sm text-slate-600 max-w-md mb-6">
                This file format ({file.mimeType}) cannot be rendered directly inside the browser frame. Download the file directly to inspect it locally.
              </p>
              <button
                type="button"
                onClick={() => onDownload(file)}
                style={{ backgroundColor: accentColor }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-lg hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download {file.name}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
