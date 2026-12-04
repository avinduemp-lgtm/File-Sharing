import React, { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import {
  BUILT_IN_EMAIL_TEMPLATES,
  CATEGORY_LABELS,
  EmailTemplateRecord,
  TransferCategory,
  VALIDATION_LIMITS,
} from '../types/transfer';

interface EmailTemplatesViewProps {
  customTemplates: EmailTemplateRecord[];
  onSaveTemplate: (input: {
    templateId?: string;
    name: string;
    category: TransferCategory;
    subject: string;
    body: string;
  }) => Promise<string>;
  onDeleteTemplate: (templateId: string) => Promise<void>;
}

export const EmailTemplatesView: React.FC<EmailTemplatesViewProps> = ({
  customTemplates,
  onSaveTemplate,
  onDeleteTemplate,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<TransferCategory>('datasheet');
  const [subject, setSubject] = useState(
    'Electro Metal Pressings (Pvt) Ltd — {{transfer_title}}'
  );
  const [body, setBody] = useState(
    `Dear {{client_name}},\n\nPlease access your electrical panel board engineering documents for {{transfer_title}} using the secure Electro Metal Pressings portal below:\n\nPackage: {{file_summary}}\nPortal Link: {{download_link}}\nExpires: {{expiry_date}}\n\nBest regards,\n{{sender_name}}\nElectro Metal Pressings (Pvt) Ltd | Since 1992\nwww.emp.lk`
  );
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !subject.trim() || !body.trim()) return;
    setSaving(true);
    try {
      await onSaveTemplate({ name, category, subject, body });
      setName('');
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-7 space-y-6">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Integrated Email Templates
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ready-to-send Gmail templates with automatic link, expiry, and package summary variables.
          </p>
        </div>

        {customTemplates.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-500 tracking-wide">
              Custom Saved Templates ({customTemplates.length})
            </h3>
            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {customTemplates.map((tpl) => (
                <div key={tpl.templateId} className="p-5 space-y-2">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {tpl.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {CATEGORY_LABELS[tpl.category]} · Subject: {tpl.subject}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteTemplate(tpl.templateId)}
                      aria-label={`Delete ${tpl.name}`}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <pre className="text-xs text-slate-600 whitespace-pre-wrap font-sans bg-slate-50 border border-slate-100 rounded-lg p-3 leading-relaxed">
                    {tpl.body}
                  </pre>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-slate-500 tracking-wide">
            Standard Electro Metal Pressings Templates
          </h3>
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {BUILT_IN_EMAIL_TEMPLATES.map((tpl) => (
              <div key={tpl.templateId} className="p-5 space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <p className="text-sm font-semibold text-slate-900">
                    {tpl.name}
                  </p>
                  <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
                    {CATEGORY_LABELS[tpl.category]}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  <span className="font-medium text-slate-700">Subject:</span>{' '}
                  {tpl.subject}
                </p>
                <pre className="text-xs text-slate-600 whitespace-pre-wrap font-sans bg-slate-50 border border-slate-100 rounded-lg p-3 leading-relaxed">
                  {tpl.body}
                </pre>
              </div>
            ))}
          </div>
        </div>
      </div>

      <form
        onSubmit={handleCreate}
        className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="pb-3 border-b border-slate-100">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Create Custom Email Template
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Available placeholders:{' '}
            <span className="font-mono text-slate-700">
              {'{{client_name}}'}, {'{{transfer_title}}'}, {'{{download_link}}'},{' '}
              {'{{expiry_date}}'}, {'{{file_summary}}'}, {'{{sender_name}}'}
            </span>
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Template Name
          </label>
          <input
            type="text"
            required
            placeholder="e.g., Main LV Switchboard — Tender & Drawing Pack"
            maxLength={VALIDATION_LIMITS.templateNameMax}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Document Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as TransferCategory)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600"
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
            Email Subject Line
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
            Email Message Body
          </label>
          <textarea
            rows={8}
            required
            maxLength={VALIDATION_LIMITS.templateBodyMax}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-600/20 focus:border-orange-600 font-sans"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs font-medium text-emerald-700">
            {savedFlag ? 'Template added to library.' : ''}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-orange-600 text-white text-sm font-semibold rounded-lg hover:bg-orange-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {savedFlag ? (
              <Check className="w-4 h-4" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            {saving ? 'Saving...' : 'Save Template'}
          </button>
        </div>
      </form>
    </div>
  );
};
