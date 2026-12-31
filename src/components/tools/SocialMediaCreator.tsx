import { useState } from 'react';
import { AlertCircle, Check, Copy, Download, Loader2, Save, Share2 } from 'lucide-react';
import { apiRequest, ApiError } from '@/src/lib/api';
import { saveProjectToFirestore } from '@/src/lib/firebase';
import { useAuth } from '@/src/contexts/AuthContext';
import { useI18n } from '@/src/i18n';
import type { EntitlementView, OutputLanguage, ProjectItem } from '@/src/types';

const FORMATS = [
  { id: 'Instagram Post', w: 540, h: 540 },
  { id: 'Instagram Story', w: 360, h: 640 },
  { id: 'YouTube Thumbnail', w: 640, h: 360 },
  { id: 'Facebook Post', w: 600, h: 315 },
  { id: 'LinkedIn Banner', w: 640, h: 192 },
  { id: 'YouTube Channel Art', w: 640, h: 360 },
  { id: 'Social Ad', w: 540, h: 540 },
  { id: 'Reels Cover', w: 360, h: 640 },
];

interface SocialResult {
  headline: string;
  subheadline: string;
  ctaText: string;
  caption: string;
  hashtags: string[];
  backgroundColor: string;
  accentColor: string;
  textColor: string;
  hookLine: string;
}

export function SocialMediaCreator({
  onProjectSaved,
}: {
  onProjectSaved: (project: ProjectItem) => void;
}) {
  const { user, setEntitlementFromServer, openSubscriptionLock } = useAuth();
  const { t, language } = useI18n();

  const [platformFormat, setPlatformFormat] = useState(FORMATS[0].id);
  const [tone, setTone] = useState('Engaging');
  const [prompt, setPrompt] = useState('');
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>('auto');
  const [result, setResult] = useState<SocialResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState('');

  const dims = FORMATS.find((f) => f.id === platformFormat) || FORMATS[0];

  const handleGenerate = async () => {
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ result: SocialResult; entitlement: EntitlementView }>(
        '/api/ai/social/generate',
        { method: 'POST', body: JSON.stringify({ platformFormat, prompt, tone, outputLanguage }) }
      );
      setEntitlementFromServer(res.entitlement);
      setResult(res.result);
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) openSubscriptionLock();
      else setError(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportPng = () => {
    if (!result) return;
    const scale = 2;
    const W = dims.w * scale;
    const H = dims.h * scale;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = result.backgroundColor || '#0B132B';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = result.accentColor || '#2563EB';
    ctx.beginPath();
    ctx.arc(W * 0.88, H * 0.12, Math.min(W, H) * 0.25, 0, Math.PI * 2);
    ctx.globalAlpha = 0.25;
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = result.accentColor || '#60A5FA';
    ctx.font = `600 ${13 * scale}px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;
    ctx.fillText(result.hookLine || platformFormat, 40 * scale, 48 * scale);

    ctx.fillStyle = result.textColor || '#FFFFFF';
    ctx.font = `700 ${32 * scale}px Outfit, "Noto Sans Devanagari", sans-serif`;
    const words = (result.headline || '').split(' ');
    let line = '';
    let y = 96 * scale;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > W - 80 * scale && line) {
        ctx.fillText(line, 40 * scale, y);
        line = w;
        y += 40 * scale;
      } else line = test;
    }
    if (line) ctx.fillText(line, 40 * scale, y);

    ctx.fillStyle = '#CBD5E1';
    ctx.font = `400 ${16 * scale}px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;
    ctx.fillText(result.subheadline || '', 40 * scale, y + 40 * scale, W - 80 * scale);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `createx-${platformFormat.toLowerCase().replace(/\s+/g, '-')}.png`;
    a.click();
  };

  const handleSave = async () => {
    if (!user || !result) return;
    const saved = await saveProjectToFirestore({
      userId: user.uid,
      title: `${platformFormat}: ${result.headline.slice(0, 40)}`,
      category: 'social',
      language,
      prompt,
      summary: result.caption.slice(0, 200),
      payload: { platformFormat, ...result },
    });
    onProjectSaved(saved);
    setToast(t.dashboard.saved);
    setTimeout(() => setToast(''), 2400);
  };

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{t.sidebar.socialCreator}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">Create platform-sized visuals, captions, and hashtags in English, मराठी, or हिंदी.</p>
        </div>
        {result && (
          <div className="flex gap-2">
            <button type="button" onClick={handleExportPng} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"><Download className="w-3.5 h-3.5" />PNG</button>
            <button type="button" onClick={() => void handleSave()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium cursor-pointer"><Save className="w-3.5 h-3.5" />{toast || t.common.save}</button>
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 space-y-4 h-fit">
          <div>
            <label className="block text-xs font-medium mb-1">Format</label>
            <select value={platformFormat} onChange={(e) => setPlatformFormat(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm">
              {FORMATS.map((f) => <option key={f.id} value={f.id}>{f.id}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Tone</label>
              <select value={tone} onChange={(e) => setTone(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs">
                <option>Engaging</option>
                <option>Professional</option>
                <option>Bold</option>
                <option>Festive</option>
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
          <textarea rows={4} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Promote our monsoon coffee launch in Pune with a clean modern tone..." className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm" />
          <button type="button" disabled={loading || !prompt.trim()} onClick={() => void handleGenerate()} className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium disabled:opacity-50 cursor-pointer">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}
            {t.common.generate}
          </button>
        </div>

        <div className="lg:col-span-8 space-y-5">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {result ? (
            <>
              <div className="flex justify-center p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-200/50 dark:bg-[#050914] overflow-auto">
                <div
                  style={{ width: dims.w, minHeight: dims.h, backgroundColor: result.backgroundColor || '#0B132B', color: result.textColor || '#FFFFFF' }}
                  className="rounded-lg p-8 flex flex-col justify-between shadow-2xl shrink-0 relative overflow-hidden"
                >
                  <div style={{ backgroundColor: result.accentColor || '#2563EB' }} className="absolute -right-16 -top-16 w-48 h-48 rounded-full opacity-25" />
                  <div className="relative z-10">
                    <p style={{ color: result.accentColor }} className="text-xs font-semibold mb-3">{result.hookLine}</p>
                    <h2 className="font-display text-3xl font-bold leading-tight">{result.headline}</h2>
                    <p className="mt-3 text-sm opacity-85">{result.subheadline}</p>
                  </div>
                  <div className="relative z-10 mt-6">
                    <span style={{ backgroundColor: result.accentColor }} className="inline-block px-4 py-2 rounded-lg text-xs font-semibold text-white">
                      {result.ctaText}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Caption & Hashtags</h3>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(`${result.caption}\n\n${result.hashtags.join(' ')}`);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? t.common.copied : t.common.copy}
                  </button>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{result.caption}</p>
                <p className="text-xs text-blue-600 dark:text-blue-400">{result.hashtags.join(' ')}</p>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-16 text-center text-sm text-slate-500">
              Select a social platform format and enter your prompt to design graphics and captions.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
