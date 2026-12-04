import React, { useState } from 'react';
import { FileCheck2, Globe, Lock, Mail, ShieldCheck } from 'lucide-react';
import {
  EMP_LOGO_PATH,
  EMP_WEBSITE_LABEL,
  EMP_WEBSITE_URL,
} from '../types/transfer';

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
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            {!emblemError ? (
              <img
                src={EMP_LOGO_PATH}
                alt="Electro Metal Pressings (Since 1992)"
                referrerPolicy="no-referrer"
                onError={() => setEmblemError(true)}
                className="h-10 w-auto object-contain shrink-0"
              />
            ) : (
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
                Electro Metal Pressings
              </span>
            )}
          </div>
          <div className="hidden md:flex items-center gap-6 text-sm text-slate-600">
            <span className="whitespace-nowrap shrink-0">Panel Datasheets</span>
            <span aria-hidden="true" className="text-slate-300">/</span>
            <span className="whitespace-nowrap shrink-0">GA &amp; SLD Drawings</span>
            <span aria-hidden="true" className="text-slate-300">/</span>
            <span className="whitespace-nowrap shrink-0">Client Portal</span>
          </div>
          <a
            href={EMP_WEBSITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-orange-700 hover:text-orange-800 whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5" />
            {EMP_WEBSITE_LABEL}
          </a>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10 lg:py-16 grid lg:grid-cols-12 gap-10 items-stretch">
        <section className="lg:col-span-6 flex flex-col justify-center">
          <div className="flex items-center gap-4 mb-6">
            {!emblemError ? (
              <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 shrink-0">
                <img
                  src={EMP_LOGO_PATH}
                  alt="Electro Metal Pressings (Pvt) Ltd — Since 1992"
                  referrerPolicy="no-referrer"
                  onError={() => setEmblemError(true)}
                  className="h-14 w-auto object-contain"
                />
              </div>
            ) : (
              <div className="w-14 h-14 rounded-xl bg-orange-600 text-white flex items-center justify-center font-display font-bold text-lg shrink-0">
                EMP
              </div>
            )}
            <div>
              <p className="text-xs font-semibold text-orange-700 tracking-wide">
                Electro Metal Pressings (Pvt) Ltd · Since 1992
              </p>
              <p className="text-sm text-slate-600">
                Electrical Panel Boards, LV Switchgear &amp; Enclosures
              </p>
              <a
                href={EMP_WEBSITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-mono text-slate-500 hover:text-orange-700 transition-colors"
              >
                {EMP_WEBSITE_LABEL}
              </a>
            </div>
          </div>

          <h1
            className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.15] mb-5"
            style={{ textWrap: 'balance' }}
          >
            Share panel board datasheets, catalogs, and schematics past 25 MB limits.
          </h1>

          <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
            Upload large switchboard documentation, GA drawings, and FAT test packs directly to Google Drive, lock client portals with passcodes and expiry dates, and send via Gmail.
          </p>

          <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-md mb-8">
            <div className="h-1 w-14 bg-orange-600 rounded-full mb-4" />
            <h2 className="text-sm font-semibold text-slate-900 mb-1.5">
              {needsTokenRefresh
                ? 'Reconnect Google Workspace Session'
                : 'Sign in with your EMP Google account'}
            </h2>
            <p className="text-xs text-slate-500 mb-5 leading-relaxed">
              {needsTokenRefresh && userEmail
                ? `Signed in as ${userEmail}. Authorize Google Drive and Gmail access to upload files and send client emails.`
                : 'Uses your Google account permissions solely to upload panel board transfer files to Drive and send transfer emails via Gmail.'}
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
                <FileCheck2 className="w-4 h-4 text-orange-600 shrink-0" />
                <span>In-Portal Preview</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Clients inspect panel PDFs, catalogs, and SLD drawings before downloading.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-900 font-medium text-sm mb-1">
                <Lock className="w-4 h-4 text-orange-600 shrink-0" />
                <span>Passcode &amp; Expiry</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                AES-256 encrypted transfer links with real-time expiry notifications.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-900 font-medium text-sm mb-1">
                <Mail className="w-4 h-4 text-orange-600 shrink-0" />
                <span>Gmail Templates</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Send panel board tender and FAT dispatch emails directly from Gmail.
              </p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-6 flex">
          <div className="relative w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[380px] lg:min-h-[540px]">
            {!photoError ? (
              <img
                src="/src/assets/images/emp_panel_factory_1796383917148.jpg"
                alt="Electro Metal Pressings electrical panel board manufacturing and testing floor"
                referrerPolicy="no-referrer"
                onError={() => setPhotoError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-slate-900 via-slate-800 to-orange-950 flex items-center justify-center p-10">
                <ShieldCheck className="w-16 h-16 text-orange-500/80" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 h-1.5 bg-orange-600" />
            <div className="absolute bottom-0 inset-x-0 p-7 text-white">
              <p className="text-xs text-orange-300 font-semibold mb-2">
                Electro Metal Pressings (Pvt) Ltd · www.emp.lk
              </p>
              <p className="font-display text-xl font-semibold leading-snug max-w-md mb-2">
                Reliable large-file delivery for LV switchboards, MCC panels, GA schematics, and FAT packages.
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
