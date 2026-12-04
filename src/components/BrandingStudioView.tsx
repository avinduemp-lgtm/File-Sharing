import React, { useEffect, useState } from 'react';
import { Check, Eye, FileText, Lock, Palette, RotateCcw } from 'lucide-react';
import {
  DEFAULT_BRANDING,
  EMP_LOGO_PATH,
  PortalBranding,
  VALIDATION_LIMITS,
} from '../types/transfer';

interface BrandingStudioViewProps {
  branding: PortalBranding;
  onSave: (next: PortalBranding) => Promise<void>;
}

const ACCENT_PRESETS = [
  { label: 'EMP Safety Orange', value: '#EA580C' },
  { label: 'Industrial Navy', value: '#1E3A8A' },
  { label: 'Slate Graphite', value: '#334155' },
  { label: 'Circuit Emerald', value: '#047857' },
  { label: 'Signal Red', value: '#DC2626' },
];

export const BrandingStudioView: React.FC<BrandingStudioViewProps> = ({
  branding,
  onSave,
}) => {
  const [form, setForm] = useState<PortalBranding>(branding);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [bannerError, setBannerError] = useState(false);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    setForm(branding);
  }, [branding]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSave(form);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-8 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Client Portal Branding
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Applied to every new Electro Metal Pressings (Pvt) Ltd customer download portal.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setForm(DEFAULT_BRANDING)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Default
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Company Display Name
            </label>
            <input
              type="text"
              required
              maxLength={VALIDATION_LIMITS.nameMax}
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Engineering Tagline
            </label>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.taglineMax}
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Portal Welcome Headline
            </label>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.welcomeHeadlineMax}
              value={form.welcomeHeadline}
              onChange={(e) =>
                setForm({ ...form, welcomeHeadline: e.target.value })
              }
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">
              Brand Accent Color
            </label>
            <div className="flex flex-wrap items-center gap-2.5">
              {ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setForm({ ...form, accentColor: preset.value })}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    form.accentColor.toLowerCase() === preset.value.toLowerCase()
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: preset.value }}
                  />
                  {preset.label}
                </button>
              ))}
              <label className="inline-flex items-center gap-2 px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-600 cursor-pointer">
                <Palette className="w-3.5 h-3.5" />
                <input
                  type="color"
                  value={form.accentColor}
                  onChange={(e) =>
                    setForm({ ...form, accentColor: e.target.value })
                  }
                  className="w-5 h-5 border-0 bg-transparent cursor-pointer"
                />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Website &amp; Support Contact
            </label>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.supportContactMax}
              value={form.supportContact}
              onChange={(e) =>
                setForm({ ...form, supportContact: e.target.value })
              }
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Portal Footer Confidentiality Notice
            </label>
            <textarea
              rows={2}
              maxLength={VALIDATION_LIMITS.footerNoteMax}
              value={form.footerNote}
              onChange={(e) => setForm({ ...form, footerNote: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
            />
          </div>

          <label className="flex items-center justify-between gap-4 p-3.5 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
            <div>
              <span className="block text-sm font-medium text-slate-900">
                Show Switchgear &amp; Panel Board Header Banner
              </span>
              <span className="block text-xs text-slate-500">
                Displays the Electro Metal Pressings electrical panel board header imagery at the top of the portal.
              </span>
            </div>
            <input
              type="checkbox"
              checked={form.showBanner}
              onChange={(e) =>
                setForm({ ...form, showBanner: e.target.checked })
              }
              className="w-4 h-4 accent-orange-600 cursor-pointer"
            />
          </label>
        </div>

        <div className="pt-2 flex items-center justify-between gap-4">
          <span className="text-xs text-emerald-700 font-medium">
            {savedNotice ? 'Branding configuration saved.' : ''}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {savedNotice && <Check className="w-4 h-4" />}
            {saving ? 'Saving...' : 'Save Branding'}
          </button>
        </div>
      </form>

      {/* Live Client Portal Preview */}
      <div className="lg:col-span-6 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-500 tracking-wide">
            Live Client Download Portal Preview
          </h3>
          <span className="text-xs text-slate-500">www.emp.lk · Desktop &amp; Mobile</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
          <div className="px-4 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {!logoError && (
                <img
                  src={EMP_LOGO_PATH}
                  alt={form.companyName}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="h-8 w-auto object-contain shrink-0"
                />
              )}
              <span className="text-xs font-semibold text-slate-900 truncate">
                {form.companyName}
              </span>
            </div>
            <span className="text-[11px] font-mono text-orange-700 shrink-0">
              www.emp.lk
            </span>
          </div>

          {form.showBanner && (
            <div className="relative h-32 bg-slate-900 overflow-hidden">
              {!bannerError && (
                <img
                  src="/src/assets/images/emp_panel_banner_1796383915644.jpg"
                  alt="Electrical panel board portal header preview"
                  referrerPolicy="no-referrer"
                  onError={() => setBannerError(true)}
                  className="w-full h-full object-cover opacity-80"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/30" />
              <div
                className="absolute bottom-0 inset-x-0 h-1"
                style={{ backgroundColor: form.accentColor }}
              />
              <div className="absolute bottom-3.5 left-5 right-5 text-white">
                <p className="font-display text-base font-bold truncate">
                  {form.companyName || 'Electro Metal Pressings (Pvt) Ltd'}
                </p>
                <p className="text-xs text-slate-300 truncate">{form.tagline}</p>
              </div>
            </div>
          )}

          {!form.showBanner && (
            <div
              className="px-5 py-4 bg-slate-900 text-white border-b-4"
              style={{ borderBottomColor: form.accentColor }}
            >
              <p className="font-display text-base font-bold truncate">
                {form.companyName}
              </p>
              <p className="text-xs text-slate-300 truncate">{form.tagline}</p>
            </div>
          )}

          <div className="p-6 space-y-5">
            <div>
              <p className="text-xs font-medium text-slate-500 mb-1">
                Panel Board &amp; Switchgear Datasheet · 2 files · 68.4 MB
              </p>
              <h4 className="font-display text-lg font-semibold text-slate-900">
                {form.welcomeHeadline}
              </h4>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                Sample package: 1600A Main LV Switchboard GA Drawings, Single-Line Diagram &amp; Type-Test Specs.
              </p>
            </div>

            <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
              <div className="p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      EMP-LV-Switchboard-1600A-GA.pdf
                    </p>
                    <p className="text-xs font-mono text-slate-500">42.1 MB</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded-md">
                    <Eye className="w-3.5 h-3.5" />
                    Preview
                  </span>
                  <span
                    className="px-3 py-1 text-xs font-semibold text-white rounded-md"
                    style={{ backgroundColor: form.accentColor }}
                  >
                    Download
                  </span>
                </div>
              </div>
              <div className="p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Lock className="w-4 h-4 text-orange-600 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      Passcode-protected downloads supported
                    </p>
                    <p className="text-xs text-slate-500">
                      Support: {form.supportContact}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-3">
              {form.footerNote}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
