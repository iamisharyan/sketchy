import { ar, de, en, es, fr, hi, type LanguageCode, type TranslationDict } from './locales';

export const LANGUAGES: { code: LanguageCode; label: string; dir: 'ltr' | 'rtl' }[] = [
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'hi', label: 'हिन्दी (Hindi)', dir: 'ltr' },
  { code: 'es', label: 'Español', dir: 'ltr' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
  { code: 'de', label: 'Deutsch', dir: 'ltr' },
  { code: 'ar', label: 'العربية (Arabic)', dir: 'rtl' },
];

const DICTIONARIES: Record<LanguageCode, TranslationDict> = { en, hi, es, fr, de, ar };

export function getTranslations(lang: LanguageCode): TranslationDict {
  return DICTIONARIES[lang] ?? en;
}

export function getLanguageDir(lang: LanguageCode): 'ltr' | 'rtl' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}
