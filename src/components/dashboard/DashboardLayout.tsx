import { useState, type ReactNode } from 'react';
import {
  CreditCard,
  FileText,
  FolderOpen,
  Home,
  Image as ImageIcon,
  Layout,
  LayoutGrid,
  LogOut,
  Menu,
  Palette,
  PenTool,
  Presentation,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Type,
  Video,
  X,
} from 'lucide-react';
import { BrandMark } from '@/src/components/common/BrandMark';
import { LanguageSwitcher } from '@/src/components/common/LanguageSwitcher';
import { ThemeToggle } from '@/src/components/common/ThemeToggle';
import { useAuth } from '@/src/contexts/AuthContext';
import { useI18n } from '@/src/i18n';
import type { DashboardSection } from '@/src/types';

interface Props {
  activeSection: DashboardSection;
  onSelectSection: (section: DashboardSection) => void;
  onGoHome: () => void;
  children: ReactNode;
}

export function DashboardLayout({
  activeSection,
  onSelectSection,
  onGoHome,
  children,
}: Props) {
  const { user, entitlement, logout } = useAuth();
  const { t } = useI18n();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems: { id: DashboardSection; label: string; icon: typeof Home }[] = [
    { id: 'overview', label: t.sidebar.overview, icon: Home },
    { id: 'website-builder', label: t.sidebar.websiteBuilder, icon: Layout },
    { id: 'image-generator', label: t.sidebar.imageGenerator, icon: ImageIcon },
    { id: 'poster-maker', label: t.sidebar.posterMaker, icon: Palette },
    { id: 'logo-maker', label: t.sidebar.logoMaker, icon: PenTool },
    { id: 'social-creator', label: t.sidebar.socialCreator, icon: Share2 },
    { id: 'video-creator', label: t.sidebar.videoCreator, icon: Video },
    { id: 'document-creator', label: t.sidebar.documentCreator, icon: FileText },
    { id: 'presentation-creator', label: t.sidebar.presentationCreator, icon: Presentation },
    { id: 'content-writer', label: t.sidebar.contentWriter, icon: Type },
    { id: 'projects', label: t.sidebar.myProjects, icon: FolderOpen },
    { id: 'templates', label: t.sidebar.templates, icon: LayoutGrid },
    { id: 'subscription', label: t.sidebar.subscription, icon: CreditCard },
    { id: 'settings', label: t.sidebar.settings, icon: Settings },
  ];

  if (entitlement?.role === 'admin') {
    navItems.push({ id: 'admin', label: t.sidebar.admin, icon: ShieldCheck });
  }

  const handleNav = (id: DashboardSection) => {
    onSelectSection(id);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#060B18] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-[260px] shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#091022]">
        <div className="h-16 px-5 flex items-center border-b border-slate-200 dark:border-slate-800">
          <button type="button" onClick={onGoHome} className="cursor-pointer">
            <BrandMark />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-600/12 text-blue-600 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          {entitlement && (
            <button
              type="button"
              onClick={() => handleNav('subscription')}
              className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3 hover:border-blue-500 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{t.dashboard.currentPlan}</span>
                <Sparkles className="w-3.5 h-3.5 text-blue-500" />
              </div>
              <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-white tabular-nums">
                {entitlement.hasActiveSubscription
                  ? `${entitlement.daysRemaining}d remaining`
                  : `${entitlement.totalAvailableCredits} credits left`}
              </p>
            </button>
          )}
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="truncate text-slate-600 dark:text-slate-400">{user?.email}</span>
            <button
              type="button"
              onClick={() => void logout()}
              title={t.nav.logout}
              className="p-1.5 rounded-md text-slate-500 hover:text-red-500 cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-[#091022] h-full flex flex-col border-r border-slate-200 dark:border-slate-800 z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <BrandMark />
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-1.5 rounded-lg text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      active
                        ? 'bg-blue-600/12 text-blue-600 dark:text-blue-400'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs truncate text-slate-500">{user?.email}</span>
              <button
                type="button"
                onClick={() => void logout()}
                className="text-xs text-red-500 font-medium"
              >
                {t.nav.logout}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#091022] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
              {navItems.find((i) => i.id === activeSection)?.label || t.sidebar.overview}
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <LanguageSwitcher compact />
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
