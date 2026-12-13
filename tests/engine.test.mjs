import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TASKS, CATEGORIES } from '../js/data/tasks.js';
import { BRANDS, PROFILES } from '../js/data/cars.js';
import { SYMPTOMS, LEVELS } from '../js/data/symptoms.js';
import { LANGS, DEFAULT_LANG } from '../js/i18n/index.js';
import { tasksFor, questionsFor, evaluate, buildPlan, timeline, plainNames } from '../js/engine.js';

const car = (over = {}) => ({ odo: 85000, fuel: 'petrol', gearbox: 'manual', timing: 'belt', drive: 'fwd', oil: 'unknown', profile: 'china', severe: false, ...over });
const find = (v, id) => tasksFor(v).find((t) => t.id === id);

test('data is consistent', () => {
  const unique = (list) => new Set(list).size === list.length;
  assert.ok(unique(TASKS.map((t) => t.id)));
  assert.ok(unique(SYMPTOMS.map((s) => s.id)));
  assert.ok(unique(BRANDS.map((b) => b.id)));
  for (const t of TASKS) {
    assert.ok(CATEGORIES.includes(t.category), t.id);
    assert.ok(t.routine || t.km || t.months, t.id);
  }
  for (const s of SYMPTOMS) assert.ok(LEVELS.includes(s.level), s.id);
  for (const b of BRANDS) {
    assert.ok(PROFILES[b.profile], b.id);
    assert.ok(unique(b.models.map((m) => m.name)), b.id);
    for (const m of b.models) {
      assert.ok(['belt', 'chain', 'unknown'].includes(m.timing), m.name);
      assert.ok(['manual', 'auto', 'cvt', 'dct'].includes(m.gearbox), m.name);
      assert.ok(['petrol', 'cng', 'diesel', 'hybrid', 'ev'].includes(m.fuel), m.name);
      assert.ok(['fwd', 'rwd', '4wd'].includes(m.drive), m.name);
    }
  }
});

test('tasks are filtered by vehicle', () => {
  assert.ok(find(car(), 'timing-belt'));
  assert.ok(!find(car({ timing: 'chain' }), 'timing-belt'));
  assert.ok(find(car({ fuel: 'cng' }), 'cng-filter'));
  assert.ok(find(car({ fuel: 'cng' }), 'spark-plug'));
  assert.ok(!find(car({ fuel: 'ev' }), 'engine-oil'));
  for (const id of ['timing-belt', 'atf', 'spark-plug']) assert.ok(!find(car({ fuel: 'ev', gearbox: 'auto' }), id), id);
  assert.ok(find(car({ fuel: 'hybrid', gearbox: 'cvt' }), 'cvt'));
  assert.ok(!find(car({ gearbox: 'auto' }), 'clutch'));
});

test('severe driving and oil type change intervals', () => {
  assert.equal(find(car(), 'engine-oil').km, 5000);
  assert.ok(find(car({ severe: true }), 'engine-oil').km < 5000);
  assert.equal(find(car({ profile: 'asia', oil: 'synthetic' }), 'engine-oil').km, 10000);
});

test('status follows the answer', () => {
  const v = car();
  const belt = find(v, 'timing-belt');
  assert.equal(evaluate(belt, v, { state: 'no' }).status, 'overdue');
  assert.equal(evaluate(belt, v).status, 'unknown');
  assert.equal(evaluate(belt, v, { state: 'yes', km: 80000 }).nextKm, 140000);
  assert.equal(evaluate(belt, v, { state: 'yes', km: 20000 }).status, 'overdue');
  assert.equal(evaluate(belt, v, { state: 'yes' }).estimated, true);
});

test('a new car is not asked about services that are far away', () => {
  const v = car({ odo: 2000 });
  assert.ok(!questionsFor(v).some((t) => t.id === 'timing-belt'));
  assert.equal(evaluate(find(v, 'timing-belt'), v).status, 'ok');
});

test('oil filter follows the oil answer and is not asked twice', () => {
  const v = car();
  assert.ok(!questionsFor(v).some((t) => t.id === 'oil-filter'));
  const { items } = buildPlan(v, { 'engine-oil': { state: 'yes', km: 84000 } });
  assert.equal(items.find((i) => i.task.id === 'oil-filter').nextKm, 89000);
});

test('timeline repeats short intervals', () => {
  const v = car();
  const stops = timeline(v, buildPlan(v).items);
  assert.equal(stops.length, 4);
  assert.equal(stops[0].at, 90000);
  for (const stop of stops) assert.ok(stop.tasks.some((t) => t.id === 'engine-oil'), String(stop.at));
});

test('without history the stops follow the usual mileage schedule', () => {
  const v = car({ odo: 115000 });
  const stops = timeline(v, buildPlan(v).items);
  assert.ok(stops[0].tasks.some((t) => t.id === 'timing-belt'), 'belt due at 120,000');
  assert.ok(!stops[1].tasks.some((t) => t.id === 'timing-belt'));
});

test('an overdue answer puts the job at the first stop', () => {
  const v = car();
  const stops = timeline(v, buildPlan(v, { 'timing-belt': { state: 'no' } }).items);
  assert.ok(stops[0].tasks.some((t) => t.id === 'timing-belt'));
});

test('stops are described in a few plain words', () => {
  const names = plainNames(tasksFor(car()));
  assert.ok(names.includes('oil') && names.includes('checkup'));
  assert.equal(new Set(names).size, names.length);
  for (const { dict } of Object.values(LANGS)) for (const name of names) assert.ok(dict.ui.simple[name], name);
});

test('every language has every text with the same placeholders', () => {
  assert.equal(DEFAULT_LANG, 'en');
  assert.deepEqual(Object.keys(LANGS), ['en', 'es', 'fr', 'de', 'fi', 'ar', 'fa']);
  const en = LANGS.en.dict;
  const shape = (value, path = '') => (typeof value === 'object'
    ? Object.entries(value).flatMap(([k, v]) => shape(v, `${path}.${k}`))
    : [`${path} ${(String(value).match(/\{\w+\}/g) ?? []).sort().join()}`]);
  for (const [code, { dict }] of Object.entries(LANGS)) {
    for (const section of ['ui', 'categories', 'tasks', 'groups', 'levels', 'symptoms', 'brands']) {
      // placeholders may be dropped where grammar needs it, but every key must exist
      const keys = (d) => shape(d[section]).map((line) => line.split(' ')[0]).sort();
      assert.deepEqual(keys(dict), keys(en), `${code}.${section}`);
    }
    for (const line of shape(dict.ui)) assert.ok(shape(en.ui).includes(line), `${code} ${line}`);
    for (const id of CATEGORIES) assert.ok(dict.categories[id], `${code} ${id}`);
    for (const t of TASKS) assert.equal(dict.tasks[t.id].length, t.routine ? 4 : 3, `${code} ${t.id}`);
    for (const s of SYMPTOMS) assert.ok(dict.symptoms[s.id] && dict.groups[s.group], `${code} ${s.id}`);
    for (const b of BRANDS) assert.ok(dict.brands[b.id], `${code} ${b.id}`);
    const names = new Set(BRANDS.flatMap((b) => b.models.map((m) => m.name)));
    for (const name of Object.keys(dict.models ?? {})) assert.ok(names.has(name), `${code} ${name}`);
  }
});

test('the build writes one indexable page per language', () => {
  const out = mkdtempSync(join(tmpdir(), 'cmg-'));
  execFileSync(process.execPath, ['scripts/build-site.mjs'], { env: { ...process.env, OUT_DIR: out, SITE_URL: 'https://example.github.io/cars' } });
  const titles = new Set();
  for (const code of Object.keys(LANGS)) {
    const url = `https://example.github.io/cars/${code === 'en' ? '' : `${code}/`}`;
    const html = readFileSync(join(out, code === 'en' ? '' : code, 'index.html'), 'utf8');
    assert.ok(!html.includes('{{') && !html.includes('undefined'), code);
    assert.ok(html.includes(`<html lang="${code}"`), code);
    assert.ok(html.includes(`<link rel="canonical" href="${url}">`), code);
    assert.equal(html.match(/rel="alternate" hreflang=/g).length, Object.keys(LANGS).length + 1);
    assert.equal(JSON.parse(html.match(/ld\+json">(.*?)<\/script>/)[1]).url, url);
    titles.add(html.match(/<title>(.*)<\/title>/)[1]);
  }
  assert.equal(titles.size, Object.keys(LANGS).length);
  assert.ok(readFileSync(join(out, 'sitemap.xml'), 'utf8').includes('<loc>https://example.github.io/cars/fa/</loc>'));
  rmSync(out, { recursive: true, force: true });
});
