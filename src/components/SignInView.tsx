import React, { useState } from 'react';
import { FileCheck2, Lock, Mail, ShieldCheck } from 'lucide-react';

interface SignInViewProps {
  onSignIn: () => Promise<void>;
  isSigningIn: boolean;
  authError: string | null;
  needsTokenRefresh?: boolean;
  userEmail?: string | null;
}

export const SignInView: React.FC<SignInViewProps> = ({
  onSignIn,
  isSigningIn,
  authError,
  needsTokenRefresh = false,
  userEmail,
}) => {
  const [emblemError, setEmblemError] = useState(false);
  const [photoError, setPhotoError] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Electro Metal Pressings
          </span>
          <div className="hidden md:flex items-center gap-6 text-sm text-slate-600">
            <span className="whitespace-nowrap shrink-0">Large File Transfer</span>
            <span aria-hidden="true" className="text-slate-300">/</span>
            <span className="whitespace-nowrap shrink-0">Google Drive Storage</span>
            <span aria-hidden="true" className="text-slate-300">/</span>
            <span className="whitespace-nowrap shrink-0">Branded Client Portal</span>
          </div>
          <span className="text-xs font-mono text-slate-500 whitespace-nowrap shrink-0">
            EMP Pvt Ltd
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 lg:py-16 grid lg:grid-cols-12 gap-10 items-stretch">
        <section className="lg:col-span-6 flex flex-col justify-center">
          <div className="flex items-center gap-4 mb-6">
            {!emblemError ? (
              <img
                src="/src/assets/images/emp_company_emblem_1796380839235.jpg"
                alt="Electro Metal Pressings Pvt Ltd emblem"
                referrerPolicy="no-referrer"
                onError={() => setEmblemError(true)}
                className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-xl bg-slate-900 text-amber-500 flex items-center justify-center font-display font-bold text-lg shrink-0">
                EMP
              </div>
            )}
            <div>
              <p className="text-xs font-medium text-amber-800 tracking-wide">
                Electro Metal Pressings Pvt Ltd
              </p>
              <p className="text-sm text-slate-500">
                Precision Electrical Stampings, Busbars &amp; Progressive Tooling
              </p>
            </div>
          </div>

          <h1
            className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.15] mb-5"
            style={{ textWrap: 'balance' }}
          >
            Send datasheets, catalogs, and CAD packages beyond 25 MB email limits.
          </h1>

          <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
            Upload large technical documentation directly to Google Drive, protect confidential customer links with passcodes and expiry dates, and dispatch branded download portals via Gmail.
          </p>

          <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-md mb-8">
            <h2 className="text-sm font-semibold text-slate-900 mb-1.5">
              {needsTokenRefresh
                ? 'Reconnect Google Workspace Session'
                : 'Sign in with your EMP Google account'}
            </h2>
            <p className="text-xs text-slate-500 mb-5 leading-relaxed">
              {needsTokenRefresh && userEmail
                ? `Signed in as ${userEmail}. Authorize Google Drive and Gmail access to upload files and send client emails.`
                : 'Uses your Google account permissions solely to upload transfer files to Drive and send transfer emails via Gmail.'}
            </p>

            {authError && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="gsi-material-button w-full"
            >
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: 'block' }}
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </div>
                <span>
                  {isSigningIn ? 'Connecting to Google...' : 'Sign in with Google'}
                </span>
              </div>
            </button>
          </div>

          <div className="grid sm:grid-cols-3 gap-6 pt-6 border-t border-slate-200 max-w-xl">
            <div>
              <div className="flex items-center gap-2 text-slate-900 font-medium text-sm mb-1">
                <FileCheck2 className="w-4 h-4 text-amber-700 shrink-0" />
                <span>In-Portal Preview</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Clients inspect PDFs, catalogs, and CAD previews before downloading.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-900 font-medium text-sm mb-1">
                <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Passcode &amp; Expiry</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                AES-256 encrypted file links with automatic link expiration alerts.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-900 font-medium text-sm mb-1">
                <Mail className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Gmail Templates</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Dispatch branded HTML transfer emails directly from your mailbox.
              </p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-6 flex">
          <div className="relative w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[380px] lg:min-h-[540px]">
            {!photoError ? (
              <img
                src="/src/assets/images/emp_factory_precision_1796380838671.jpg"
                alt="Electro Metal Pressings Pvt Ltd precision stamping workshop"
                referrerPolicy="no-referrer"
                onError={() => setPhotoError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-slate-900 via-slate-800 to-amber-950 flex items-center justify-center p-10">
                <ShieldCheck className="w-16 h-16 text-amber-500/80" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 p-7 text-white">
              <p className="text-xs text-amber-300 font-medium mb-2">
                Electro Metal Pressings Pvt Ltd · Client Delivery System
              </p>
              <p className="font-display text-xl font-semibold leading-snug max-w-md mb-2">
                Reliable large-file delivery for OEM datasheets, progressive die specs, and compliance packs.
              </p>
              <p className="text-xs text-slate-300">
                Real-time file access tracking · Mobile &amp; desktop client portal · Google Drive backed
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
