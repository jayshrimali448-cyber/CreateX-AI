import { Globe } from 'lucide-react';
import { useI18n } from '@/src/i18n';
import { useAuth } from '@/src/contexts/AuthContext';
import type { Language } from '@/src/types';

const LANG_OPTIONS: { code: Language; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'mr', label: 'मराठी' },
  { code: 'hi', label: 'हिंदी' },
];

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { language } = useI18n();
  const { updateLanguagePreference } = useAuth();

  if (compact) {
    return (
      <label className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300 shrink-0">
        <Globe className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" />
        <span className="sr-only">Language</span>
        <select
          aria-label="Language"
          value={language}
          onChange={(e) => void updateLanguagePreference(e.target.value as Language)}
          className="bg-transparent text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer pr-1"
        >
          {LANG_OPTIONS.map((opt) => (
            <option
              key={opt.code}
              value={opt.code}
              className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
            >
              {opt.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <div
      className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0"
      role="group"
      aria-label="Select language"
    >
      {LANG_OPTIONS.map((opt) => {
        const active = language === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => void updateLanguagePreference(opt.code)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
