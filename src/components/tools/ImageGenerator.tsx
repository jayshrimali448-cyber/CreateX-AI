import { useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Download,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Save,
  Upload,
  X,
} from 'lucide-react';
import { apiRequest, ApiError } from '@/src/lib/api';
import { saveProjectToFirestore } from '@/src/lib/firebase';
import { useAuth } from '@/src/contexts/AuthContext';
import { useI18n } from '@/src/i18n';
import type { EntitlementView, ProjectItem } from '@/src/types';

const STYLES = [
  'Photorealistic',
  'Cinematic',
  '3D',
  'Anime',
  'Cartoon',
  'Digital Art',
  'Illustration',
  'Product Photography',
  'Fashion Photography',
  'Nature',
  'Architecture',
];

const RATIOS = ['1:1', '16:9', '9:16', '4:5', '3:2'] as const;

interface HistoryEntry {
  id: string;
  prompt: string;
  style: string;
  aspectRatio: string;
  dataUrl: string;
  createdAt: string;
}

interface Props {
  seedPrompt?: string;
  onProjectSaved: (project: ProjectItem) => void;
}

export function ImageGenerator({ seedPrompt, onProjectSaved }: Props) {
  const { user, setEntitlementFromServer, openSubscriptionLock } = useAuth();
  const { t, language } = useI18n();

  const [prompt, setPrompt] = useState(seedPrompt || '');
  const [style, setStyle] = useState('Photorealistic');
  const [aspectRatio, setAspectRatio] = useState<string>('1:1');
  const [refImage, setRefImage] = useState<{ base64: string; mimeType: string; preview: string } | null>(null);
  const [variations, setVariations] = useState(1);
  const [results, setResults] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const handleUploadRef = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const [meta, base64] = dataUrl.split(',');
      const mimeType = meta?.match(/data:(.*?);/)?.[1] || file.type;
      setRefImage({ base64, mimeType, preview: dataUrl });
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async () => {
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setError('');
    try {
      const generated: HistoryEntry[] = [];
      for (let i = 0; i < variations; i++) {
        const res = await apiRequest<{
          result: { dataUrl: string; mimeType: string };
          entitlement: EntitlementView;
        }>('/api/ai/image/generate', {
          method: 'POST',
          body: JSON.stringify({
            prompt: prompt.trim(),
            style,
            aspectRatio,
            referenceImageBase64: refImage?.base64,
            referenceMimeType: refImage?.mimeType,
          }),
        });
        setEntitlementFromServer(res.entitlement);
        generated.push({
          id: `${Date.now()}_${i}`,
          prompt: prompt.trim(),
          style,
          aspectRatio,
          dataUrl: res.result.dataUrl,
          createdAt: new Date().toISOString(),
        });
      }
      setResults((prev) => [...generated, ...prev]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        openSubscriptionLock();
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Image generation failed. No credit was deducted.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = (entry: HistoryEntry) => {
    const a = document.createElement('a');
    a.href = entry.dataUrl;
    a.download = `createx-image-${entry.id}.png`;
    a.click();
  };

  const handleSave = async (entry: HistoryEntry) => {
    if (!user) return;
    try {
      const saved = await saveProjectToFirestore({
        userId: user.uid,
        title: entry.prompt.slice(0, 60) || 'AI Image',
        category: 'image',
        language,
        prompt: entry.prompt,
        summary: `${entry.style} · ${entry.aspectRatio}`,
        // Keep metadata compact if image exceeds Firestore document limits
        payload: {
          style: entry.style,
          aspectRatio: entry.aspectRatio,
          dataUrl: entry.dataUrl.length < 520000 ? entry.dataUrl : '',
          note:
            entry.dataUrl.length >= 520000
              ? 'Full image downloaded locally (exceeded 520KB Firestore inline limit).'
              : undefined,
        },
      });
      onProjectSaved(saved);
      setToast(t.dashboard.saved);
      setTimeout(() => setToast(''), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save image.');
    }
  };

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {t.sidebar.imageGenerator}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Text-to-Image & Image-to-Image supporting English, मराठी, and हिंदी prompts via Gemini.
          </p>
        </div>
        {toast && (
          <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
            {toast}
          </span>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Controls */}
        <div className="lg:col-span-4 space-y-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 h-fit">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Prompt (English / मराठी / हिंदी)
            </label>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="A serene modern cafe overlooking Pune hills at golden hour, warm wood and glass..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Style
            </label>
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            >
              {STYLES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Aspect Ratio
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {RATIOS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setAspectRatio(r)}
                  className={`py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                    aspectRatio === r
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Variations
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[1, 2].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setVariations(n)}
                  className={`py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                    variations === n
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {n} {n === 1 ? 'Image' : 'Images'}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Reference Image (optional, Image-to-Image)
            </label>
            {refImage ? (
              <div className="relative rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700">
                <img src={refImage.preview} alt="Reference" className="w-full h-32 object-cover" />
                <button
                  type="button"
                  onClick={() => setRefImage(null)}
                  className="absolute top-2 right-2 p-1 rounded-md bg-slate-950/75 text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-xs text-slate-500 hover:border-blue-500 cursor-pointer">
                <Upload className="w-4 h-4 mb-1.5" />
                Upload reference image
                <input type="file" accept="image/*" onChange={handleUploadRef} className="hidden" />
              </label>
            )}
          </div>

          <button
            type="button"
            disabled={loading || !prompt.trim()}
            onClick={() => void handleGenerate()}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
            {loading ? t.dashboard.generating : t.common.generate}
          </button>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Uses <code className="font-mono">gemini-3.1-flash-lite-image</code> on the server. Requires a billing-enabled paid Gemini API key if free quota is restricted. Failed requests never consume credits.
          </p>
        </div>

        {/* Output Gallery */}
        <div className="lg:col-span-8 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{t.common.error}</p>
                <p className="mt-1">{error}</p>
                <p className="mt-1 opacity-80">{t.dashboard.noCreditDeducted}</p>
              </div>
            </div>
          )}

          {results.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-16 text-center">
              <ImageIcon className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Generated images appear here
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                We never display placeholder images as real AI generations.
              </p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {results.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] overflow-hidden"
                >
                  <img src={entry.dataUrl} alt={entry.prompt} className="w-full object-cover bg-slate-900" />
                  <div className="p-4 space-y-3">
                    <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2">
                      {entry.prompt}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {entry.style} · {entry.aspectRatio}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleDownload(entry)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        PNG
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSave(entry)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        {t.common.save}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setPrompt(entry.prompt); void handleGenerate(); }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        {t.common.regenerate}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
