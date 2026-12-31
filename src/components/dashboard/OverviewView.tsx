import {
  ArrowRight,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Layout,
  Palette,
  PenTool,
  Presentation,
  Share2,
  Type,
  Video,
} from 'lucide-react';
import { useAuth } from '@/src/contexts/AuthContext';
import { useI18n } from '@/src/i18n';
import type { DashboardSection, ProjectItem } from '@/src/types';

interface Props {
  projects: ProjectItem[];
  onNavigate: (section: DashboardSection) => void;
  onOpenProject: (project: ProjectItem) => void;
}

export function OverviewView({ projects, onNavigate, onOpenProject }: Props) {
  const { user, entitlement, pricing } = useAuth();
  const { t } = useI18n();

  const shortcuts: { id: DashboardSection; label: string; icon: typeof Layout }[] = [
    { id: 'website-builder', label: t.categories.website, icon: Layout },
    { id: 'image-generator', label: t.categories.image, icon: ImageIcon },
    { id: 'poster-maker', label: t.categories.poster, icon: Palette },
    { id: 'logo-maker', label: t.categories.logo, icon: PenTool },
    { id: 'social-creator', label: t.categories.social, icon: Share2 },
    { id: 'presentation-creator', label: t.categories.presentation, icon: Presentation },
    { id: 'document-creator', label: t.categories.document, icon: FileText },
    { id: 'content-writer', label: t.categories.content, icon: Type },
    { id: 'video-creator', label: t.categories.video, icon: Video },
  ];

  const planLabel = entitlement?.hasActiveSubscription
    ? entitlement.planId === 'quarterly_249'
      ? `${t.landing.quarterlyPlanTitle} (₹${pricing.plans.quarterly_249.priceInr})`
      : `${t.landing.monthlyPlanTitle} (₹${pricing.plans.monthly_99.priceInr})`
    : t.landing.freePlanTitle;

  const recent = projects.slice(0, 6);

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          {t.dashboard.welcomeBack}, {user?.displayName?.split(' ')[0] || 'Creator'}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {t.dashboard.overviewSubtitle}
        </p>
      </div>

      {entitlement && !entitlement.canGenerate && (
        <div className="rounded-xl border border-amber-400/60 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm text-amber-900 dark:text-amber-200">
            {t.dashboard.creditsExhaustedBanner}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('subscription')}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.dashboard.upgradePlan}
          </button>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.totalProjects}</p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {projects.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.availableCredits}</p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {entitlement?.hasActiveSubscription
              ? '∞'
              : entitlement?.totalAvailableCredits ?? 2}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.currentPlan}</p>
          <p className="mt-2 font-display text-lg font-semibold text-slate-900 dark:text-white truncate">
            {planLabel}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.dashboard.daysRemaining}</p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {entitlement?.hasActiveSubscription ? entitlement.daysRemaining : '—'}
          </p>
        </div>
      </div>

      {/* Quick Create Shortcuts */}
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mb-4">
          {t.dashboard.quickCreate}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {shortcuts.map((sc) => {
            const Icon = sc.icon;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onNavigate(sc.id)}
                className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-4 text-left hover:border-blue-500/70 transition-colors cursor-pointer"
              >
                <Icon className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                  {sc.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Recent Creations */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            {t.dashboard.recentCreations}
          </h2>
          {projects.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              {t.dashboard.viewAllProjects}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {recent.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
            <FolderOpen className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <h3 className="font-medium text-slate-900 dark:text-white text-sm">
              {t.dashboard.noProjectsYet}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              {t.dashboard.noProjectsDesc}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('website-builder')}
              className="mt-4 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium cursor-pointer"
            >
              {t.dashboard.startCreating}
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {recent.map((proj) => (
              <button
                key={proj.id}
                type="button"
                onClick={() => onOpenProject(proj)}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 hover:border-blue-500/70 transition-colors cursor-pointer"
              >
                <div className="text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                  <span>{t.categories[proj.category]}</span>
                  <span className="mx-1.5">·</span>
                  <span>{new Date(proj.updatedAt).toLocaleDateString()}</span>
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white truncate">
                  {proj.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                  {proj.summary || proj.prompt}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
