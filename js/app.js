import { BRANDS } from './data/cars.js';
import { SYMPTOMS, LEVELS } from './data/symptoms.js';
import { MILE, questionsFor, buildPlan, timeline, plainNames, tasksFor, isKey } from './engine.js';
import { LANGS, DEFAULT_LANG, fill } from './i18n/index.js';

const STORE = 'cmg:v2';
const LANG_STORE = 'cmg:lang';
const THEME_STORE = 'cmg:theme';
// سقف و گام نوار کیلومترشمار در هر واحد
const SLIDER = { km: { max: 500000, step: 1000, nudge: 500 }, mi: { max: 300000, step: 500, nudge: 500 } };
// نام مدل این گروه‌ها خودش برند را دارد
const MODEL_ONLY = new Set(['cn-other', 'skoda-seat', 'euro-other', 'american']);
const app = document.getElementById('app');

const storage = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* حالت خصوصی مرورگر */ } },
};

const blank = () => ({
  step: 0,
  car: { brand: '', model: '', odo: null, unit: 'km', fuel: 'petrol', gearbox: 'manual', severe: [] },
  answers: {},
  symptoms: {},
});

function load() {
  try {
    const saved = JSON.parse(storage.get(STORE));
    return saved?.car ? { ...blank(), ...saved } : blank();
  } catch {
    return blank();
  }
}
let state = load();
// انتخاب ذخیره‌شده‌ای که دیگر در فهرست نیست پاک می‌شود
{
  const { brand, model } = state.car;
  const known = BRANDS.find((b) => b.id === brand);
  const missing = brand && brand !== 'other' && (!known || (model && model !== 'other' && !known.models.some((m) => m.name === model)));
  if (missing) state = blank();
}
const save = () => storage.set(STORE, JSON.stringify(state));

/* ---------- زبان ---------- */
// هر زبان صفحه و آدرس خودش را دارد: ‎/‎ انگلیسی، ‎/fa/‎ و غیره
const lang = document.documentElement.dataset.lang;
const L = LANGS[lang];
const T = L.dict;
const SITE_ROOT = new URL('../', import.meta.url);
const pageFor = (code) => new URL(code === DEFAULT_LANG ? './' : `${code}/`, SITE_ROOT);

// لینک‌های قدیمی ?lang= و انتخاب قبلی کاربر در صفحه اصلی
const asked = new URLSearchParams(location.search).get('lang') ?? (lang === DEFAULT_LANG ? storage.get(LANG_STORE) : null);
if (asked && asked !== lang && Object.hasOwn(LANGS, asked)) location.replace(pageFor(asked));
const ui = (key, values) => (values ? fill(T.ui[key], values) : T.ui[key]);

function setLang(code) {
  storage.set(LANG_STORE, code);
  location.assign(pageFor(code));
}

// سازنده ساده DOM؛ متن‌ها همیشه با textContent درج می‌شوند
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key in node && key !== 'list') node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}

const fmt = (n, options) => new Intl.NumberFormat(L.locale, options).format(n);
const fa = (n) => fmt(Math.round(n));
const asUnit = (n, unit, unitDisplay) => fmt(n, { style: 'unit', unit, unitDisplay, maximumFractionDigits: 0 });
const inUnit = (km) => (state.car.unit === 'mi' ? km / MILE : km);
const toKm = (value) => Math.round(state.car.unit === 'mi' ? value * MILE : value);
const distUnit = (value) => asUnit(value, state.car.unit === 'mi' ? 'mile' : 'kilometer', 'short');
const dist = (km) => distUnit(Math.round(inUnit(km) / 100) * 100);
const months = (n) => asUnit(n, 'month', 'long');

const brandOf = () => BRANDS.find((b) => b.id === state.car.brand);
// نام لاتین در متن راست‌به‌چپ ایزوله می‌شود تا ترتیبش به‌هم نریزد
const modelOf = () => brandOf()?.models.find((m) => m.name === state.car.model);
const modelName = (name) => T.models?.[name] ?? (L.dir === 'rtl' ? `\u2066${name}\u2069` : name);
const taskText = (task) => {
  const [name, action, why, routine] = T.tasks[task.id];
  return { name, action, why, routine };
};

// تایمینگ و محور محرک از مشخصات مدل می‌آید و از کاربر پرسیده نمی‌شود
function vehicle() {
  const c = state.car;
  return {
    odo: c.odo,
    fuel: c.fuel, gearbox: c.gearbox,
    timing: modelOf()?.timing ?? 'unknown',
    drive: modelOf()?.drive ?? 'fwd',
    oil: 'unknown',
    profile: brandOf()?.profile ?? 'asia',
    severe: c.severe.length > 0,
  };
}

const hasCar = () => Boolean(state.car.brand && (state.car.brand === 'other' || state.car.model) && state.car.odo != null);

function go(step) {
  state.step = step;
  save();
  render();
  window.scrollTo(0, 0);
  app.focus({ preventScroll: true });
}

/* ---------- نوار انتخاب مسافت ---------- */
// مقدارها به کیلومتر؛ value = null یعنی هنوز انتخاب نشده
function distanceSlider({ label, value, min = 0, max, step, nudge, onchange }) {
  const low = Math.floor(inUnit(min) / step) * step;
  const high = max == null ? SLIDER[state.car.unit].max : Math.round(inUnit(max));
  const clamp = (n) => Math.min(high, Math.max(low, n));
  let current = value == null ? null : clamp(Math.round(inUnit(value)));

  const output = el('output', {});
  const range = el('input', {
    type: 'range', min: low, max: high, step: 'any', 'aria-label': label,
    value: current ?? low,
    oninput: (e) => {
      const raw = Number(e.target.value);
      // دو سر نوار دقیقاً قابل انتخاب بماند
      set(raw >= high - step / 2 ? high : clamp(Math.round(raw / step) * step));
    },
    onkeydown: (e) => {
      const dir = { ArrowUp: 1, ArrowDown: -1, ArrowRight: L.dir === 'rtl' ? -1 : 1, ArrowLeft: L.dir === 'rtl' ? 1 : -1, PageUp: 10, PageDown: -10 }[e.key];
      if (!dir) return;
      e.preventDefault();
      set(clamp((current ?? low) + dir * step), true);
    },
  });

  function show() {
    output.textContent = current == null ? '—' : distUnit(current);
    range.setAttribute('aria-valuetext', output.textContent);
    range.classList.toggle('unset', current == null);
    range.style.setProperty('--fill', `${current == null ? 0 : ((current - low) / (high - low || 1)) * 100}%`);
  }
  function set(next, moveThumb = false) {
    current = next;
    if (moveThumb) range.value = next;
    show();
    onchange(toKm(next));
  }
  const button = (sign) => el('button', {
    type: 'button', className: 'nudge', onclick: () => set(clamp((current ?? low) + sign * nudge), true),
  }, `${sign > 0 ? '+' : '−'}${fa(nudge)}`);

  show();
  return el('div', { className: 'slider' },
    el('span', { className: 'slider-label' }, label),
    output,
    range,
    el('div', { className: 'slider-foot' }, button(-1), el('small', {}, `${distUnit(low)} – ${distUnit(high)}`), button(1)),
  );
}

/* ---------- مرحله ۱: خودرو ---------- */
function select(label, value, options, onchange, hint) {
  const node = el('select', { onchange: (e) => onchange(e.target.value) },
    options.map(([v, text]) => el('option', { value: v }, text)));
  node.value = value;
  return el('label', { className: 'field' }, el('span', {}, label), node, hint && el('small', {}, hint));
}

function stopList(v, items) {
  return el('ol', { className: 'road' }, timeline(v, items).map(({ at, tasks }) => {
    const names = plainNames(tasks).map((key) => (key === 'timing' && v.timing === 'unknown' ? T.ui.simple.timingMaybe : T.ui.simple[key]));
    return el('li', {},
      el('b', {}, dist(at)),
      el('small', {}, ui('inDist', { dist: dist(at - v.odo) })),
      el('div', { className: 'tags' }, names.length
        ? names.map((name) => el('span', {}, name))
        : el('span', {}, ui('routineOnly'))));
  }));
}

// زیر فرم: ایستگاه‌های بعدی که با هر تغییر تازه می‌شود
function upcoming() {
  if (!hasCar()) return [el('p', { className: 'hint' }, ui('pickHint'))];
  const v = vehicle();
  const { items } = buildPlan(v, state.answers);
  const belt = tasksFor(v).find((t) => t.id === 'timing-belt');
  const answered = Object.keys(state.answers).length > 0;
  return [
    el('h2', {}, ui('stops')),
    belt && v.odo >= belt.km && !state.answers['timing-belt'] && el('p', { className: 'note' }, ui('beltWarn')),
    stopList(v, items),
    !answered && el('p', { className: 'hint' }, ui('generalNote')),
    el('div', { className: 'card cta' },
      el('h2', {}, ui('moreTitle')),
      el('p', {}, ui('moreText')),
      el('button', { type: 'button', className: 'primary', onclick: () => go(1) }, ui('moreButton'))),
  ].filter(Boolean);
}

function stepCar() {
  const c = state.car;
  const results = el('section', { className: 'results', 'aria-live': 'polite' });
  const refresh = () => results.replaceChildren(...upcoming());
  const options = (key, values) => values.map((v) => [v, T.ui.opt[key][v]]);
  const summary = el('summary', {});
  const describe = () => { summary.textContent = `${T.ui.opt.fuel[c.fuel]} · ${T.ui.opt.gearbox[c.gearbox]} — ${ui('change')}`; };
  const setSpec = (key) => (value) => { c[key] = value; save(); describe(); refresh(); };
  describe();

  const pickBrand = (id) => {
    c.brand = id; c.model = '';
    Object.assign(c, { fuel: 'petrol', gearbox: 'manual' });
    state.answers = {};
    save(); render();
  };
  const pickModel = (name) => {
    c.model = name;
    const model = modelOf();
    if (model) Object.assign(c, { fuel: model.fuel, gearbox: model.gearbox });
    state.answers = {};
    save(); render();
  };

  const brands = [['', ui('choose')], ...BRANDS.map((b) => [b.id, T.brands[b.id]]), ['other', ui('notListed')]];
  const models = [['', ui('choose')], ...(brandOf()?.models.map((m) => [m.name, modelName(m.name)]) ?? []), ['other', ui('otherModel')]];
  const unlisted = c.brand === 'other' || c.model === 'other';
  refresh();

  return el('div', { className: 'home' },
    el('div', { className: 'card' },
      el('h1', {}, ui('heroTitle')),
      el('p', { className: 'lead' }, ui('heroLead')),
      el('div', { className: 'grid' },
        select(ui('brand'), c.brand, brands, pickBrand),
        c.brand !== 'other' && select(ui('model'), c.model, models, pickModel),
      ),
      el('div', { className: 'odo' },
        el('div', { className: 'seg', role: 'group', 'aria-label': ui('unitGroup') },
          ['km', 'mi'].map((u) =>
            el('button', { type: 'button', 'aria-pressed': String(c.unit === u), onclick: () => { c.unit = u; save(); render(); } }, ui(u)))),
        distanceSlider({
          label: ui('odometer'), value: c.odo, ...SLIDER[c.unit],
          onchange: (km) => { c.odo = km; save(); refresh(); },
        }),
      ),
      // سوخت و گیربکس از مدل پر می‌شود؛ فقط اگر لازم شد باز و عوض شود
      (c.model || unlisted) && el('details', { className: 'specs', open: unlisted },
        summary,
        el('div', { className: 'grid' },
          select(ui('fuel'), c.fuel, options('fuel', ['petrol', 'cng', 'diesel', 'hybrid', 'ev']), setSpec('fuel')),
          select(ui('gearbox'), c.gearbox, options('gearbox', ['manual', 'auto', 'cvt', 'dct']), setSpec('gearbox')),
        )),
    ),
    results,
  );
}

/* ---------- مرحله ۲: سابقه ---------- */
function choice(name, options, value, onpick) {
  return el('div', { className: 'seg', role: 'radiogroup' }, options.map(([v, text]) =>
    el('label', {}, el('input', { type: 'radio', name, value: v, checked: value === v, onchange: () => onpick(v) }), el('span', {}, text))));
}

function question(task) {
  const { name, action } = taskText(task);
  const interval = [task.km && dist(task.km), task.months && months(task.months)].filter(Boolean).join(` ${ui('or')} `);
  const current = state.answers[task.id];
  const odo = state.car.odo;
  const extra = el('div', { className: 'last' });
  // نوار «در چه کارکردی انجام شد؟» فقط برای جواب بله
  const showSlider = (answer) => {
    const visible = Boolean(task.km && answer?.state === 'yes' && odo > 0);
    extra.hidden = !visible;
    extra.replaceChildren(...(visible ? [distanceSlider({
      label: `${ui('lastAt')} (${ui('optional')})`,
      value: answer.km ?? null, min: Math.max(0, odo - task.km), max: odo, step: 100, nudge: 500,
      onchange: (km) => { state.answers[task.id] = { state: 'yes', km: Math.min(km, odo) }; save(); },
    })] : []));
  };
  showSlider(current);

  return el('fieldset', { className: 'q' },
    el('legend', {}, `${name} — ${action}`),
    el('p', { className: 'ask' }, ui('histQ', { window: interval })),
    choice(`q-${task.id}`, [['yes', ui('yes')], ['no', ui('no')], ['unknown', ui('unknown')]], current?.state, (v) => {
      state.answers[task.id] = { state: v };
      showSlider(state.answers[task.id]);
      save();
    }),
    extra,
  );
}

function drivingConditions() {
  const c = state.car;
  return el('details', { open: c.severe.length > 0 }, el('summary', {}, ui('severeLegend')),
    el('div', { className: 'chips' }, Object.entries(T.ui.severe).map(([id, text]) =>
      el('label', { className: 'chip' },
        el('input', {
          type: 'checkbox', checked: c.severe.includes(id),
          onchange: (e) => {
            c.severe = e.target.checked ? [...c.severe, id] : c.severe.filter((x) => x !== id);
            save();
          },
        }), el('span', {}, text)))));
}

function stepHistory() {
  const list = questionsFor(vehicle());
  const main = list.filter(isKey);
  const rest = list.filter((t) => !isKey(t));
  return el('section', {},
    el('h1', {}, ui('histTitle')),
    el('p', { className: 'lead' }, ui('histLead')),
    el('h2', {}, ui('histMain', { n: fa(main.length) })),
    main.map(question),
    rest.length > 0 && el('details', {}, el('summary', {}, ui('histMore', { n: fa(rest.length) })), rest.map(question)),
    drivingConditions(),
    nav(0, 2),
  );
}

/* ---------- مرحله ۳: علائم ---------- */
function stepSymptoms() {
  const groups = [...new Set(SYMPTOMS.map((s) => s.group))];
  return el('section', {},
    el('h1', {}, ui('sympTitle')),
    el('p', { className: 'lead' }, ui('sympLead')),
    groups.map((group) => el('fieldset', { className: 'q' }, el('legend', {}, T.groups[group]),
      SYMPTOMS.filter((s) => s.group === group).map((s) => el('label', { className: 'check' },
        el('input', { type: 'checkbox', checked: Boolean(state.symptoms[s.id]), onchange: (e) => { state.symptoms[s.id] = e.target.checked; save(); } }),
        el('span', {}, T.symptoms[s.id][0]))))),
    nav(1, 3, ui('seeReport')),
  );
}

function nav(back, next, label = ui('continue')) {
  return el('div', { className: 'actions' },
    el('button', { type: 'button', className: 'ghost', onclick: () => go(back) }, ui('back')),
    el('button', { type: 'button', className: 'primary', onclick: () => go(next) }, label));
}

/* ---------- مرحله ۴: گزارش ---------- */
const STATUSES = ['overdue', 'unknown', 'due', 'soon', 'ok'];

function itemRow({ task, status, nextKm, remaining, estimated }) {
  const { name, action } = taskText(task);
  let when = '';
  if (nextKm != null) {
    when = remaining < 0 ? ui('overdueBy', { dist: dist(-remaining) }) : ui('nextAt', { dist: dist(nextKm), rem: dist(remaining) });
    if (estimated) when += ` (${ui('estimated')})`;
  } else if (task.months) when = ui('every', { window: months(task.months) });

  return el('li', { className: `item ${status}` },
    el('div', {},
      el('strong', {}, `${name} — ${action}`),
      el('small', {}, when)),
    status !== 'ok' && el('button', {
      type: 'button', className: 'ghost done',
      onclick: () => {
        state.answers[task.id] = { state: 'yes', km: state.car.odo };
        save();
        const y = window.scrollY;
        render();
        window.scrollTo(0, y);
      },
    }, ui('done')),
  );
}

function stepReport() {
  const v = vehicle();
  const { items, routines } = buildPlan(v, state.answers);
  const found = SYMPTOMS.filter((s) => state.symptoms[s.id])
    .sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));
  // موارد فرعیِ بی‌جواب جدا و جمع‌شده نمایش داده می‌شوند
  const minor = (i) => i.status === 'unknown' && !isKey(i.task) && i.task.id !== 'oil-filter';
  const shown = items.filter((i) => !minor(i));
  const checkup = items.filter(minor);
  const count = (s) => shown.filter((i) => i.status === s).length;

  const { brand, model } = state.car;
  const parts = brand === 'other' ? [] : [
    !(MODEL_ONLY.has(brand) && model !== 'other') && T.brands[brand],
    model !== 'other' && modelName(model),
  ].filter(Boolean);

  return el('section', {},
    el('h1', {}, parts.join(' ') || ui('yourCar')),
    el('p', { className: 'lead' }, [ui('reportLead', { dist: dist(v.odo) }), v.severe && ui('severeNote')].filter(Boolean).join(' · ')),
    el('div', { className: 'stats' }, STATUSES.slice(0, 4).map((s) =>
      el('a', { className: `stat ${s}`, href: `#${s}` }, el('b', {}, fa(count(s))), el('span', {}, T.ui.status[s][0])))),

    v.timing === 'unknown' && v.fuel !== 'ev' && el('p', { className: 'note' }, ui('timingAssumed')),

    found.length > 0 && el('section', {}, el('h2', {}, ui('problems')),
      el('ul', { className: 'list' }, found.map((s) => {
        const [q, causes, action] = T.symptoms[s.id];
        return el('li', { className: `item sym-${s.level}` }, el('div', {},
          el('strong', {}, `${T.levels[s.level]}: ${q}`),
          el('p', {}, ui('causes', { x: causes })),
          el('small', {}, action)));
      }))),

    STATUSES.map((key) => {
      const list = shown.filter((i) => i.status === key);
      if (!list.length) return null;
      const [title, sub] = T.ui.status[key];
      const body = el('ul', { className: 'list' }, list.map(itemRow));
      return key === 'ok'
        ? el('details', { id: key }, el('summary', {}, `${title} (${fa(list.length)})`), body)
        : el('section', { id: key }, el('h2', {}, `${title} `, el('small', {}, sub)), body);
    }),

    checkup.length > 0 && el('details', {}, el('summary', {}, ui('checkup', { n: fa(checkup.length) })),
      el('ul', { className: 'list' }, checkup.map(itemRow))),

    el('h2', {}, ui('stops')),
    stopList(v, shown),

    el('details', {}, el('summary', {}, ui('routines')),
      el('ul', { className: 'routines' }, routines.map((t) => el('li', {}, el('strong', {}, taskText(t).name), el('span', {}, taskText(t).routine))))),

    el('div', { className: 'actions' },
      el('button', { type: 'button', className: 'ghost', onclick: () => go(2) }, ui('back')),
      el('button', { type: 'button', className: 'ghost', onclick: () => { state = blank(); go(0); } }, ui('newCar')),
      el('button', { type: 'button', className: 'primary', onclick: () => window.print() }, ui('print'))),
  );
}

// چاپ باید بخش‌های بسته را هم نشان دهد
window.addEventListener('beforeprint', () => document.querySelectorAll('details').forEach((d) => (d.open = true)));

// دکمه روشن/تاریک؛ تا کاربر انتخاب نکرده، تم سیستم دنبال می‌شود
const themeButton = document.getElementById('theme');
const theme = () => document.documentElement.dataset.theme;

function renderTheme() {
  const dark = theme() === 'dark';
  const label = ui(dark ? 'lightMode' : 'darkMode');
  themeButton.textContent = dark ? '☀️' : '🌙';
  themeButton.title = label;
  themeButton.setAttribute('aria-label', label);
}

function setTheme(value) {
  document.documentElement.dataset.theme = value;
  renderTheme();
}

themeButton.addEventListener('click', () => {
  setTheme(theme() === 'dark' ? 'light' : 'dark');
  storage.set(THEME_STORE, theme());
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  if (!storage.get(THEME_STORE)) setTheme(e.matches ? 'dark' : 'light');
});

function renderChrome() {
  renderTheme();
  document.getElementById('guide').hidden = state.step !== 0;
  document.querySelector('.logo').replaceChildren(T.ui.logo[0], el('span', {}, T.ui.logo[1]));
  document.querySelector('footer').textContent = ui('footer');
  const picker = document.getElementById('lang');
  picker.setAttribute('aria-label', ui('language'));
  picker.value = lang;
  const steps = document.getElementById('steps');
  steps.hidden = state.step === 0; // صفحه اول خلوت می‌ماند
  steps.setAttribute('aria-label', ui('stepsLabel'));
  steps.replaceChildren(...T.ui.steps.map((name, i) =>
    el('button', { type: 'button', disabled: i >= state.step, 'aria-current': i === state.step ? 'step' : 'false', onclick: () => go(i) },
      `${fa(i + 1)}. ${name}`)));
}

function render() {
  // اگر داده ذخیره‌شده ناقص باشد به مرحله اول برگرد
  if (state.step > 0 && !hasCar()) state.step = 0;
  document.body.dataset.step = state.step;
  renderChrome();
  app.replaceChildren(...[[stepCar, stepHistory, stepSymptoms, stepReport][state.step]()].flat());
}

const picker = document.getElementById('lang');
picker.append(...Object.entries(LANGS).map(([code, { name }]) => el('option', { value: code, lang: code }, name)));
picker.addEventListener('change', () => setLang(picker.value));
render();
