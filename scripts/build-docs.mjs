// Builds the research document from the site data so the two never drift: npm run docs
import { writeFileSync } from 'node:fs';
import { TASKS, CATEGORIES } from '../js/data/tasks.js';
import { BRANDS, PROFILES } from '../js/data/cars.js';
import { SYMPTOMS } from '../js/data/symptoms.js';
import en from '../js/i18n/en.js';

const num = (n) => n.toLocaleString('en-US');
const every = (t) => (t.routine ? en.tasks[t.id][3] : [t.km && `${num(t.km)} km`, t.months && `${t.months} months`].filter(Boolean).join(' / '));

let out = `# Car maintenance research

> Generated from the site data (\`npm run docs\`). The figures are conservative suggestions, not a replacement for the owner's manual.

## All maintenance tasks (${TASKS.length})
`;
for (const id of CATEGORIES) {
  const list = TASKS.filter((t) => t.category === id);
  out += `\n### ${en.categories[id]}\n\n| Task | Action | Interval | Harsh use |\n|---|---|---|---|\n`;
  for (const t of list) out += `| ${en.tasks[t.id][0]} | ${en.tasks[t.id][1]} | ${every(t)} | ${t.severe ? `${num(t.severe)} km` : ''} |\n`;
}

out += `
Engine oil, oil filter and timing belt intervals depend on the vehicle group:

| Group | Oil (type unknown) | Timing belt |
|---|---|---|
${Object.values(PROFILES).map((p) => `| ${p.label} | ${num(p.oil.unknown)} km | ${num(p.beltKm)} km / ${p.beltMonths} months |`).join('\n')}

## Symptoms and possible problems

| Symptom | Urgency | Possible causes |
|---|---|---|
${SYMPTOMS.map((s) => `| ${en.symptoms[s.id][0]} | ${en.levels[s.level]} | ${en.symptoms[s.id][1]} |`).join('\n')}

## Cars (${BRANDS.reduce((n, b) => n + b.models.length, 0)} models)

This is not every car in the world. It covers the Iranian market and the main global makes, and offers "not listed" for the rest.
Per-model specs (timing, gearbox) are unverified defaults that the user can change.

${BRANDS.map((b) => `**${en.brands[b.id]}:** ${b.models.map((m) => m.name).join(', ')}`).join('\n\n')}

## Sources

- [KBB: service intervals](https://www.kbb.com/car-advice/car-maintenance-service-intervals/)
- [AAA: 30k, 60k and 90k service](https://www.acg.aaa.com/connect/blogs/5c/auto/what-to-expect-at-30k-60k-and-90k-mile-service)
- [O'Reilly: maintenance schedule](https://www.oreillyauto.com/automotive-maintenance-schedule)
- [CarGurus: maintenance schedule](https://cargurus.com/Cars/articles/the-car-maintenance-schedule-you-should-follow)
- [Kia: severe usage conditions](https://ownersmanual.kia.com/full_webhelp/SK3/2024/en_US/topics/t00531.html)
- [Hyundai: severe usage conditions](https://ownersmanual.hyundai.com/full_webhelp/DN8/2025/en_AU/id226f90a7ad6.html)
- [Karnameh: timing belt (Persian)](https://karnameh.com/blog/timing-belt-replacement-time/)
- [Carbalad: periodic service in Iran (Persian)](https://carbalad.com/car-periodic-maintenance-guide-oil-filters-spark-plugs-engine-check-in-iran)
- [AAA: warning signs](https://cluballiance.aaa.com/the-extra-mile/advice/car/car-warning-signs-you-should-never-ignore)
`;
writeFileSync(new URL('../docs/maintenance-research.md', import.meta.url), out);
console.log('docs/maintenance-research.md');
