import { useState } from 'react';
import { AlertCircle, Check, Copy, Download, Loader2, Save, Type } from 'lucide-react';
import { apiRequest, ApiError } from '@/src/lib/api';
import { saveProjectToFirestore } from '@/src/lib/firebase';
import { useAuth } from '@/src/contexts/AuthContext';
import { useI18n } from '@/src/i18n';
import type { EntitlementView, OutputLanguage, ProjectItem } from '@/src/types';

const TYPES = [
  'Blog Post',
  'Product Description',
  'Social Caption',
  'Marketing Copy',
  'Email Campaign',
  'Business Description',
];

interface WriterResult {
  title: string;
  content: string;
  keyTakeaways: string[];
}

export function ContentWriter({
  onProjectSaved,
}: {
  onProjectSaved: (project: ProjectItem) => void;
}) {
  const { user, setEntitlementFromServer, openSubscriptionLock } = useAuth();
  const { t, language } = useI18n();

  const [contentType, setContentType] = useState(TYPES[0]);
  const [tone, setTone] = useState('Professional');
  const [topic, setTopic] = useState('');
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>('auto');
  const [result, setResult] = useState<WriterResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState('');

  const handleGenerate = async () => {
    if (!topic.trim() || loading) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ result: WriterResult; entitlement: EntitlementView }>(
        '/api/ai/writer/generate',
        { method: 'POST', body: JSON.stringify({ contentType, tone, topic, outputLanguage }) }
      );
      setEntitlementFromServer(res.entitlement);
      setResult(res.result);
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) openSubscriptionLock();
      else setError(err instanceof Error ? err.message : 'Content generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!result) return;
    const blob = new Blob([`# ${result.title}\n\n${result.content}`], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${result.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'content'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSave = async () => {
    if (!user || !result) return;
    const saved = await saveProjectToFirestore({
      userId: user.uid,
      title: result.title,
      category: 'content',
      language,
      prompt: topic,
      summary: `${contentType} · ${tone}`,
      payload: { contentType, tone, ...result },
    });
    onProjectSaved(saved);
    setToast(t.dashboard.saved);
    setTimeout(() => setToast(''), 2400);
  };

  return (
    <div className="p-5 sm:p-8 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{t.sidebar.contentWriter}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Blogs, product descriptions, marketing copy, emails & captions in EN / मराठी / हिंदी.</p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 space-y-4 h-fit">
          <select value={contentType} onChange={(e) => setContentType(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm">
            {TYPES.map((tp) => <option key={tp} value={tp}>{tp}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <select value={tone} onChange={(e) => setTone(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs">
              <option>Professional</option>
              <option>Friendly</option>
              <option>Persuasive</option>
              <option>Minimal</option>
            </select>
            <select value={outputLanguage} onChange={(e) => setOutputLanguage(e.target.value as OutputLanguage)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs">
              <option value="auto">{t.common.autoDetect}</option>
              <option value="en">English</option>
              <option value="mr">मराठी</option>
              <option value="hi">हिंदी</option>
            </select>
          </div>
          <textarea rows={5} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Write a launch announcement blog post for a Marathi-first AI studio..." className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm" />
          <button type="button" disabled={loading || !topic.trim()} onClick={() => void handleGenerate()} className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium disabled:opacity-50 cursor-pointer">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Type className="w-4 h-4" />}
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

          {result ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">{result.title}</h2>
                <div className="flex gap-2">
                  <button type="button" onClick={() => { void navigator.clipboard.writeText(result.content); setCopied(true); setTimeout(() => setCopied(false), 1800); }} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? t.common.copied : t.common.copy}
                  </button>
                  <button type="button" onClick={handleDownload} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer"><Download className="w-3.5 h-3.5" />MD</button>
                  <button type="button" onClick={() => void handleSave()} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs cursor-pointer"><Save className="w-3.5 h-3.5" />{toast || t.common.save}</button>
                </div>
              </div>
              <div className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">{result.content}</div>
              {result.keyTakeaways?.length > 0 && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                  <h3 className="text-xs font-semibold mb-2">Key Takeaways</h3>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                    {result.keyTakeaways.map((kt, i) => <li key={i}>· {kt}</li>)}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-16 text-center text-sm text-slate-500">
              Generated copy and key takeaways appear here.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
