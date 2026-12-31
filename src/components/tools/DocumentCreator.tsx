import { useState } from 'react';
import { AlertCircle, FileText, Loader2, Printer, Save } from 'lucide-react';
import { apiRequest, ApiError } from '@/src/lib/api';
import { saveProjectToFirestore } from '@/src/lib/firebase';
import { useAuth } from '@/src/contexts/AuthContext';
import { useI18n } from '@/src/i18n';
import type { EntitlementView, OutputLanguage, ProjectItem } from '@/src/types';

const DOC_TYPES = [
  'Resume',
  'CV',
  'Business Proposal',
  'Brochure',
  'Report',
  'Certificate',
  'Invitation',
  'Business Card',
  'Infographic',
];

interface DocResult {
  title: string;
  subtitle: string;
  accentColor: string;
  headerMeta: string;
  sections: { heading: string; body: string; bullets: string[] }[];
  footerNote: string;
}

export function DocumentCreator({
  onProjectSaved,
}: {
  onProjectSaved: (project: ProjectItem) => void;
}) {
  const { user, setEntitlementFromServer, openSubscriptionLock } = useAuth();
  const { t, language } = useI18n();

  const [docType, setDocType] = useState(DOC_TYPES[0]);
  const [prompt, setPrompt] = useState('');
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>('auto');
  const [doc, setDoc] = useState<DocResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const handleGenerate = async () => {
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ result: DocResult; entitlement: EntitlementView }>(
        '/api/ai/document/generate',
        { method: 'POST', body: JSON.stringify({ docType, prompt, outputLanguage }) }
      );
      setEntitlementFromServer(res.entitlement);
      setDoc(res.result);
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) openSubscriptionLock();
      else setError(err instanceof Error ? err.message : 'Document generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user || !doc) return;
    const saved = await saveProjectToFirestore({
      userId: user.uid,
      title: `${docType}: ${doc.title.slice(0, 40)}`,
      category: 'document',
      language,
      prompt,
      summary: doc.subtitle.slice(0, 200),
      payload: { docType, ...doc },
    });
    onProjectSaved(saved);
    setToast(t.dashboard.saved);
    setTimeout(() => setToast(''), 2400);
  };

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{t.sidebar.documentCreator}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">Resumes, CVs, proposals, certificates, invitations, brochures & business cards.</p>
        </div>
        {doc && (
          <div className="flex gap-2">
            <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"><Printer className="w-3.5 h-3.5" />{t.common.exportPdf}</button>
            <button type="button" onClick={() => void handleSave()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium cursor-pointer"><Save className="w-3.5 h-3.5" />{toast || t.common.save}</button>
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 space-y-4 h-fit no-print">
          <div>
            <label className="block text-xs font-medium mb-1">Document Type</label>
            <select value={docType} onChange={(e) => setDocType(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm">
              {DOC_TYPES.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">{t.common.outputLanguage}</label>
            <select value={outputLanguage} onChange={(e) => setOutputLanguage(e.target.value as OutputLanguage)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm">
              <option value="auto">{t.common.autoDetect}</option>
              <option value="en">English</option>
              <option value="mr">मराठी</option>
              <option value="hi">हिंदी</option>
            </select>
          </div>
          <textarea rows={5} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Senior React & TypeScript Engineer with 5 years experience in fintech, Mumbai..." className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm" />
          <button type="button" disabled={loading || !prompt.trim()} onClick={() => void handleGenerate()} className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium disabled:opacity-50 cursor-pointer">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
            {t.common.generate}
          </button>
        </div>

        <div className="lg:col-span-8">
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {doc ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white text-slate-900 p-8 sm:p-12 shadow-lg space-y-6">
              <div className="border-b-2 pb-5" style={{ borderColor: doc.accentColor || '#1D4ED8' }}>
                <p className="text-xs text-slate-500 mb-1">{doc.headerMeta}</p>
                <h2 className="font-display text-3xl font-bold text-slate-900">{doc.title}</h2>
                <p className="mt-1 text-base text-slate-600">{doc.subtitle}</p>
              </div>
              <div className="space-y-6">
                {doc.sections.map((sec, idx) => (
                  <div key={idx}>
                    <h3 className="font-display text-lg font-semibold mb-2" style={{ color: doc.accentColor || '#1D4ED8' }}>
                      {sec.heading}
                    </h3>
                    {sec.body && <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">{sec.body}</p>}
                    {sec.bullets?.length > 0 && (
                      <ul className="mt-2 space-y-1.5 list-disc pl-5 text-sm text-slate-700">
                        {sec.bullets.map((b, bi) => <li key={bi}>{b}</li>)}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
              {doc.footerNote && (
                <p className="pt-4 border-t border-slate-200 text-xs text-slate-500">{doc.footerNote}</p>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-16 text-center text-sm text-slate-500">
              Your structured, print-ready PDF document (with Devanagari support) will appear here.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
