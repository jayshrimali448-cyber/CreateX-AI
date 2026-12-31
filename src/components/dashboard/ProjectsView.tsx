import { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  ExternalLink,
  Grid,
  List,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import {
  deleteProjectFromFirestore,
  renameProjectInFirestore,
  saveProjectToFirestore,
  toggleFavoriteInFirestore,
} from '@/src/lib/firebase';
import { useAuth } from '@/src/contexts/AuthContext';
import { useI18n } from '@/src/i18n';
import type { ProjectCategory, ProjectItem } from '@/src/types';

interface Props {
  projects: ProjectItem[];
  onOpenProject: (project: ProjectItem) => void;
  onRefresh: () => Promise<void>;
}

const ALL_CATS: ProjectCategory[] = [
  'website',
  'webapp',
  'image',
  'poster',
  'logo',
  'social',
  'video',
  'presentation',
  'document',
  'content',
];

export function ProjectsView({ projects, onOpenProject, onRefresh }: Props) {
  const { user } = useAuth();
  const { t } = useI18n();

  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | ProjectCategory>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name'>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects
      .filter((p) => (catFilter === 'all' ? true : p.category === catFilter))
      .filter(
        (p) =>
          !q ||
          p.title.toLowerCase().includes(q) ||
          p.prompt.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (sortBy === 'name') return a.title.localeCompare(b.title);
        const ta = new Date(a.updatedAt).getTime();
        const tb = new Date(b.updatedAt).getTime();
        return sortBy === 'oldest' ? ta - tb : tb - ta;
      });
  }, [projects, query, catFilter, sortBy]);

  const handleRename = async (id: string) => {
    if (!renameText.trim()) return;
    setBusyId(id);
    try {
      await renameProjectInFirestore(id, renameText.trim());
      setRenamingId(null);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleFavorite = async (p: ProjectItem) => {
    setBusyId(p.id);
    try {
      await toggleFavoriteInFirestore(p.id, !p.favorite);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicate = async (p: ProjectItem) => {
    if (!user) return;
    setBusyId(p.id);
    try {
      await saveProjectToFirestore({
        userId: user.uid,
        title: `${p.title} (Copy)`,
        category: p.category,
        language: p.language,
        prompt: p.prompt,
        summary: p.summary,
        payload: JSON.parse(p.payloadJson || '{}'),
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteProjectFromFirestore(id);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleDownload = (p: ProjectItem) => {
    const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'project'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{t.projects.title}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t.projects.subtitle}</p>
      </div>

      {/* Controls */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.projects.searchPlaceholder}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1528] pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value as 'all' | ProjectCategory)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1528] px-3 py-2 text-xs">
            <option value="all">{t.projects.allTypes}</option>
            {ALL_CATS.map((c) => <option key={c} value={c}>{t.categories[c]}</option>)}
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'name')} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1528] px-3 py-2 text-xs">
            <option value="newest">{t.projects.sortNewest}</option>
            <option value="oldest">{t.projects.sortOldest}</option>
            <option value="name">{t.projects.sortName}</option>
          </select>
          <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 p-0.5 bg-white dark:bg-[#0D1528]">
            <button type="button" onClick={() => setViewMode('grid')} aria-label={t.projects.gridView} className={`p-1.5 rounded-md cursor-pointer ${viewMode === 'grid' ? 'bg-blue-600 text-white' : 'text-slate-500'}`}><Grid className="w-4 h-4" /></button>
            <button type="button" onClick={() => setViewMode('list')} aria-label={t.projects.listView} className={`p-1.5 rounded-md cursor-pointer ${viewMode === 'list' ? 'bg-blue-600 text-white' : 'text-slate-500'}`}><List className="w-4 h-4" /></button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-16 text-center">
          <h3 className="font-medium text-slate-900 dark:text-white text-sm">{t.projects.emptyTitle}</h3>
          <p className="mt-1 text-xs text-slate-500">{t.projects.emptyDesc}</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => (
            <div key={p.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  <span>{t.categories[p.category]}</span>
                  <span className="mx-1.5">·</span>
                  <span>{new Date(p.updatedAt).toLocaleDateString()}</span>
                </div>
                <button
                  type="button"
                  disabled={busyId === p.id}
                  onClick={() => void handleFavorite(p)}
                  aria-label={t.projects.favorite}
                  className="cursor-pointer"
                >
                  <Star className={`w-4 h-4 ${p.favorite ? 'fill-amber-400 text-amber-400' : 'text-slate-400'}`} />
                </button>
              </div>

              {renamingId === p.id ? (
                <div className="flex gap-2">
                  <input value={renameText} onChange={(e) => setRenameText(e.target.value)} className="flex-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-sm" />
                  <button type="button" onClick={() => void handleRename(p.id)} className="px-2.5 py-1 rounded bg-blue-600 text-white text-xs cursor-pointer">Save</button>
                </div>
              ) : (
                <h3
                  onDoubleClick={() => { setRenamingId(p.id); setRenameText(p.title); }}
                  className="font-display text-base font-semibold text-slate-900 dark:text-white truncate"
                >
                  {p.title}
                </h3>
              )}

              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 flex-1">
                {p.summary || p.prompt}
              </p>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onOpenProject(p)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {t.projects.open}
                </button>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => handleDownload(p)} title="Download JSON" className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><Download className="w-3.5 h-3.5" /></button>
                  <button type="button" disabled={busyId === p.id} onClick={() => void handleDuplicate(p)} title={t.projects.duplicate} className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><Copy className="w-3.5 h-3.5" /></button>
                  <button type="button" disabled={busyId === p.id} onClick={() => void handleDelete(p.id)} title={t.projects.delete} className="p-1.5 rounded text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-medium">Title</th>
                <th className="py-3 px-4 font-medium">Type</th>
                <th className="py-3 px-4 font-medium">Language</th>
                <th className="py-3 px-4 font-medium">Updated</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{p.title}</td>
                  <td className="py-3 px-4 text-xs text-slate-500">{t.categories[p.category]}</td>
                  <td className="py-3 px-4 text-xs uppercase text-slate-500">{p.language}</td>
                  <td className="py-3 px-4 text-xs text-slate-500 tabular-nums">{new Date(p.updatedAt).toLocaleDateString()}</td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                    <button type="button" onClick={() => onOpenProject(p)} className="text-xs text-blue-600 dark:text-blue-400 font-medium cursor-pointer">{t.projects.open}</button>
                    <button type="button" onClick={() => void handleDuplicate(p)} className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer">{t.projects.duplicate}</button>
                    <button type="button" onClick={() => void handleDelete(p.id)} className="text-xs text-red-500 cursor-pointer">{t.projects.delete}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
