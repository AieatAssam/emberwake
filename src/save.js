import { DIFFICULTY, STAGES } from './data.js';

const KEY = 'emberwake_save_v1';

const DEFAULT = {
  cinders: 0,
  meta: {},
  unlocked: { warden: true },
  fusions: {},
  feats: {},
  stages: { gloam: true },
  heatMax: {},
  seen: {},
  daily: {},
  hints: {},
  records: {},
  skins: {},
  seals: {},
  stageBearers: {},
  objBest: {},
  objDone: {},
  items: {},
  keepsakeSel: '',
  milestones: {},
  eternal: {},
  heatSel: {},
  lastStage: 'gloam',
  best: { time: 0, kills: 0, level: 0 },
  totals: { runs: 0, kills: 0, cinders: 0, wins: 0 },
  settings: { muted: false, music: true, numbers: true, shake: true, lowfx: false, haptics: true, difficulty: 'normal', volume: 100, musicVolume: 100 },
};

// Old, hand-edited or damaged saves: keep every value that is usable and replace only what is not.
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const num = (v, def = 0) => { const n = typeof v === 'string' && v.trim() ? Number(v) : v; return Number.isFinite(n) ? n : def; };
const mapOf = (v, fix) => Object.fromEntries(Object.entries(isObj(v) ? v : {}).map(([k, x]) => [k, fix(x, k)]).filter(([, x]) => x !== undefined));
// same keys and types as `def`; anything else falls back to the default
const like = (def, v) => {
  if (typeof def === 'number') return num(v, def);
  if (isObj(def)) return { ...(isObj(v) ? v : {}), ...mapOf(def, (d, k) => like(d, isObj(v) ? v[k] : undefined)) };
  return typeof v === typeof def ? v : def;
};
const COUNTS = ['meta', 'eternal', 'heatMax', 'heatSel', 'objBest', 'milestones'];

function load() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* storage unavailable or not JSON */ }
  const s = like(DEFAULT, raw);
  for (const k of COUNTS) s[k] = mapOf(s[k], (v) => num(v));
  s.records = mapOf(s.records, (r, k) => (isObj(r) ? like(k.startsWith('stage:') ? { time: 0, heatWon: -1, wins: 0 } : { runs: 0, wins: 0, time: 0 }, r) : undefined));
  s.daily = mapOf(s.daily, (d) => (isObj(d) ? like({ time: 0, kills: 0 }, d) : undefined));
  s.seals = mapOf(s.seals, (x) => (isObj(x) ? x : undefined));
  s.stageBearers = mapOf(s.stageBearers, (x) => (Array.isArray(x) ? x : undefined));
  if (!Object.hasOwn(DIFFICULTY, s.settings.difficulty)) s.settings.difficulty = 'normal';
  if (!Object.hasOwn(STAGES, s.lastStage)) s.lastStage = 'gloam';
  return s;
}

export const save = load();

export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* ignore */ }
}

export function resetSave() {
  const s = structuredClone(DEFAULT);
  for (const k of Object.keys(save)) delete save[k];
  Object.assign(save, s);
  persist();
}
