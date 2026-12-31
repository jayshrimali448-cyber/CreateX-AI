import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { ErrorBoundary } from '@/src/components/common/ErrorBoundary';
import { ThemeProvider } from '@/src/contexts/ThemeContext';
import { I18nProvider } from '@/src/i18n';
import { AuthProvider, useAuth } from '@/src/contexts/AuthContext';
import { LandingPage } from '@/src/components/landing/LandingPage';
import { AuthModal, type AuthMode } from '@/src/components/auth/AuthModal';
import { SubscriptionLockModal } from '@/src/components/billing/SubscriptionLockModal';
import { DashboardLayout } from '@/src/components/dashboard/DashboardLayout';
import { OverviewView } from '@/src/components/dashboard/OverviewView';
import { ProjectsView } from '@/src/components/dashboard/ProjectsView';
import { TemplatesView } from '@/src/components/dashboard/TemplatesView';
import { SubscriptionView } from '@/src/components/dashboard/SubscriptionView';
import { SettingsView } from '@/src/components/dashboard/SettingsView';
import { AdminDashboard } from '@/src/components/dashboard/AdminDashboard';
import { WebsiteBuilder } from '@/src/components/tools/WebsiteBuilder';
import { ImageGenerator } from '@/src/components/tools/ImageGenerator';
import { PosterMaker } from '@/src/components/tools/PosterMaker';
import { LogoMaker } from '@/src/components/tools/LogoMaker';
import { SocialMediaCreator } from '@/src/components/tools/SocialMediaCreator';
import { VideoCreator } from '@/src/components/tools/VideoCreator';
import { DocumentCreator } from '@/src/components/tools/DocumentCreator';
import { PresentationCreator } from '@/src/components/tools/PresentationCreator';
import { ContentWriter } from '@/src/components/tools/ContentWriter';
import { listMyProjects } from '@/src/lib/firebase';
import type { DashboardSection, OutputLanguage, ProjectItem } from '@/src/types';

function AppShell() {
  const { user, authReady } = useAuth();
  const [view, setView] = useState<'landing' | 'dashboard'>('landing');
  const [section, setSection] = useState<DashboardSection>('overview');
  const [authModal, setAuthModal] = useState<{ open: boolean; mode: AuthMode }>({
    open: false,
    mode: 'login',
  });

  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [activeProject, setActiveProject] = useState<ProjectItem | null>(null);
  const [seedPrompt, setSeedPrompt] = useState<string>('');
  const [seedLang, setSeedLang] = useState<OutputLanguage>('auto');

  const refreshProjects = useCallback(async () => {
    if (!user) {
      setProjects([]);
      return;
    }
    try {
      const list = await listMyProjects(user.uid);
      setProjects(list);
    } catch (err) {
      console.warn('Could not load projects from Firestore:', err);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      void refreshProjects();
    } else {
      setProjects([]);
    }
  }, [user, refreshProjects]);

  const enterDashboard = (
    targetSection: DashboardSection = 'overview',
    prompt?: string,
    lang?: OutputLanguage
  ) => {
    if (!user) {
      setAuthModal({ open: true, mode: 'signup' });
      return;
    }
    setActiveProject(null);
    setSeedPrompt(prompt || '');
    setSeedLang(lang || 'auto');
    setSection(targetSection);
    setView('dashboard');
  };

  const handleOpenProject = (proj: ProjectItem) => {
    setActiveProject(proj);
    setSeedPrompt('');
    if (proj.category === 'website' || proj.category === 'webapp') setSection('website-builder');
    else if (proj.category === 'poster') setSection('poster-maker');
    else if (proj.category === 'image') setSection('image-generator');
    else if (proj.category === 'logo') setSection('logo-maker');
    else if (proj.category === 'social') setSection('social-creator');
    else if (proj.category === 'document') setSection('document-creator');
    else if (proj.category === 'presentation') setSection('presentation-creator');
    else if (proj.category === 'content') setSection('content-writer');
    else if (proj.category === 'video') setSection('video-creator');
    setView('dashboard');
  };

  const handleProjectSaved = (saved: ProjectItem) => {
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      if (exists) return prev.map((p) => (p.id === saved.id ? saved : p));
      return [saved, ...prev];
    });
  };

  const handleProjectDeleted = (id: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#060B18] text-slate-600 dark:text-slate-300">
        <Loader2 className="w-6 h-6 animate-spin mr-2.5 text-blue-500" />
        <span className="text-sm font-medium">Loading CreateX AI...</span>
      </div>
    );
  }

  return (
    <>
      {view === 'landing' || !user ? (
        <LandingPage
          onOpenAuth={(mode) => setAuthModal({ open: true, mode })}
          onEnterDashboard={enterDashboard}
        />
      ) : (
        <DashboardLayout
          activeSection={section}
          onSelectSection={(next) => {
            setActiveProject(null);
            setSection(next);
          }}
          onGoHome={() => setView('landing')}
        >
          {section === 'overview' && (
            <OverviewView
              projects={projects}
              onNavigate={(sec) => enterDashboard(sec)}
              onOpenProject={handleOpenProject}
            />
          )}
          {section === 'website-builder' && (
            <WebsiteBuilder
              initialProject={activeProject?.category === 'website' || activeProject?.category === 'webapp' ? activeProject : null}
              seedPrompt={seedPrompt}
              seedLang={seedLang}
              onProjectSaved={handleProjectSaved}
              onProjectDeleted={handleProjectDeleted}
            />
          )}
          {section === 'image-generator' && (
            <ImageGenerator seedPrompt={seedPrompt} onProjectSaved={handleProjectSaved} />
          )}
          {section === 'poster-maker' && (
            <PosterMaker
              initialProject={activeProject?.category === 'poster' ? activeProject : null}
              seedPrompt={seedPrompt}
              onProjectSaved={handleProjectSaved}
            />
          )}
          {section === 'logo-maker' && (
            <LogoMaker onProjectSaved={handleProjectSaved} />
          )}
          {section === 'social-creator' && (
            <SocialMediaCreator onProjectSaved={handleProjectSaved} />
          )}
          {section === 'video-creator' && <VideoCreator />}
          {section === 'document-creator' && (
            <DocumentCreator onProjectSaved={handleProjectSaved} />
          )}
          {section === 'presentation-creator' && (
            <PresentationCreator onProjectSaved={handleProjectSaved} />
          )}
          {section === 'content-writer' && (
            <ContentWriter onProjectSaved={handleProjectSaved} />
          )}
          {section === 'projects' && (
            <ProjectsView
              projects={projects}
              onOpenProject={handleOpenProject}
              onRefresh={refreshProjects}
            />
          )}
          {section === 'templates' && (
            <TemplatesView
              onUseTemplate={(sec, prompt, lang) => enterDashboard(sec, prompt, lang)}
            />
          )}
          {section === 'subscription' && <SubscriptionView />}
          {section === 'settings' && <SettingsView />}
          {section === 'admin' && <AdminDashboard />}
        </DashboardLayout>
      )}

      <AuthModal
        open={authModal.open}
        initialMode={authModal.mode}
        onClose={() => setAuthModal({ ...authModal, open: false })}
        onSuccess={() => {
          setAuthModal({ ...authModal, open: false });
          setView('dashboard');
          setSection('overview');
        }}
      />
      <SubscriptionLockModal />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <I18nProvider>
          <AuthProvider>
            <AppShell />
          </AuthProvider>
        </I18nProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
