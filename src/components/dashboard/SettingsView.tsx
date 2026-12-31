import { useState } from 'react';
import { CheckCircle2, LogOut, Moon, Sun } from 'lucide-react';
import { useI18n } from '@/src/i18n';
import { useAuth } from '@/src/contexts/AuthContext';
import { useTheme } from '@/src/contexts/ThemeContext';
import type { Language } from '@/src/types';

const LANGS: { code: Language; native: string; label: string; sample: string }[] = [
  { code: 'en', native: 'English', label: 'English (Default)', sample: 'Create Anything With AI. Build Everything Faster.' },
  { code: 'mr', native: 'मराठी', label: 'Marathi (Devanagari)', sample: 'AI सह काहीही तयार करा. सर्व काही अधिक वेगाने बनवा.' },
  { code: 'hi', native: 'हिंदी', label: 'Hindi (Devanagari)', sample: 'AI के साथ कुछ भी बनाएं। सब कुछ तेज़ी से तैयार करें।' },
];

export function SettingsView() {
  const { t, language } = useI18n();
  const { user, entitlement, updateLanguagePreference, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [selectedLang, setSelectedLang] = useState<Language>(language);
  const [savedMsg, setSavedMsg] = useState('');

  const handleSaveLang = async () => {
    await updateLanguagePreference(selectedLang);
    setSavedMsg(t.settings.languageSaved);
    setTimeout(() => setSavedMsg(''), 2500);
  };

  const preview = LANGS.find((l) => l.code === selectedLang) || LANGS[0];

  return (
    <div className="p-5 sm:p-8 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{t.settings.title}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t.settings.subtitle}</p>
      </div>

      {/* Language Settings */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            {t.settings.languageSectionTitle}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            {t.settings.languageSectionDesc}
          </p>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          {LANGS.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setSelectedLang(l.code)}
              className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                selectedLang === l.code
                  ? 'border-blue-600 bg-blue-600/8'
                  : 'border-slate-200 dark:border-slate-800 hover:border-blue-500/50'
              }`}
            >
              <p className="font-display text-lg font-semibold text-slate-900 dark:text-white">{l.native}</p>
              <p className="text-xs text-slate-500 mt-0.5">{l.label}</p>
            </button>
          ))}
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
          <p className="text-[11px] text-slate-500 mb-1">Preview ({preview.native})</p>
          <p className="font-display text-base font-medium text-slate-900 dark:text-white">{preview.sample}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleSaveLang()}
            className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium cursor-pointer"
          >
            {t.settings.saveLanguage}
          </button>
          {savedMsg && (
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              {savedMsg}
            </span>
          )}
        </div>
      </div>

      {/* Theme Appearance */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          {t.settings.appearanceTitle}
        </h2>
        <div className="grid grid-cols-2 gap-3 max-w-sm">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`flex items-center justify-center gap-2 py-3 rounded-lg border text-sm font-medium cursor-pointer ${
              theme === 'light' ? 'border-blue-600 bg-blue-600/10 text-blue-600' : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <Sun className="w-4 h-4" />
            {t.settings.lightMode}
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`flex items-center justify-center gap-2 py-3 rounded-lg border text-sm font-medium cursor-pointer ${
              theme === 'dark' ? 'border-blue-600 bg-blue-600/10 text-blue-400' : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <Moon className="w-4 h-4" />
            {t.settings.darkMode}
          </button>
        </div>
      </div>

      {/* Account */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1528] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">{t.settings.accountTitle}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{user?.displayName} · {user?.email}</p>
          <p className="text-xs text-slate-500 mt-0.5">{t.settings.roleLabel}: {entitlement?.role || 'user'}</p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-red-300 dark:border-red-900 text-red-600 dark:text-red-400 text-sm font-medium cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          {t.nav.logout}
        </button>
      </div>
    </div>
  );
}
