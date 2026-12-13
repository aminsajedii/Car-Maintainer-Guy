import en from './en.js';
import es from './es.js';
import fr from './fr.js';
import de from './de.js';
import fi from './fi.js';
import ar from './ar.js';
import fa from './fa.js';

// اولین مورد زبان پیش‌فرض است
export const LANGS = {
  en: { name: 'English', locale: 'en-US', dir: 'ltr', dict: en },
  es: { name: 'Español', locale: 'es-ES', dir: 'ltr', dict: es },
  fr: { name: 'Français', locale: 'fr-FR', dir: 'ltr', dict: fr },
  de: { name: 'Deutsch', locale: 'de-DE', dir: 'ltr', dict: de },
  fi: { name: 'Suomi', locale: 'fi-FI', dir: 'ltr', dict: fi },
  ar: { name: 'العربية', locale: 'ar', dir: 'rtl', dict: ar },
  fa: { name: 'فارسی', locale: 'fa-IR', dir: 'rtl', dict: fa },
};

export const DEFAULT_LANG = 'en';

export const fill = (template, values) => template.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');
