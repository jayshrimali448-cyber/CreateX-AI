import { useState } from 'react';
import { AlertCircle, Check, Copy, Download, Loader2, PenTool, Save } from 'lucide-react';
import { apiRequest, ApiError } from '@/src/lib/api';
import { saveProjectToFirestore } from '@/src/lib/firebase';
import { useAuth } from '@/src/contexts/AuthContext';
import { useI18n } from '@/src/i18n';
import type { EntitlementView, OutputLanguage, ProjectItem } from '@/src/types';

interface LogoConcept {
  name: string;
  rationale: string;
  svgMarkup: string;
  primaryHex: string;
  backgroundHex: string;
}

interface LogoResult {
  brandVoice: string;
  taglineSuggestions: string[];
  typographyPair: string;
  colorPalette: { name: string; hex: string; role: string }[];
  concepts: LogoConcept[];
}

const LOGO_STYLES = ['Minimal', 'Business', '3D Geometric', 'Lettermark', 'Mascot'];

function svgToDataUrl(svg: string): string {
  const safe = svg.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/on\w+="[^"]*"/gi, '');
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(safe)}`;
}

export function LogoMaker({
  onProjectSaved,
}: {
  onProjectSaved: (project: ProjectItem) => void;
}) {
  const { user, setEntitlementFromServer, openSubscriptionLock } = useAuth();
  const { t, language } = useI18n();

  const [brandName, setBrandName] = useState('');
  const [industry, setIndustry] = useState('Technology');
  const [style, setStyle] = useState('Minimal');
  const [prompt, setPrompt] = useState('');
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>('auto');
  const [result, setResult] = useState<LogoResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const [toast, setToast] = useState('');

  const handleGenerate = async () => {
    if (!brandName.trim() || loading) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ result: LogoResult; entitlement: EntitlementView }>(
        '/api/ai/logo/generate',
        {
          method: 'POST',
          body: JSON.stringify({ brandName, industry, style, prompt, outputLanguage }),
        }
      );
      setEntitlementFromServer(res.entitlement);
      setResult(res.result);
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) openSubscriptionLock();
      else setError(err instanceof Error ? err.message : 'Logo generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const downloadSvg = (concept: LogoConcept) => {
    const safe = concept.svgMarkup.replace(/<script[\s\S]*?<\/script>/gi, '');
    const blob = new Blob([safe], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'logo'}-${concept.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSave = async () => {
    if (!user || !result) return;
    const saved = await saveProjectToFirestore({
      userId: user.uid,
      title: `${brandName} Brand Kit`,
      category: 'logo',
      language,
      prompt: `${brandName} (${industry}, ${style}) ${prompt}`,
      summary: result.brandVoice.slice(0, 200),
      payload: { brandName, industry, style, ...result },
    });
    onProjectSaved(saved);
    setToast(t.dashboard.saved);
    setTimeout(() => setToast(''), 2400);
  };

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {t.sidebar.logoMaker}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Generate geometric SVG logos, brand palettes, typography pairings, and taglines.
          </p>
        </div>
        {result && (
          <button
            type="button"
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {toast || t.dashboard.saveToProjects}
          </button>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 space-y-4 h-fit">
          <div>
            <label className="block text-xs font-medium mb-1">Brand Name</label>
            <input type="text" value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder="Sahyadri Roasters" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Industry</label>
            <input type="text" value={industry} onChange={(e) => setIndustry(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Style</label>
              <select value={style} onChange={(e) => setStyle(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs">
                {LOGO_STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t.common.outputLanguage}</label>
              <select value={outputLanguage} onChange={(e) => setOutputLanguage(e.target.value as OutputLanguage)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs">
                <option value="auto">{t.common.autoDetect}</option>
                <option value="en">English</option>
                <option value="mr">मराठी</option>
                <option value="hi">हिंदी</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Design Direction</label>
            <textarea rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Modern geometric monogram, calm navy and brushed gold..." className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs" />
          </div>
          <button
            type="button"
            disabled={loading || !brandName.trim()}
            onClick={() => void handleGenerate()}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <PenTool className="w-4 h-4" />}
            {t.common.generate}
          </button>
        </div>

        <div className="lg:col-span-8 space-y-6">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!result ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-16 text-center text-sm text-slate-500">
              Enter your brand name to generate 3 crisp vector SVG logos and a complete identity palette.
            </div>
          ) : (
            <>
              <div className="grid sm:grid-cols-3 gap-4">
                {result.concepts.map((c, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] overflow-hidden flex flex-col">
                    <div
                      style={{ backgroundColor: c.backgroundHex || '#0B132B' }}
                      className="aspect-square flex items-center justify-center p-8"
                    >
                      {/* Render SVG via sandboxed data URI image to eliminate inline script injection */}
                      <img src={svgToDataUrl(c.svgMarkup)} alt={c.name} className="w-28 h-28 object-contain" />
                    </div>
                    <div className="p-4 flex-1 flex flex-col">
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">{c.name}</h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 flex-1">{c.rationale}</p>
                      <button
                        type="button"
                        onClick={() => downloadSvg(c)}
                        className="mt-3 w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:border-blue-500 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {t.common.exportSvg}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Brand Color Palette</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {result.colorPalette.map((col, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => { void navigator.clipboard.writeText(col.hex); setCopied(col.hex); setTimeout(() => setCopied(''), 1500); }}
                        className="text-left rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden cursor-pointer"
                      >
                        <div style={{ backgroundColor: col.hex }} className="h-14" />
                        <div className="p-2.5">
                          <div className="flex items-center justify-between text-xs font-mono">
                            <span>{col.hex}</span>
                            {copied === col.hex ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3 text-slate-400" />}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 truncate">{col.name} · {col.role}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-white mb-1">Typography & Voice</h4>
                    <p className="text-slate-600 dark:text-slate-400">{result.typographyPair}</p>
                    <p className="text-slate-500 mt-1">{result.brandVoice}</p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-white mb-1">Tagline Suggestions</h4>
                    <ul className="space-y-1 text-slate-600 dark:text-slate-400">
                      {result.taglineSuggestions.map((tag, i) => <li key={i}>· {tag}</li>)}
                    </ul>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
