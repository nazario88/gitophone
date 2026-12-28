// Le graphe de contributions et les pistes. Même dessin pour la page, l'image et la vidéo.

export const COLORS = {
  bg: '#0F1218', panel: '#171B24', line: '#2B3242', text: '#EDF0F7', soft: '#A9B2C5', empty: '#232938', rhythm: '#8490A8',
  voices: ['#6EA8FE', '#F6A55B', '#5FD08F', '#F687B3', '#B794F6', '#4FD1D9'],
};
const FONT = '"Instrument Sans", sans-serif';
const DRUMS = { kick: 0.78, snare: 0.67, hat: 0.57 };
const REST = 0.34; // opacité de ce qui n'a pas encore été joué

/** Projet dominant et intensité de chaque jour, calculés une fois par morceau. */
function cellsOf(piece) {
  if (piece.cells) return piece.cells;
  piece.cells = piece.bars.map((bar) => {
    const days = Array.from({ length: 7 }, () => ({ sum: 0, by: {} }));
    for (const e of bar.events) {
      const d = days[(e.day + bar.shift) % 7];
      d.sum += e.level;
      d.by[e.voice] = (d.by[e.voice] || 0) + e.level;
    }
    return days.map((d) => ({ sum: d.sum, by: Object.entries(d.by).sort((a, b) => b[1] - a[1]).map(([v]) => Number(v)) }));
  });
  return piece.cells;
}

export function drawGrid(g, piece, { x, y, w, h, pos = 0, live = false, muted = new Set(), months }) {
  const cells = cellsOf(piece);
  const cw = (w / piece.length) * 7;
  const label = 24;
  const ch = (h - label - 8) / 7;
  const gap = Math.max(1, Math.min(3, cw * 0.17));
  const started = pos > 0;
  const { score } = piece;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.font = `500 13px ${FONT}`;
  let free = -1;
  cells.forEach((days, i) => {
    const at = x + i * cw;
    const bar = piece.bars[i];
    if ((!i || piece.bars[i - 1].month !== bar.month) && at >= free) {
      const name = months[bar.month];
      const width = g.measureText(name).width;
      if (at + width < x + w) { g.globalAlpha = 1; g.fillStyle = COLORS.soft; g.fillText(name, at + 1, y + 13); free = at + width + 6; }
    }
    days.forEach((d, k) => {
      const day = bar.week * 7 + k - bar.shift;
      if (day < 0 || day > score.lastDay) return;
      const p = i * 7 + k;
      const age = pos - p;
      const hot = live && age >= 0 && age < 1.6 ? 1 - age / 1.6 : 0;
      const voice = d.by.find((v) => !muted.has(v));
      const on = voice !== undefined;
      g.fillStyle = on ? COLORS.voices[voice] : COLORS.empty;
      const strength = on ? 0.62 + Math.min(0.38, d.sum * 0.08) : 1;
      g.globalAlpha = !on ? 1 : started && age < 0 ? strength * REST : strength;
      const grow = on ? hot * gap * 0.9 : 0;
      const [cx, cy] = [at + gap / 2 - grow, y + label + k * ch + gap / 2 - grow];
      const [sw, sh] = [cw - gap + grow * 2, ch - gap + grow * 2];
      if (on && hot) g.globalAlpha = 1;
      g.beginPath(); g.roundRect(cx, cy, sw, sh, Math.min(4, sw * 0.22)); g.fill();
      if (on && hot) { g.globalAlpha = hot * 0.75; g.fillStyle = '#fff'; g.fill(); }
    });
  });
  g.globalAlpha = 1;
}

/** Une piste par projet, plus l'accompagnement. from/to : portion visible, en croches. */
export function drawLanes(g, piece, { x, y, w, lane, pos = 0, live = false, muted = new Set(), from = 0, to = piece.length }) {
  const count = piece.score.voices.length;
  const scale = w / (to - from);
  const X = (p) => x + (p - from) * scale;
  const started = pos > 0;
  if (!piece.spans) {
    piece.spans = Array.from({ length: count }, (_, v) => {
      const m = piece.notes.filter((n) => n.voice === v).map((n) => n.m);
      return m.length ? [Math.min(...m), Math.max(...m)] : [60, 72];
    });
  }
  g.save();
  g.beginPath(); g.rect(x, y, w, lane * (count + 1)); g.clip();
  g.fillStyle = COLORS.line;
  for (let i = 0; i <= count; i++) g.fillRect(x, Math.round(y + i * lane), w, 1);
  piece.bars.forEach((b, i) => {
    if (i && piece.bars[i - 1].month !== b.month) { g.globalAlpha = 0.6; g.fillRect(Math.round(X(i * 7)), y, 1, lane * (count + 1)); }
  });
  // Un bloc par période d'activité, comme les clips d'un logiciel de musique
  piece.clips ??= Array.from({ length: count + 1 }, (_, v) => {
    const out = [];
    piece.bars.forEach((b, i) => {
      if (v === count ? !b.weight : !b.events.some((e) => e.voice === v)) return;
      if (out.length && out.at(-1)[1] === i * 7) out.at(-1)[1] += 7; else out.push([i * 7, i * 7 + 7]);
    });
    return out;
  });
  piece.clips.forEach((list, v) => {
    const off = v === count ? muted.has('bass') : muted.has(v);
    g.fillStyle = off ? COLORS.empty : v === count ? COLORS.rhythm : COLORS.voices[v];
    for (const [a, b] of list) {
      const cut = started ? Math.max(a, Math.min(b, pos)) : b;
      const box = (p, q, alpha) => {
        if (q <= p || X(q) < x || X(p) > x + w) return;
        g.globalAlpha = off ? 0.5 : alpha;
        g.beginPath(); g.roundRect(X(p) + 0.5, y + v * lane + 5, X(q) - X(p) - 1, lane - 9, 5); g.fill();
      };
      box(a, cut, 0.2);
      box(cut, b, 0.09);
    }
  });
  for (const n of piece.notes) {
    if (n.p > to) break;
    const solo = typeof n.voice === 'number';
    if (solo && n.voice >= count) continue;
    const drum = DRUMS[n.voice];
    const len = drum ? Math.max(1.5, Math.min(5, scale * 0.3)) : Math.max(3.5, Math.min(n.d, 3) * scale * 0.85);
    if (X(n.p) + len < x) continue;
    const row = solo ? n.voice : count;
    const [low, high] = solo ? piece.spans[row] : [30, 90];
    const size = Math.max(3, lane * 0.085);
    const share = drum ?? 0.24 + 0.54 * (1 - (n.m - low) / Math.max(1, high - low));
    const cy = y + row * lane + lane * (drum ?? (solo ? share : 0.2 + 0.28 * (1 - (n.m - low) / (high - low))));
    const lit = live && pos >= n.p && pos < n.p + Math.max(0.8, Math.min(3, n.d));
    const off = muted.has(n.voice);
    g.fillStyle = off ? COLORS.empty : lit ? '#fff' : solo ? COLORS.voices[n.voice] : COLORS.rhythm;
    g.globalAlpha = off || lit ? 1 : (started && n.p > pos ? REST : 1) * (solo ? 1 : 0.65);
    const thick = lit && !off ? size * 1.7 : size;
    g.beginPath(); g.roundRect(X(n.p), cy - thick / 2, len, thick, Math.min(thick, len) / 2); g.fill();
  }
  g.restore();
}

export function drawHead(g, x, y, h) {
  g.fillStyle = '#fff';
  g.fillRect(Math.round(x) - 1, y, 2, h);
}

/** Composition complète, 16:9, pour l'image et la vidéo. */
export function drawScene(g, piece, { w, h, text, pos = 0, live = false, muted = new Set() }) {
  const u = w / 1200;
  g.save();
  g.scale(u, u);
  const H = h / u;
  g.fillStyle = COLORS.bg; g.fillRect(0, 0, 1200, H);
  g.textBaseline = 'alphabetic';
  g.fillStyle = COLORS.text;
  let px = 62;
  do { g.font = `600 ${px}px ${FONT}`; px -= 2; } while (g.measureText(text.title).width > 1072 && px > 24);
  g.letterSpacing = '-2px';
  g.fillText(text.title, 62, 106);
  g.letterSpacing = '0px';
  g.fillStyle = COLORS.soft;
  g.font = `500 26px ${FONT}`;
  g.fillText(text.line, 64, 148);
  const count = piece.score.voices.length + 1;
  const top = 182;
  drawGrid(g, piece, { x: 64, y: top, w: 1072, h: 176, pos, live, muted, months: text.months });
  if (live) drawHead(g, 64 + (pos / piece.length) * 1072, top + 20, 150);
  const lane = (H - top - 176 - 24 - 62) / count;
  // En vidéo, les pistes défilent de près ; sur l'image, on voit l'année entière
  const view = live ? { from: pos - 22, to: pos + 48 } : {};
  drawLanes(g, piece, { x: live ? 0 : 64, y: top + 192, w: live ? 1200 : 1072, lane, pos, live, muted, ...view });
  if (live) drawHead(g, (22 / 70) * 1200, top + 192, lane * count);
  g.fillStyle = COLORS.soft;
  g.font = `500 20px ${FONT}`;
  g.fillText(text.url, 64, H - 24);
  g.restore();
}
