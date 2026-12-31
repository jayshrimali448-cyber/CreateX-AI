import { useState, type ChangeEvent } from 'react';
import { AlertCircle, Download, Loader2, Upload, Video, X } from 'lucide-react';
import { apiRequest, ApiError } from '@/src/lib/api';
import { useAuth } from '@/src/contexts/AuthContext';
import { useI18n } from '@/src/i18n';
import type { EntitlementView } from '@/src/types';

const VIDEO_STYLES = [
  'Cinematic',
  'Advertisement',
  'Product showcase',
  'Animation',
  'Social media',
  'Educational',
];

export function VideoCreator() {
  const { setEntitlementFromServer, openSubscriptionLock } = useAuth();
  const { t } = useI18n();

  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('Cinematic');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [duration, setDuration] = useState('6');
  const [refImage, setRefImage] = useState<{ base64: string; mimeType: string; preview: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  const [error, setError] = useState('');

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const [meta, base64] = dataUrl.split(',');
      setRefImage({
        base64,
        mimeType: meta?.match(/data:(.*?);/)?.[1] || file.type,
        preview: dataUrl,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async () => {
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setError('');
    setVideoUrl('');
    try {
      const res = await apiRequest<{
        result: { videoDataUrl: string; mimeType: string };
        entitlement: EntitlementView;
      }>('/api/ai/video/generate', {
        method: 'POST',
        body: JSON.stringify({
          prompt: prompt.trim(),
          style,
          aspectRatio,
          duration,
          referenceImageBase64: refImage?.base64,
          referenceMimeType: refImage?.mimeType,
        }),
      });
      setEntitlementFromServer(res.entitlement);
      setVideoUrl(res.result.videoDataUrl);
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) openSubscriptionLock();
      else setError(err instanceof Error ? err.message : 'Video generation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-5 sm:p-8 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          {t.sidebar.videoCreator}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Text-to-Video & Image-to-Video connected to <code className="font-mono text-xs">gemini-omni-1.2-flash</code> on the server.
        </p>
      </div>

      <div className="rounded-xl border border-amber-300/60 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
        <strong>Integration requirement:</strong> Video synthesis uses <code className="font-mono">gemini-omni-1.2-flash</code> via the v1beta Interactions API, which requires a billing-enabled paid Gemini API key in <strong>Settings &gt; Secrets</strong>. If unavailable, the request returns an honest setup error and never deducts credits or displays a fake video.
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1.5">Video Prompt (EN / मराठी / हिंदी)</label>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Slow aerial shot of misty Sahyadri mountain peaks at sunrise, warm golden rays..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1.5">Style</label>
              <select value={style} onChange={(e) => setStyle(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs">
                {VIDEO_STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5">Duration</label>
              <select value={duration} onChange={(e) => setDuration(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs">
                <option value="4">4 seconds</option>
                <option value="6">6 seconds</option>
                <option value="10">10 seconds</option>
                <option value="12">12 seconds</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">Aspect Ratio</label>
            <div className="grid grid-cols-2 gap-2">
              {(['16:9', '9:16'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setAspectRatio(r)}
                  className={`py-2 rounded-lg border text-xs font-medium cursor-pointer ${aspectRatio === r ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-300 dark:border-slate-700'}`}
                >
                  {r === '16:9' ? '16:9 Landscape' : '9:16 Vertical / Reels'}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1.5">Reference Image (optional)</label>
            {refImage ? (
              <div className="relative rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700">
                <img src={refImage.preview} alt="Reference" className="w-full h-28 object-cover" />
                <button type="button" onClick={() => setRefImage(null)} className="absolute top-2 right-2 p-1 rounded bg-slate-950/75 text-white cursor-pointer"><X className="w-3.5 h-3.5" /></button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-xs text-slate-500 hover:border-blue-500 cursor-pointer">
                <Upload className="w-4 h-4 mb-1" />
                Upload starting frame
                <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
              </label>
            )}
          </div>
          <button
            type="button"
            disabled={loading || !prompt.trim()}
            onClick={() => void handleGenerate()}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />}
            {loading ? 'Generating video...' : t.common.generate}
          </button>
        </div>

        <div className="lg:col-span-7 flex flex-col justify-center">
          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Video API returned an error</p>
                <p className="mt-1">{error}</p>
                <p className="mt-1 opacity-80">{t.dashboard.noCreditDeducted}</p>
              </div>
            </div>
          )}

          {videoUrl ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] overflow-hidden">
              <video src={videoUrl} controls className="w-full bg-black" />
              <div className="p-4 flex justify-end">
                <a
                  href={videoUrl}
                  download={`createx-video-${Date.now()}.mp4`}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium"
                >
                  <Download className="w-4 h-4" />
                  Download MP4
                </a>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-16 text-center">
              <Video className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Video output preview
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Real MP4 output renders here when generated via your configured Gemini Omni API key.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
