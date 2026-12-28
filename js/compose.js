// De la partition aux notes. Une semaine = une mesure à 7/8, un jour = une croche.
import { firstWeekday } from './score.js';

const MAJOR = { scale: [0, 2, 4, 7, 9], loops: [
  [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]],
  [[0, 4, 7], [4, 7, 11], [5, 9, 12], [7, 11, 14]],
  [[0, 4, 7], [5, 9, 12], [2, 5, 9], [7, 11, 14]],
] };
const MINOR = { scale: [0, 3, 5, 7, 10], loops: [
  [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]],
  [[0, 3, 7], [5, 8, 12], [8, 12, 15], [7, 11, 14]],
  [[0, 3, 7], [10, 14, 17], [8, 12, 15], [7, 11, 14]],
] };
// Registre de chaque voix (note MIDI centrale)
const CENTRE = [74, 81, 67, 53, 71, 86];
const SLOT_SHIFT = [-9, 0, 3, 5];

export function rng(seed) {
  let a = 2166136261;
  for (const c of String(seed)) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const monthOf = (year, day) => new Date(Date.UTC(year, 0, 1 + day)).getUTCMonth();

/** Les longues absences sont repliées : deux mesures de silence suffisent à les entendre. */
function layBars(score) {
  const shift = firstWeekday(score.year);
  const weeks = Math.floor((score.lastDay + shift) / 7) + 1;
  const byWeek = Array.from({ length: weeks }, () => []);
  for (const e of score.events) byWeek[Math.floor((e.day + shift) / 7)].push(e);
  const bars = [];
  let empty = 0;
  byWeek.forEach((events, week) => {
    empty = events.length ? 0 : empty + 1;
    if (empty > 2) { bars.at(-1).folded = (bars.at(-1).folded || 0) + 1; return; }
    const day = Math.min(score.lastDay, Math.max(0, week * 7 - shift + 3));
    bars.push({ week, events, month: monthOf(score.year, day), shift });
  });
  return bars;
}

export function compose(score) {
  const { year, events } = score;
  const random = rng(`${score.name.toLowerCase()}/${year}`);
  const tonic = [0, 2, 3, 5, 7, 9, 10][Math.floor(random() * 7)];
  const bars = layBars(score);

  // Mode de chaque mois : plus nocturne que la moyenne de l'année = mineur
  const months = Array.from({ length: 12 }, () => ({ n: 0, night: 0 }));
  const slots = [0, 0, 0, 0];
  for (const e of events) {
    const m = months[monthOf(year, e.day)];
    m.n += e.level;
    slots[e.slot] += e.level;
    if (e.slot === 0) m.night += e.level;
  }
  const sum = slots.reduce((a, b) => a + b, 0) || 1;
  const average = slots[0] / sum;
  for (const m of months) {
    m.minor = m.night >= 2 && (average > 0.6 || m.night / m.n > average * 1.15);
    m.loop = Math.floor(random() * 3);
  }

  const weight = (b) => b.events.reduce((s, e) => s + e.level, 0);
  const active = bars.map(weight).filter(Boolean).sort((a, b) => a - b);
  const median = active[active.length >> 1] || 0;
  const strong = active[Math.floor(active.length * 0.75)] || 0;
  const density = active.length ? events.length / active.length : 0;
  const eighth = 0.3 - Math.min(1, density / 10) * 0.065;
  const sparse = density < 3;

  const notes = [];
  const add = (p, d, m, v, voice) => notes.push({ p, d, m, v, voice });
  const last = CENTRE.slice();

  bars.forEach((bar, i) => {
    const at = i * 7;
    const month = months[bar.month];
    const mode = month.minor ? MINOR : MAJOR;
    const chord = mode.loops[month.loop][i % 4].map((x) => x + tonic);
    const classes = new Set(chord.map((x) => x % 12));
    const scale = new Set(mode.scale.map((x) => (x + tonic) % 12));
    const w = weight(bar);
    bar.minor = month.minor;
    bar.weight = w;
    const root = 36 + (chord[0] % 12);

    if (!w) {
      // semaine sans commit : un bourdon presque éteint
      add(at, 7, root, 0.25, 'bass');
    } else {
      add(at, 1.8, root, 0.8, 'bass');
      add(at + 4, 1.4, root + 7, 0.6, 'bass');
      if (w >= median) {
        for (const b of [2, 3, 5, 6]) for (const c of chord) add(at + b, 0.45, 48 + (c % 12) + (c % 12 < 4 ? 12 : 0), 0.3, 'chord');
      } else {
        for (const c of chord) add(at, 6, 48 + (c % 12) + (c % 12 < 4 ? 12 : 0), 0.16, 'chord');
      }
      if (w >= median && active.length > 3) { add(at, 1, 0, 0.75, 'kick'); add(at + 4, 1, 0, 0.55, 'kick'); }
      if (w >= strong && active.length > 3) {
        for (const b of [2, 5]) add(at + b, 1, 0, 0.45, 'snare');
        for (let b = 0; b < 7; b++) add(at + b + 0.5, 0.5, 0, b % 2 ? 0.22 : 0.32, 'hat');
      }
    }
    if (i && bars[i - 1].month !== bar.month) add(at, 7, 84 + tonic - (tonic > 6 ? 12 : 0), 0.4, 'bell');

    for (const e of bar.events) {
      const beat = (e.day + bar.shift) % 7;
      const p = at + beat + (e.slot >= 2 ? 0.5 : 0);
      const centre = CENTRE[e.voice] + SLOT_SHIFT[e.slot];
      const onChord = beat === 0 || beat === 2 || beat === 4 || e.level > 2;
      const options = [];
      for (let m = centre - 9; m <= centre + 9; m++) if ((onChord ? classes : scale).has(m % 12)) options.push(m);
      // La mélodie marche : on préfère une note proche de la précédente, sans la répéter
      const target = last[e.voice] + (random() - 0.5) * 9;
      const pitch = options.reduce((best, m) =>
        (Math.abs(m - target) + (m === last[e.voice] ? 2.5 : 0) < Math.abs(best - target) + (best === last[e.voice] ? 2.5 : 0) ? m : best));
      last[e.voice] = pitch;
      const v = 0.5 + e.level * 0.11;
      const up = (from) => { let m = from + 3; while (!classes.has(m % 12)) m++; return m; };
      add(p, sparse ? 1.8 : 0.5 + e.level * 0.3, pitch, v, e.voice);
      if (e.level >= 2) add(p, 0.5 + e.level * 0.25, up(pitch), v * 0.6, e.voice);
      if (e.level >= 3) add(p + 0.25, 0.3, up(up(pitch)), v * 0.55, e.voice);
      if (e.level >= 4) add(p + 0.5, 0.4, up(up(up(pitch))), v * 0.5, e.voice);
      if (sparse) { // peu de commits : chacun résonne plus longtemps
        add(p + 1, 1.5, up(pitch), v * 0.55, e.voice);
        add(p + 2, 2, up(up(pitch)), v * 0.4, e.voice);
      }
    }
  });

  // Accord final sur la tonique, dans le mode du dernier mois
  const end = bars.length * 7;
  const third = bars.at(-1)?.minor ? 3 : 4;
  add(end, 6, 36 + tonic, 0.9, 'bass');
  add(end, 1, 0, 0.7, 'kick');
  [0, third, 7, 12].forEach((x, i) => add(end + i * 0.12, 6, 60 + tonic + x, 0.6, i % 2 ? 0 : 1));
  notes.sort((a, b) => a.p - b.p);

  const minorBars = bars.filter((b) => b.weight && b.minor).length;
  const best = slots.indexOf(Math.max(...slots));
  return {
    score, bars, notes, tonic, eighth, slots, months,
    minor: minorBars * 2 > active.length,
    form: ['nocturne', 'aubade', 'promenade', 'serenade'][best],
    length: end + 7,
    seconds: (end + 7) * eighth,
  };
}

/** Début (en croches) du passage le plus dense d'une durée donnée, calé sur une mesure. */
export function bestWindow(piece, seconds) {
  const span = Math.max(1, Math.round(seconds / piece.eighth / 7));
  let best = 0;
  let top = -1;
  for (let i = 0; i === 0 || i + span <= piece.bars.length + 1; i++) {
    const s = piece.bars.slice(i, i + span).reduce((a, b) => a + b.weight, 0);
    if (s > top) { top = s; best = i; }
  }
  return best * 7;
}
