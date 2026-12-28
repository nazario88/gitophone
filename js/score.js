// Des commits à la partition. Fonctions pures : mêmes commits, même musique.

export const VOICES = 6; // 5 projets principaux + « tous les autres »
const DAY = 86400000;

export const daysInYear = (y) => (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / DAY;
/** Lundi = 0 */
export const firstWeekday = (y) => (new Date(Date.UTC(y, 0, 1)).getUTCDay() + 6) % 7;

/** 0 nuit (22 h-6 h), 1 matin, 2 après-midi, 3 soirée */
export const slotOf = (hour) => (hour < 6 || hour >= 22 ? 0 : hour < 12 ? 1 : hour < 18 ? 2 : 3);

/** L'heure est lue telle quelle : c'est celle de la montre de la personne qui a commité. */
export function parseLocal(iso) {
  const m = /^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)/.exec(iso || '');
  if (!m) return null;
  const [y, mo, d, h] = m.slice(1).map(Number);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23) return null;
  return { year: y, day: (Date.UTC(y, mo - 1, d) - Date.UTC(y, 0, 1)) / DAY, hour: h };
}

const levelOf = (n) => (n >= 8 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : 1);

/** commits : [{ repo, date, weight? }] */
export function buildScore(commits, { year, name = '', source = 'github', total, today = new Date() }) {
  const perRepo = new Map();
  const kept = [];
  for (const c of commits) {
    const at = parseLocal(c.date);
    if (!at || at.year !== year) continue;
    const w = c.weight || 1;
    perRepo.set(c.repo, (perRepo.get(c.repo) || 0) + w);
    kept.push({ ...at, repo: c.repo, w });
  }
  const ranked = [...perRepo].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const top = ranked.length <= VOICES ? ranked.length : VOICES - 1;
  const voiceOf = new Map(ranked.map(([repo], i) => [repo, Math.min(i, top)]));
  const voices = ranked.slice(0, top).map(([label, count]) => ({ label, count: Math.round(count) }));
  if (ranked.length > top) {
    const rest = ranked.slice(top);
    voices.push({ label: null, others: rest.length, count: Math.round(rest.reduce((s, r) => s + r[1], 0)) });
  }

  const cells = new Map();
  for (const c of kept) {
    const key = c.day * 32 + slotOf(c.hour) * 8 + voiceOf.get(c.repo);
    cells.set(key, (cells.get(key) || 0) + c.w);
  }
  const events = [...cells].sort((a, b) => a[0] - b[0]).map(([k, n]) => ({
    day: k >> 5, slot: (k >> 3) & 3, voice: k & 7, level: levelOf(n),
  }));

  let lastDay = daysInYear(year) - 1;
  if (year === today.getFullYear()) {
    const now = (Date.UTC(year, today.getMonth(), today.getDate()) - Date.UTC(year, 0, 1)) / DAY;
    lastDay = Math.max(now, events.length ? events.at(-1).day : 0);
  }
  return { year, name, source, voices, events, lastDay, total: total ?? kept.length };
}

// ---- Lien de partage : la partition entière tient dans l'adresse ----

const toB64 = (u8) => btoa(Array.from(u8, (b) => String.fromCharCode(b)).join(''))
  .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const fromB64 = (s) => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

async function pipe(u8, stream, max = Infinity) {
  const reader = new Blob([u8]).stream().pipeThrough(stream).getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) { reader.cancel(); throw new Error('too-big'); }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** Les noms de projets ne sont volontairement pas inclus. */
export async function encodeScore(s) {
  const name = new TextEncoder().encode(s.name.slice(0, 39));
  const n = Math.min(s.total, 0xffffff);
  const bytes = [1, s.year - 2000, s.lastDay & 255, s.lastDay >> 8, n & 255, (n >> 8) & 255, n >> 16,
    s.voices.length, name.length, ...name];
  let prev = 0;
  for (const e of s.events) {
    bytes.push(e.day - prev, (e.slot << 5) | (e.voice << 2) | (e.level - 1));
    prev = e.day;
  }
  // l'écart entre deux jours peut dépasser 255 : on le coupe avec un marqueur
  const safe = [];
  const head = 9 + name.length;
  bytes.forEach((b, i) => {
    if (i >= head && (i - head) % 2 === 0) while (b > 254) { safe.push(255, 0); b -= 254; }
    safe.push(b);
  });
  return toB64(await pipe(new Uint8Array(safe), new CompressionStream('deflate-raw')));
}

export async function decodeScore(text) {
  if (text.length > 12000) throw new Error('too-big');
  const b = await pipe(fromB64(text), new DecompressionStream('deflate-raw'), 20000);
  if (b[0] !== 1 || b.length < 9) throw new Error('bad-score');
  const year = 2000 + b[1];
  const lastDay = b[2] | (b[3] << 8);
  const count = b[7];
  const head = 9 + b[8];
  if (lastDay > 365 || count > VOICES || b[8] > 160) throw new Error('bad-score');
  const events = [];
  let day = 0;
  for (let i = head; i + 1 < b.length; i += 2) {
    if (b[i] === 255) { day += 254; continue; }
    day += b[i];
    const e = { day, slot: b[i + 1] >> 5, voice: (b[i + 1] >> 2) & 7, level: (b[i + 1] & 3) + 1 };
    if (day > lastDay || e.slot > 3 || e.voice >= count) throw new Error('bad-score');
    events.push(e);
  }
  return {
    year, lastDay, events, source: 'link',
    name: new TextDecoder().decode(b.slice(9, head)),
    total: b[4] | (b[5] << 8) | (b[6] << 16),
    voices: Array.from({ length: count }, () => ({ label: null })),
  };
}
