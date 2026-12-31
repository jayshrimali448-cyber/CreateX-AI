import { useState } from 'react';
import PptxGenJS from 'pptxgenjs';
import { AlertCircle, Download, Loader2, Presentation, Save } from 'lucide-react';
import { apiRequest, ApiError } from '@/src/lib/api';
import { saveProjectToFirestore } from '@/src/lib/firebase';
import { useAuth } from '@/src/contexts/AuthContext';
import { useI18n } from '@/src/i18n';
import type { EntitlementView, OutputLanguage, ProjectItem } from '@/src/types';

interface Slide {
  title: string;
  subtitle: string;
  bullets: string[];
  speakerNotes: string;
}

interface Deck {
  deckTitle: string;
  subtitle: string;
  slides: Slide[];
}

const THEMES = [
  { id: 'Navy Executive', bg: '0B132B', fg: 'FFFFFF', accent: '3B82F6' },
  { id: 'Minimal Light', bg: 'FFFFFF', fg: '0F172A', accent: '2563EB' },
  { id: 'Indigo Studio', bg: '1E1B4B', fg: 'F8FAFC', accent: '818CF8' },
];

export function PresentationCreator({
  onProjectSaved,
}: {
  onProjectSaved: (project: ProjectItem) => void;
}) {
  const { user, setEntitlementFromServer, openSubscriptionLock } = useAuth();
  const { t, language } = useI18n();

  const [prompt, setPrompt] = useState('');
  const [slideCount, setSlideCount] = useState(6);
  const [themeId, setThemeId] = useState(THEMES[0].id);
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>('auto');
  const [deck, setDeck] = useState<Deck | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const theme = THEMES.find((x) => x.id === themeId) || THEMES[0];

  const handleGenerate = async () => {
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ result: Deck; entitlement: EntitlementView }>(
        '/api/ai/presentation/generate',
        {
          method: 'POST',
          body: JSON.stringify({ prompt, slideCount, theme: themeId, outputLanguage }),
        }
      );
      setEntitlementFromServer(res.entitlement);
      setDeck(res.result);
      setActiveSlide(0);
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) openSubscriptionLock();
      else setError(err instanceof Error ? err.message : 'Presentation generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportPptx = async () => {
    if (!deck) return;
    const pptx = new PptxGenJS();
    pptx.layout = 'LAYOUT_16x9';
    pptx.title = deck.deckTitle;

    const cover = pptx.addSlide();
    cover.background = { color: theme.bg };
    cover.addText(deck.deckTitle, {
      x: 0.7, y: 1.8, w: 8.6, h: 1.2,
      fontSize: 34, bold: true, color: theme.fg,
    });
    cover.addText(deck.subtitle || '', {
      x: 0.7, y: 3.1, w: 8.6, h: 0.8,
      fontSize: 16, color: theme.accent,
    });

    for (const s of deck.slides) {
      const slide = pptx.addSlide();
      slide.background = { color: theme.bg };
      slide.addText(s.title, {
        x: 0.6, y: 0.5, w: 8.8, h: 0.8,
        fontSize: 26, bold: true, color: theme.fg,
      });
      if (s.subtitle) {
        slide.addText(s.subtitle, {
          x: 0.6, y: 1.2, w: 8.8, h: 0.4,
          fontSize: 13, color: theme.accent,
        });
      }
      slide.addText(
        s.bullets.map((b) => ({ text: b, options: { bullet: true, breakLine: true } })),
        { x: 0.7, y: 1.9, w: 8.6, h: 3.1, fontSize: 16, color: theme.fg, lineSpacingMultiple: 1.3 }
      );
      if (s.speakerNotes) slide.addNotes(s.speakerNotes);
    }

    await pptx.writeFile({ fileName: `${deck.deckTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'createx-deck'}.pptx` });
  };

  const handleSave = async () => {
    if (!user || !deck) return;
    const saved = await saveProjectToFirestore({
      userId: user.uid,
      title: deck.deckTitle,
      category: 'presentation',
      language,
      prompt,
      summary: `${deck.slides.length} slides · ${themeId}`,
      payload: { ...deck, themeId },
    });
    onProjectSaved(saved);
    setToast(t.dashboard.saved);
    setTimeout(() => setToast(''), 2400);
  };

  const current = deck?.slides[activeSlide];

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{t.sidebar.presentationCreator}</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">Generate editable slide decks and export real PowerPoint (.pptx) files.</p>
        </div>
        {deck && (
          <div className="flex gap-2">
            <button type="button" onClick={() => void handleExportPptx()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"><Download className="w-3.5 h-3.5" />{t.common.exportPptx}</button>
            <button type="button" onClick={() => void handleSave()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium cursor-pointer"><Save className="w-3.5 h-3.5" />{toast || t.common.save}</button>
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 space-y-4 h-fit">
          <textarea rows={4} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Investor pitch deck for an AI EdTech startup serving Indian colleges..." className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Slides</label>
              <input type="number" min={3} max={12} value={slideCount} onChange={(e) => setSlideCount(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Theme</label>
              <select value={themeId} onChange={(e) => setThemeId(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs">
                {THEMES.map((th) => <option key={th.id} value={th.id}>{th.id}</option>)}
              </select>
            </div>
          </div>
          <select value={outputLanguage} onChange={(e) => setOutputLanguage(e.target.value as OutputLanguage)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs">
            <option value="auto">{t.common.autoDetect}</option>
            <option value="en">English</option>
            <option value="mr">मराठी</option>
            <option value="hi">हिंदी</option>
          </select>
          <button type="button" disabled={loading || !prompt.trim()} onClick={() => void handleGenerate()} className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium disabled:opacity-50 cursor-pointer">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Presentation className="w-4 h-4" />}
            {t.common.generate}
          </button>
        </div>

        <div className="lg:col-span-8 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {deck && current ? (
            <>
              <div
                style={{ backgroundColor: `#${theme.bg}`, color: `#${theme.fg}` }}
                className="aspect-[16/9] rounded-xl border border-slate-300 dark:border-slate-700 p-8 sm:p-12 flex flex-col shadow-xl"
              >
                <p style={{ color: `#${theme.accent}` }} className="text-xs font-semibold mb-2 tabular-nums">
                  Slide {activeSlide + 1} / {deck.slides.length}
                </p>
                <input
                  value={current.title}
                  onChange={(e) => {
                    const slides = [...deck.slides];
                    slides[activeSlide] = { ...current, title: e.target.value };
                    setDeck({ ...deck, slides });
                  }}
                  className="font-display text-2xl sm:text-3xl font-bold bg-transparent focus:outline-none mb-2"
                />
                <p style={{ color: `#${theme.accent}` }} className="text-sm mb-6">{current.subtitle}</p>
                <ul className="space-y-3 text-sm sm:text-base list-disc pl-6 flex-1">
                  {current.bullets.map((b, bi) => <li key={bi}>{b}</li>)}
                </ul>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {deck.slides.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveSlide(idx)}
                    className={`px-3.5 py-2 rounded-lg border text-xs whitespace-nowrap shrink-0 cursor-pointer ${
                      idx === activeSlide
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {idx + 1}. {s.title.slice(0, 18)}
                  </button>
                ))}
              </div>
              {current.speakerNotes && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-4 text-xs text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-800 dark:text-slate-200">Speaker Notes:</strong> {current.speakerNotes}
                </div>
              )}
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-16 text-center text-sm text-slate-500">
              Enter your presentation topic to generate editable slides and export PPTX.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
