// منطق خالص برنامه (بدون DOM) تا قابل تست باشد. همه مسافت‌ها داخل موتور کیلومتر هستند.
import { TASKS } from './data/tasks.js';
import { PROFILES } from './data/cars.js';

export const MILE = 1.609344;

function matches(task, v) {
  return Object.entries(task.only ?? {}).every(([key, allowed]) => {
    // دوگانه‌سوز و هیبرید هم موتور بنزینی دارند
    if (key === 'fuel') return allowed.includes(v.fuel) || (allowed.includes('petrol') && (v.fuel === 'cng' || v.fuel === 'hybrid'));
    return allowed.includes(v[key]);
  });
}

// فاصله سرویس هر کار برای این خودرو و شرایط رانندگی
export function intervalFor(task, v) {
  const profile = PROFILES[v.profile] ?? PROFILES.asia;
  let { km, months } = task;
  if (task.id === 'engine-oil' || task.id === 'oil-filter') {
    km = profile.oil[v.oil] ?? profile.oil.unknown;
    if (v.severe) km = Math.round((km * 0.75) / 500) * 500;
  } else if (task.id === 'timing-belt') {
    km = v.severe ? Math.round((profile.beltKm * 0.8) / 5000) * 5000 : profile.beltKm;
    months = profile.beltMonths;
  } else if (v.severe && task.severe) {
    km = task.severe;
  }
  return { km, months };
}

export function tasksFor(v) {
  return TASKS.filter((task) => matches(task, v)).map((task) => ({ ...task, ...intervalFor(task, v) }));
}

// سوال‌های اصلی؛ بقیه موارد اختیاری‌اند تا کاربر زیر سوال غرق نشود
const KEY_TASKS = new Set(['engine-oil', 'timing-belt', 'brake-pads', 'brake-fluid', 'coolant', 'spark-plug', 'air-filter',
  'gear-oil-manual', 'atf', 'cvt', 'dct', 'tire-tread', 'battery', 'cng-leak', 'hv-battery']);
export const isKey = (task) => KEY_TASKS.has(task.id);

export const isRoutine = (task) => Boolean(task.routine);

// آیا باید سابقه این کار را از کاربر بپرسیم؟
export function needsHistory(task, v) {
  if (isRoutine(task)) return false;
  return !task.km || v.odo >= task.km * 0.9;
}

export function questionsFor(v) {
  // فیلتر روغن همراه روغن عوض می‌شود و سوال جدا ندارد
  return tasksFor(v)
    .filter((task) => task.id !== 'oil-filter' && needsHistory(task, v))
    .sort((a, b) => b.priority - a.priority);
}

function statusByDistance(remaining, interval) {
  if (remaining < 0) return 'overdue';
  if (remaining <= Math.max(1000, interval * 0.1)) return 'due';
  if (remaining <= Math.max(3000, interval * 0.2)) return 'soon';
  return 'ok';
}

// answer: { state: 'yes' | 'no' | 'unknown', km?: number }
export function evaluate(task, v, answer) {
  const base = { task, nextKm: null, remaining: null, estimated: false };

  if (!needsHistory(task, v) && !answer) {
    const remaining = task.km - v.odo;
    return { ...base, status: statusByDistance(remaining, task.km), nextKm: task.km, remaining };
  }
  const state = answer?.state ?? 'unknown';
  if (state === 'no') return { ...base, status: 'overdue' };
  if (state === 'unknown') return { ...base, status: 'unknown' };

  if (!task.km) return { ...base, status: 'ok' };
  if (answer.km == null || Number.isNaN(answer.km)) {
    // تاریخ دقیق معلوم نیست: فرض می‌کنیم وسط بازه انجام شده
    return { ...base, status: 'ok', estimated: true, nextKm: v.odo + Math.round(task.km / 2), remaining: Math.round(task.km / 2) };
  }
  const last = Math.min(Math.max(answer.km, 0), v.odo);
  const nextKm = last + task.km;
  const remaining = nextKm - v.odo;
  return { ...base, status: statusByDistance(remaining, task.km), nextKm, remaining };
}

const ORDER = { overdue: 0, unknown: 1, due: 2, soon: 3, ok: 4 };

export function buildPlan(v, answers = {}) {
  const all = tasksFor(v);
  const items = all
    .filter((task) => !isRoutine(task))
    .map((task) => evaluate(task, v, answers[task.id] ?? (task.id === 'oil-filter' ? answers['engine-oil'] : undefined)))
    .sort((a, b) =>
      ORDER[a.status] - ORDER[b.status] ||
      b.task.priority - a.task.priority ||
      (a.remaining ?? Infinity) - (b.remaining ?? Infinity));
  return { items, routines: all.filter(isRoutine) };
}

// نام ساده برای کاربر عادی؛ هر کاری که اینجا نباشد «چک‌آپ عمومی» است
const PLAIN = {
  'engine-oil': 'oil', 'oil-filter': 'oil', 'timing-belt': 'timing',
  'brake-pads': 'brakes', 'brake-rear': 'brakes', 'brake-lines': 'brakes', 'brake-fluid': 'brakeFluid',
  rotation: 'tyres', alignment: 'tyres', 'tire-tread': 'tyres',
  'air-filter': 'filters', 'cabin-filter': 'filters', 'fuel-filter': 'fuelFilter',
  'spark-plug': 'plugs', coolant: 'coolant', battery: 'battery',
  'gear-oil-manual': 'gearboxOil', atf: 'gearboxOil', cvt: 'gearboxOil', dct: 'gearboxOil',
  'cng-filter': 'gas', 'cng-leak': 'gas', 'hv-battery': 'hybrid', 'hv-cooling': 'hybrid',
};
const PLAIN_ORDER = ['timing', 'oil', 'brakes', 'brakeFluid', 'coolant', 'gearboxOil', 'tyres', 'filters', 'fuelFilter', 'plugs', 'battery', 'gas', 'hybrid', 'checkup'];

export function plainNames(tasks) {
  const found = new Set(tasks.map((t) => PLAIN[t.id] ?? 'checkup'));
  return PLAIN_ORDER.filter((key) => found.has(key));
}

// سرویس‌های پیش‌رو در «ایستگاه‌های» کیلومتری بعدی.
// بدون سابقه، طبق جدول معمول سازنده (مضرب‌های فاصله) حساب می‌شود.
export function timeline(v, items, step = 5000, count = 4) {
  const first = Math.floor(v.odo / step) * step + step;
  return Array.from({ length: count }, (_, i) => {
    const at = first + i * step;
    const from = i === 0 ? v.odo : at - step;
    const due = items.filter(({ task, status, nextKm }) => {
      if (!task.km) return false;
      let next = status === 'overdue' ? v.odo + 1
        : nextKm != null ? Math.max(nextKm, v.odo + 1)
        : Math.ceil((v.odo + 1) / task.km) * task.km;
      while (next <= from) next += task.km;
      return next <= at;
    });
    return { at, tasks: due.map((d) => d.task) };
  });
}
