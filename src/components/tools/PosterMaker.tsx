import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { jsPDF } from 'jspdf';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Circle,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  Redo2,
  Save,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import { apiRequest, ApiError } from '@/src/lib/api';
import { saveProjectToFirestore } from '@/src/lib/firebase';
import { useAuth } from '@/src/contexts/AuthContext';
import { useI18n } from '@/src/i18n';
import type { EntitlementView, OutputLanguage, ProjectItem } from '@/src/types';

const CATEGORIES = [
  'Business promotion',
  'Birthday',
  'Wedding',
  'Festival',
  'Education',
  'Event',
  'Restaurant',
  'Product advertisement',
  'Sale and discount',
  'Social awareness',
  'Political campaign',
  'Real estate',
];

const ASPECTS = [
  { id: '3:4', label: 'Poster 3:4', w: 480, h: 640 },
  { id: '1:1', label: 'Square 1:1', w: 540, h: 540 },
  { id: '9:16', label: 'Story 9:16', w: 360, h: 640 },
  { id: '16:9', label: 'Banner 16:9', w: 640, h: 360 },
  { id: '4:5', label: 'Portrait 4:5', w: 480, h: 600 },
];

const FONTS = [
  { label: 'Outfit (Display)', value: 'Outfit, "Noto Sans Devanagari", sans-serif' },
  { label: 'Plus Jakarta Sans', value: '"Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif' },
  { label: 'Noto Sans Devanagari', value: '"Noto Sans Devanagari", sans-serif' },
  { label: 'Georgia Serif', value: 'Georgia, "Noto Sans Devanagari", serif' },
];

interface CanvasElement {
  id: string;
  type: 'text' | 'rect' | 'circle' | 'image';
  x: number; // %
  y: number; // %
  w: number; // %
  h: number; // %
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  color?: string;
  bgColor?: string;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
  opacity?: number;
  borderRadius?: number;
  src?: string;
}

interface PosterDoc {
  title: string;
  aspectId: string;
  bgStart: string;
  bgEnd: string;
  elements: CanvasElement[];
}

const DEFAULT_DOC: PosterDoc = {
  title: 'Grand Launch Poster',
  aspectId: '3:4',
  bgStart: '#0B132B',
  bgEnd: '#1E3A8A',
  elements: [
    {
      id: 'el_accent',
      type: 'circle',
      x: 68,
      y: -8,
      w: 50,
      h: 38,
      bgColor: '#4F46E5',
      opacity: 0.35,
    },
    {
      id: 'el_kicker',
      type: 'text',
      x: 10,
      y: 12,
      w: 80,
      h: 8,
      text: 'SPECIAL EVENT · 2026',
      fontSize: 13,
      fontFamily: '"Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif',
      color: '#93C5FD',
      align: 'left',
      bold: true,
    },
    {
      id: 'el_head',
      type: 'text',
      x: 10,
      y: 22,
      w: 82,
      h: 22,
      text: 'Design & Innovation Summit',
      fontSize: 38,
      fontFamily: 'Outfit, "Noto Sans Devanagari", sans-serif',
      color: '#FFFFFF',
      align: 'left',
      bold: true,
    },
    {
      id: 'el_sub',
      type: 'text',
      x: 10,
      y: 48,
      w: 78,
      h: 14,
      text: 'Join creators, founders, and engineers for live workshops and showcases.',
      fontSize: 16,
      fontFamily: '"Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif',
      color: '#CBD5E1',
      align: 'left',
      bold: false,
    },
    {
      id: 'el_cta_bg',
      type: 'rect',
      x: 10,
      y: 72,
      w: 44,
      h: 9,
      bgColor: '#2563EB',
      borderRadius: 10,
      opacity: 1,
    },
    {
      id: 'el_cta_txt',
      type: 'text',
      x: 10,
      y: 74,
      w: 44,
      h: 6,
      text: 'Register Today',
      fontSize: 15,
      fontFamily: 'Outfit, "Noto Sans Devanagari", sans-serif',
      color: '#FFFFFF',
      align: 'center',
      bold: true,
    },
  ],
};

interface Props {
  initialProject?: ProjectItem | null;
  seedPrompt?: string;
  onProjectSaved: (project: ProjectItem) => void;
}

export function PosterMaker({ initialProject, seedPrompt, onProjectSaved }: Props) {
  const { user, setEntitlementFromServer, openSubscriptionLock } = useAuth();
  const { t, language } = useI18n();

  const [doc, setDoc] = useState<PosterDoc>(DEFAULT_DOC);
  const [history, setHistory] = useState<PosterDoc[]>([]);
  const [future, setFuture] = useState<PosterDoc[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>('el_head');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [prompt, setPrompt] = useState(seedPrompt || '');
  const [outputLanguage, setOutputLanguage] = useState<OutputLanguage>('auto');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [projectId, setProjectId] = useState<string | undefined>(initialProject?.id);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    id: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  useEffect(() => {
    if (!initialProject) return;
    try {
      const parsed = JSON.parse(initialProject.payloadJson) as PosterDoc;
      if (Array.isArray(parsed.elements)) {
        setDoc(parsed);
        setProjectId(initialProject.id);
      }
    } catch {
      // ignore invalid
    }
  }, [initialProject]);

  const aspect = ASPECTS.find((a) => a.id === doc.aspectId) || ASPECTS[0];
  const selected = doc.elements.find((e) => e.id === selectedId) || null;

  const commitDoc = (next: PosterDoc) => {
    setHistory((h) => [...h.slice(-24), doc]);
    setFuture([]);
    setDoc(next);
  };

  const undo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [doc, ...f.slice(0, 24)]);
    setDoc(prev);
  };

  const redo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h.slice(-24), doc]);
    setDoc(next);
  };

  const updateElement = (id: string, patch: Partial<CanvasElement>, recordHistory = false) => {
    const next: PosterDoc = {
      ...doc,
      elements: doc.elements.map((el) => (el.id === id ? { ...el, ...patch } : el)),
    };
    if (recordHistory) commitDoc(next);
    else setDoc(next);
  };

  const handlePointerDown = (
    e: ReactPointerEvent,
    el: CanvasElement,
    mode: 'move' | 'resize'
  ) => {
    e.stopPropagation();
    setSelectedId(el.id);
    setHistory((h) => [...h.slice(-24), doc]);
    setFuture([]);
    dragRef.current = {
      id: el.id,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.w,
      origH: el.h,
    };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: ReactPointerEvent) => {
    const drag = dragRef.current;
    const box = canvasRef.current?.getBoundingClientRect();
    if (!drag || !box) return;
    const dxPct = ((e.clientX - drag.startX) / box.width) * 100;
    const dyPct = ((e.clientY - drag.startY) / box.height) * 100;
    if (drag.mode === 'move') {
      updateElement(drag.id, {
        x: Math.max(-20, Math.min(95, drag.origX + dxPct)),
        y: Math.max(-20, Math.min(95, drag.origY + dyPct)),
      });
    } else {
      updateElement(drag.id, {
        w: Math.max(8, Math.min(110, drag.origW + dxPct)),
        h: Math.max(4, Math.min(110, drag.origH + dyPct)),
      });
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const addElement = (type: CanvasElement['type']) => {
    const id = `el_${Date.now()}`;
    const base: CanvasElement =
      type === 'text'
        ? {
            id,
            type,
            x: 15,
            y: 42,
            w: 70,
            h: 12,
            text: 'New Text Layer',
            fontSize: 24,
            fontFamily: FONTS[0].value,
            color: '#FFFFFF',
            align: 'center',
            bold: true,
          }
        : type === 'circle'
          ? { id, type, x: 35, y: 35, w: 28, h: 22, bgColor: '#6366F1', opacity: 0.7 }
          : { id, type: 'rect', x: 20, y: 40, w: 60, h: 16, bgColor: '#2563EB', borderRadius: 12, opacity: 0.9 };
    commitDoc({ ...doc, elements: [...doc.elements, base] });
    setSelectedId(id);
  };

  const handleUploadImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const id = `img_${Date.now()}`;
      commitDoc({
        ...doc,
        elements: [
          ...doc.elements,
          { id, type: 'image', x: 25, y: 20, w: 40, h: 30, src: String(reader.result || ''), opacity: 1 },
        ],
      });
      setSelectedId(id);
    };
    reader.readAsDataURL(file);
  };

  const moveLayer = (dir: 'up' | 'down') => {
    if (!selectedId) return;
    const idx = doc.elements.findIndex((e) => e.id === selectedId);
    if (idx < 0) return;
    const next = [...doc.elements];
    const target = dir === 'up' ? idx + 1 : idx - 1;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    commitDoc({ ...doc, elements: next });
  };

  const duplicateLayer = () => {
    if (!selected) return;
    const copy: CanvasElement = { ...selected, id: `el_${Date.now()}`, x: selected.x + 3, y: selected.y + 3 };
    commitDoc({ ...doc, elements: [...doc.elements, copy] });
    setSelectedId(copy.id);
  };

  const deleteLayer = () => {
    if (!selectedId) return;
    commitDoc({ ...doc, elements: doc.elements.filter((e) => e.id !== selectedId) });
    setSelectedId(null);
  };

  const handleAiGenerate = async () => {
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{
        result: {
          title: string;
          backgroundColor: string;
          accentColor: string;
          secondaryColor: string;
          textColor: string;
          headline: string;
          subheadline: string;
          bodyText: string;
          ctaText: string;
          footerNote: string;
          badgeText: string;
        };
        entitlement: EntitlementView;
      }>('/api/ai/poster/generate', {
        method: 'POST',
        body: JSON.stringify({
          prompt: prompt.trim(),
          category,
          aspectRatio: doc.aspectId,
          outputLanguage,
        }),
      });
      setEntitlementFromServer(res.entitlement);
      const bp = res.result;
      commitDoc({
        ...doc,
        title: bp.title || 'AI Poster',
        bgStart: bp.backgroundColor || '#0B132B',
        bgEnd: bp.secondaryColor || '#1E3A8A',
        elements: [
          { id: 'bg_orb', type: 'circle', x: 64, y: -10, w: 54, h: 40, bgColor: bp.accentColor || '#6366F1', opacity: 0.35 },
          { id: 'badge', type: 'text', x: 9, y: 9, w: 80, h: 7, text: bp.badgeText, fontSize: 13, fontFamily: FONTS[1].value, color: bp.accentColor || '#93C5FD', align: 'left', bold: true },
          { id: 'head', type: 'text', x: 9, y: 19, w: 82, h: 22, text: bp.headline, fontSize: 38, fontFamily: FONTS[0].value, color: bp.textColor || '#FFFFFF', align: 'left', bold: true },
          { id: 'sub', type: 'text', x: 9, y: 44, w: 80, h: 12, text: bp.subheadline, fontSize: 18, fontFamily: FONTS[1].value, color: '#E2E8F0', align: 'left', bold: false },
          { id: 'body', type: 'text', x: 9, y: 58, w: 80, h: 11, text: bp.bodyText, fontSize: 14, fontFamily: FONTS[1].value, color: '#CBD5E1', align: 'left', bold: false },
          { id: 'cta_bg', type: 'rect', x: 9, y: 74, w: 46, h: 9, bgColor: bp.accentColor || '#2563EB', borderRadius: 10, opacity: 1 },
          { id: 'cta_txt', type: 'text', x: 9, y: 76, w: 46, h: 6, text: bp.ctaText, fontSize: 15, fontFamily: FONTS[0].value, color: '#FFFFFF', align: 'center', bold: true },
          { id: 'footer', type: 'text', x: 9, y: 89, w: 82, h: 6, text: bp.footerNote, fontSize: 12, fontFamily: FONTS[1].value, color: '#94A3B8', align: 'left', bold: false },
        ],
      });
      setSelectedId('head');
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) openSubscriptionLock();
      else setError(err instanceof Error ? err.message : 'Poster generation failed.');
    } finally {
      setLoading(false);
    }
  };

  // Render exact poster onto high-res HTML5 canvas for PNG / JPG / PDF export (perfect Devanagari shaping!)
  const renderToCanvas = async (): Promise<HTMLCanvasElement> => {
    const scale = 2;
    const W = aspect.w * scale;
    const H = aspect.h * scale;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, doc.bgStart);
    grad.addColorStop(1, doc.bgEnd);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    for (const el of doc.elements) {
      const x = (el.x / 100) * W;
      const y = (el.y / 100) * H;
      const w = (el.w / 100) * W;
      const h = (el.h / 100) * H;
      ctx.save();
      ctx.globalAlpha = el.opacity ?? 1;

      if (el.type === 'rect') {
        const r = (el.borderRadius ?? 0) * scale;
        ctx.fillStyle = el.bgColor || '#2563EB';
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fill();
      } else if (el.type === 'circle') {
        ctx.fillStyle = el.bgColor || '#6366F1';
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (el.type === 'image' && el.src) {
        await new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            ctx.drawImage(img, x, y, w, h);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = el.src!;
        });
      } else if (el.type === 'text' && el.text) {
        const size = (el.fontSize || 20) * scale;
        ctx.font = `${el.bold ? '700' : '400'} ${size}px ${el.fontFamily || FONTS[0].value}`;
        ctx.fillStyle = el.color || '#FFFFFF';
        ctx.textBaseline = 'top';
        const align = el.align || 'left';
        ctx.textAlign = align;
        const anchorX = align === 'center' ? x + w / 2 : align === 'right' ? x + w : x;
        const words = el.text.split(' ');
        let line = '';
        let lineY = y;
        const lineHeight = size * 1.25;
        for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > w && line) {
            ctx.fillText(line, anchorX, lineY);
            line = word;
            lineY += lineHeight;
          } else {
            line = test;
          }
        }
        if (line) ctx.fillText(line, anchorX, lineY);
      }
      ctx.restore();
    }
    return canvas;
  };

  const handleExport = async (format: 'png' | 'jpg' | 'pdf') => {
    const canvas = await renderToCanvas();
    const safeName = doc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'createx-poster';
    if (format === 'pdf') {
      const pdf = new jsPDF({
        orientation: aspect.w >= aspect.h ? 'landscape' : 'portrait',
        unit: 'px',
        format: [aspect.w, aspect.h],
      });
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, aspect.w, aspect.h);
      pdf.save(`${safeName}.pdf`);
    } else {
      const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
      const a = document.createElement('a');
      a.href = canvas.toDataURL(mime, 0.92);
      a.download = `${safeName}.${format}`;
      a.click();
    }
  };

  const handleSave = async () => {
    if (!user) return;
    try {
      const saved = await saveProjectToFirestore({
        id: projectId,
        userId: user.uid,
        title: doc.title,
        category: 'poster',
        language,
        prompt: prompt || doc.title,
        summary: `${category} · ${doc.aspectId}`,
        payload: doc,
      });
      setProjectId(saved.id);
      onProjectSaved(saved);
      setToast(t.dashboard.saved);
      setTimeout(() => setToast(''), 2400);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save poster.');
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1600px] mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <input
            type="text"
            value={doc.title}
            onChange={(e) => setDoc({ ...doc, title: e.target.value })}
            className="font-display text-xl font-bold bg-transparent border-b border-transparent focus:border-blue-500 focus:outline-none text-slate-900 dark:text-white"
          />
          {toast && <span className="text-xs text-emerald-500 font-medium">{toast}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={undo} disabled={history.length === 0} title="Undo" className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-35 cursor-pointer"><Undo2 className="w-4 h-4" /></button>
          <button type="button" onClick={redo} disabled={future.length === 0} title="Redo" className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-35 cursor-pointer"><Redo2 className="w-4 h-4" /></button>
          <button type="button" onClick={() => void handleSave()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium cursor-pointer"><Save className="w-3.5 h-3.5" />{t.common.save}</button>
          <button type="button" onClick={() => void handleExport('png')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"><Download className="w-3.5 h-3.5" />PNG</button>
          <button type="button" onClick={() => void handleExport('jpg')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer">JPG</button>
          <button type="button" onClick={() => void handleExport('pdf')} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer">PDF</button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid xl:grid-cols-12 gap-5 items-start">
        {/* Left AI + Elements Toolbar */}
        <div className="xl:col-span-3 space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-4">
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">AI Poster Generator</h3>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs">
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={outputLanguage} onChange={(e) => setOutputLanguage(e.target.value as OutputLanguage)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs">
              <option value="auto">{t.common.autoDetect}</option>
              <option value="en">English</option>
              <option value="mr">मराठी</option>
              <option value="hi">हिंदी</option>
            </select>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="दिवाळी सेल पोस्टर 50% सूट..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-xs"
            />
            <button
              type="button"
              disabled={loading || !prompt.trim()}
              onClick={() => void handleAiGenerate()}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {t.common.generate}
            </button>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">Add Elements</h3>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => addElement('text')} className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:border-blue-500 cursor-pointer"><Type className="w-3.5 h-3.5" />Text</button>
              <button type="button" onClick={() => addElement('rect')} className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:border-blue-500 cursor-pointer"><Square className="w-3.5 h-3.5" />Shape</button>
              <button type="button" onClick={() => addElement('circle')} className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:border-blue-500 cursor-pointer"><Circle className="w-3.5 h-3.5" />Circle</button>
              <label className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs hover:border-blue-500 cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5" />Photo/Logo
                <input type="file" accept="image/*" onChange={handleUploadImage} className="hidden" />
              </label>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">Canvas & Background</h3>
            <select value={doc.aspectId} onChange={(e) => commitDoc({ ...doc, aspectId: e.target.value })} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs">
              {ASPECTS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
            <div className="flex items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5 flex-1">
                <span>Start</span>
                <input type="color" value={doc.bgStart} onChange={(e) => setDoc({ ...doc, bgStart: e.target.value })} className="w-7 h-7 rounded cursor-pointer" />
              </label>
              <label className="flex items-center gap-1.5 flex-1">
                <span>End</span>
                <input type="color" value={doc.bgEnd} onChange={(e) => setDoc({ ...doc, bgEnd: e.target.value })} className="w-7 h-7 rounded cursor-pointer" />
              </label>
            </div>
          </div>
        </div>

        {/* Center Interactive Drag-and-Drop Canvas */}
        <div className="xl:col-span-6 flex justify-center items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-200/60 dark:bg-[#050914] p-4 sm:p-8 overflow-auto">
          <div
            ref={canvasRef}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onClick={() => setSelectedId(null)}
            style={{
              width: aspect.w,
              height: aspect.h,
              background: `linear-gradient(135deg, ${doc.bgStart}, ${doc.bgEnd})`,
            }}
            className="relative overflow-hidden shadow-2xl select-none shrink-0 rounded-sm touch-none"
          >
            {doc.elements.map((el) => {
              const isSel = el.id === selectedId;
              return (
                <div
                  key={el.id}
                  onPointerDown={(e) => handlePointerDown(e, el, 'move')}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    left: `${el.x}%`,
                    top: `${el.y}%`,
                    width: `${el.w}%`,
                    height: `${el.h}%`,
                    opacity: el.opacity ?? 1,
                    backgroundColor: el.type === 'rect' || el.type === 'circle' ? el.bgColor : undefined,
                    borderRadius: el.type === 'circle' ? '9999px' : `${el.borderRadius ?? 0}px`,
                    color: el.color,
                    fontSize: el.fontSize ? `${el.fontSize}px` : undefined,
                    fontFamily: el.fontFamily,
                    fontWeight: el.bold ? 700 : 400,
                    textAlign: el.align,
                    lineHeight: 1.22,
                  }}
                  className={`absolute cursor-move ${isSel ? 'ring-2 ring-blue-400' : 'hover:ring-1 hover:ring-white/40'}`}
                >
                  {el.type === 'text' && (
                    <div className="w-full h-full break-words whitespace-pre-wrap">{el.text}</div>
                  )}
                  {el.type === 'image' && el.src && (
                    <img src={el.src} alt="" draggable={false} className="w-full h-full object-contain pointer-events-none" />
                  )}
                  {isSel && (
                    <div
                      onPointerDown={(e) => handlePointerDown(e, el, 'resize')}
                      className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 rounded-full bg-blue-500 border-2 border-white cursor-nwse-resize"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Properties & Layers Panel */}
        <div className="xl:col-span-3 space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">Element Inspector</h3>
            {selected && (
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => moveLayer('up')} title="Bring forward" className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={() => moveLayer('down')} title="Send back" className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={duplicateLayer} title="Duplicate" className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><Copy className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={deleteLayer} title="Delete" className="p-1 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            )}
          </div>

          {selected ? (
            <div className="space-y-3 text-xs">
              {selected.type === 'text' && (
                <>
                  <textarea
                    rows={3}
                    value={selected.text || ''}
                    onChange={(e) => updateElement(selected.id, { text: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2"
                  />
                  <select
                    value={selected.fontFamily || FONTS[0].value}
                    onChange={(e) => updateElement(selected.id, { fontFamily: e.target.value }, true)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5"
                  >
                    {FONTS.map((f) => <option key={f.label} value={f.value}>{f.label}</option>)}
                  </select>
                  <div className="flex items-center gap-2">
                    <label className="flex-1">
                      Size
                      <input type="number" min={10} max={96} value={selected.fontSize || 20} onChange={(e) => updateElement(selected.id, { fontSize: Number(e.target.value) })} className="mt-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1" />
                    </label>
                    <label>
                      Color
                      <input type="color" value={selected.color || '#FFFFFF'} onChange={(e) => updateElement(selected.id, { color: e.target.value })} className="mt-1 block w-9 h-7 rounded cursor-pointer" />
                    </label>
                  </div>
                  <div className="flex items-center gap-1">
                    {(['left', 'center', 'right'] as const).map((al) => (
                      <button
                        key={al}
                        type="button"
                        onClick={() => updateElement(selected.id, { align: al }, true)}
                        className={`flex-1 py-1.5 rounded border flex justify-center cursor-pointer ${selected.align === al ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-300 dark:border-slate-700'}`}
                      >
                        {al === 'left' ? <AlignLeft className="w-3.5 h-3.5" /> : al === 'center' ? <AlignCenter className="w-3.5 h-3.5" /> : <AlignRight className="w-3.5 h-3.5" />}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => updateElement(selected.id, { bold: !selected.bold }, true)}
                      className={`px-3 py-1.5 rounded border font-bold cursor-pointer ${selected.bold ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-300 dark:border-slate-700'}`}
                    >
                      B
                    </button>
                  </div>
                </>
              )}

              {(selected.type === 'rect' || selected.type === 'circle') && (
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2">
                    Fill
                    <input type="color" value={selected.bgColor || '#2563EB'} onChange={(e) => updateElement(selected.id, { bgColor: e.target.value })} className="w-8 h-8 rounded cursor-pointer" />
                  </label>
                  {selected.type === 'rect' && (
                    <label className="flex-1">
                      Radius
                      <input type="range" min={0} max={40} value={selected.borderRadius ?? 0} onChange={(e) => updateElement(selected.id, { borderRadius: Number(e.target.value) })} className="w-full" />
                    </label>
                  )}
                </div>
              )}

              <label className="block">
                Opacity ({Math.round((selected.opacity ?? 1) * 100)}%)
                <input type="range" min={0.1} max={1} step={0.05} value={selected.opacity ?? 1} onChange={(e) => updateElement(selected.id, { opacity: Number(e.target.value) })} className="w-full mt-1" />
              </label>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Click any element on the canvas to drag, resize, or customize it.</p>
          )}

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">Layers</h3>
            <div className="max-h-48 overflow-y-auto space-y-1">
              {[...doc.elements].reverse().map((el) => (
                <button
                  key={el.id}
                  type="button"
                  onClick={() => setSelectedId(el.id)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs truncate cursor-pointer ${
                    el.id === selectedId
                      ? 'bg-blue-600/15 text-blue-600 dark:text-blue-400 font-medium'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-900'
                  }`}
                >
                  {el.type === 'text' ? el.text || 'Text' : el.type === 'image' ? 'Image Layer' : el.type === 'circle' ? 'Circle Shape' : 'Rectangle Shape'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
