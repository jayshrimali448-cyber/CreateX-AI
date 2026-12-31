import { ArrowRight } from 'lucide-react';
import { useI18n } from '@/src/i18n';
import type { DashboardSection, OutputLanguage } from '@/src/types';

interface TemplateItem {
  id: string;
  title: string;
  category: string;
  section: DashboardSection;
  lang: OutputLanguage;
  prompt: string;
}

const TEMPLATES: TemplateItem[] = [
  {
    id: 't_mr_shop',
    title: 'मराठी ऑनलाइन शॉपिंग वेबसाइट',
    category: 'Website Builder',
    section: 'website-builder',
    lang: 'mr',
    prompt: 'माझ्यासाठी एक सुंदर ऑनलाइन शॉपिंग वेबसाइट तयार कर. त्यामध्ये Login, Products, Cart आणि Payment असावे.',
  },
  {
    id: 't_hi_rest',
    title: 'आधुनिक रेस्टोरेंट वेबसाइट',
    category: 'Website Builder',
    section: 'website-builder',
    lang: 'hi',
    prompt: 'मेरे लिए एक आधुनिक रेस्टोरेंट वेबसाइट बनाओ जिसमें ऑनलाइन बुकिंग और मेन्यू हो।',
  },
  {
    id: 't_en_clinic',
    title: 'Hospital & Appointment Portal',
    category: 'Website Builder',
    section: 'website-builder',
    lang: 'en',
    prompt: 'Create a modern hospital website with department cards, doctor profiles, emergency contact bar, and appointment booking form.',
  },
  {
    id: 't_en_college',
    title: 'College Management Dashboard',
    category: 'Web App',
    section: 'website-builder',
    lang: 'en',
    prompt: 'Create a responsive college management dashboard with student directory, attendance summary, fee status table, and notices.',
  },
  {
    id: 't_mr_diwali',
    title: 'दिवाळी सण व सेल पोस्टर',
    category: 'Poster Maker',
    section: 'poster-maker',
    lang: 'mr',
    prompt: 'दिवाळी धमाका सेल पोस्टर तयार करा - सर्व उत्पादनांवर 40% सूट, पारंपारिक सोनेरी आणि गडद निळी थीम.',
  },
  {
    id: 't_hi_event',
    title: 'बिजनेस वर्कशॉप बैनर',
    category: 'Poster Maker',
    section: 'poster-maker',
    lang: 'hi',
    prompt: 'डिजिटल मार्केटिंग वर्कशॉप के लिए आकर्षक पोस्टर बनाओ जिसमें तारीख, स्थान और रजिस्ट्रेशन बटन हो।',
  },
  {
    id: 't_en_resume',
    title: 'Senior Engineer Resume',
    category: 'Document Creator',
    section: 'document-creator',
    lang: 'en',
    prompt: 'Create a clean executive resume for a Full-Stack TypeScript Engineer with 6 years experience in SaaS and cloud systems.',
  },
  {
    id: 't_en_deck',
    title: 'Startup Investor Pitch Deck',
    category: 'Presentation Creator',
    section: 'presentation-creator',
    lang: 'en',
    prompt: 'Create an 8-slide investor pitch deck for a multilingual AI productivity platform built for Indian SMEs.',
  },
];

export function TemplatesView({
  onUseTemplate,
}: {
  onUseTemplate: (section: DashboardSection, prompt: string, lang: OutputLanguage) => void;
}) {
  const { t } = useI18n();

  return (
    <div className="p-5 sm:p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{t.sidebar.templates}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Curated prompt starters in English, मराठी, and हिंदी to launch faster.
        </p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {TEMPLATES.map((tpl) => (
          <div
            key={tpl.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-5 flex flex-col"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
              {tpl.category} · {tpl.lang.toUpperCase()}
            </p>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {tpl.title}
            </h3>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 line-clamp-3 flex-1">
              {tpl.prompt}
            </p>
            <button
              type="button"
              onClick={() => onUseTemplate(tpl.section, tpl.prompt, tpl.lang)}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Use Template
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
