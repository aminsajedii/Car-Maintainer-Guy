// خروجی قابل انتشار را در _site می‌سازد: یک صفحه آماده برای هر زبان، sitemap و robots.
// SITE_URL آدرس نهایی سایت است (در GitHub Actions خودکار داده می‌شود).
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGS, DEFAULT_LANG, fill } from '../js/i18n/index.js';
import { TASKS } from '../js/data/tasks.js';
import { PROFILES } from '../js/data/cars.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = process.env.OUT_DIR || join(root, '_site');
const site = (process.env.SITE_URL || 'http://localhost:5173').replace(/\/*$/, '/');

const GUIDE = ['engine-oil', 'air-filter', 'cabin-filter', 'fuel-filter', 'spark-plug', 'timing-belt', 'coolant', 'brake-pads',
  'brake-fluid', 'rotation', 'alignment', 'battery', 'atf', 'gear-oil-manual', 'tire-age', 'wipers'];

const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const urlFor = (code) => (code === DEFAULT_LANG ? site : `${site}${code}/`);

function interval(task, { locale, dict }) {
  const unit = (value, name, unitDisplay) => new Intl.NumberFormat(locale, { style: 'unit', unit: name, unitDisplay }).format(value);
  const km = (value) => unit(value, 'kilometer', 'short');
  // روغن و تسمه تایم بسته به خودرو فرق دارند، پس بازه نشان داده می‌شود
  const range = (values) => (Math.min(...values) === Math.max(...values) ? km(values[0]) : `${km(Math.min(...values))} – ${km(Math.max(...values))}`);
  const profiles = Object.values(PROFILES);
  let distance = task.km && km(task.km);
  if (task.id === 'engine-oil') distance = range(profiles.map((p) => p.oil.unknown));
  if (task.id === 'timing-belt') distance = range(profiles.map((p) => p.beltKm));
  return [distance, task.months && unit(task.months, 'month', 'long')].filter(Boolean).join(` ${dict.ui.or} `);
}

function guide(language) {
  const { dict } = language;
  const rows = GUIDE.map((id) => {
    const task = TASKS.find((t) => t.id === id);
    const [name, action] = dict.tasks[id];
    return `        <tr><th scope="row">${escape(name)} – ${escape(action)}</th><td>${escape(interval(task, language))}</td></tr>`;
  });
  return `    <details>
      <summary><h2>${escape(dict.ui.guideTitle)}</h2></summary>
      <p>${escape(dict.ui.guideIntro)}</p>
      <table>
        <thead><tr><th scope="col">${escape(dict.ui.colTask)}</th><th scope="col">${escape(dict.ui.colInterval)}</th></tr></thead>
        <tbody>
${rows.join('\n')}
        </tbody>
      </table>
    </details>`;
}

function page(template, code) {
  const language = LANGS[code];
  const { dict, dir, locale } = language;
  const t = dict.ui;
  const alternates = [...Object.keys(LANGS).map((c) => [c, urlFor(c)]), ['x-default', urlFor(DEFAULT_LANG)]]
    .map(([c, url]) => `  <link rel="alternate" hreflang="${c}" href="${url}">`).join('\n');
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'WebApplication',
    name: t.logo.join(''), url: urlFor(code), description: t.description, inLanguage: code,
    applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
  }).replaceAll('<', '\\u003c');
  // فونت وب فقط برای خط عربی و فارسی لازم است
  const fonts = dir === 'rtl' ? `  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;700;900&display=swap" rel="stylesheet">` : '';

  const raw = { alternates, jsonLd, fonts, guide: guide(language), logo: `${escape(t.logo[0])}<span>${escape(t.logo[1])}</span>` };
  const text = {
    lang: code, dir, title: t.title, description: t.description, url: urlFor(code), site,
    ogLocale: new Intl.Locale(locale).maximize().toString().replace(/-[A-Z][a-z]{3}/, '').replace('-', '_'),
    base: code === DEFAULT_LANG ? './' : '../',
    language: t.language, heroTitle: t.heroTitle, heroLead: t.heroLead, footer: fill(t.footer, {}),
  };
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (key in raw) return raw[key];
    if (key in text) return escape(text[key]);
    throw new Error(`unknown placeholder ${key}`);
  });
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const dir of ['css', 'js']) cpSync(join(root, dir), join(out, dir), { recursive: true });
// هر چیزی در public مستقیم در ریشه سایت کپی می‌شود (مثلاً فایل تأیید Search Console)
cpSync(join(root, 'public'), out, { recursive: true });

const template = readFileSync(join(root, 'src/template.html'), 'utf8');
for (const code of Object.keys(LANGS)) {
  const dir = code === DEFAULT_LANG ? out : join(out, code);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), page(template, code));
}

const links = Object.keys(LANGS).map((c) => `    <xhtml:link rel="alternate" hreflang="${c}" href="${urlFor(c)}"/>`).join('\n');
writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${Object.keys(LANGS).map((code) => `  <url>\n    <loc>${urlFor(code)}</loc>\n${links}\n  </url>`).join('\n')}
</urlset>
`);
writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`);
writeFileSync(join(out, '404.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Page not found | CarMaintainerGuy</title></head>
<body style="font-family:system-ui;text-align:center;padding:64px 16px"><h1>Page not found</h1>
<p><a href="${site}">Go to CarMaintainerGuy</a></p></body></html>
`);
console.log(`built ${Object.keys(LANGS).length} pages for ${site} in ${out}`);
