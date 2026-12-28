// Le carton perforé : même dessin pour la page, l'affiche et la vidéo.

export const COLORS = {
  pink: '#F7B3C6', ink: '#231A4E', card: '#0E5B4F', fold: '#0B4E44', edge: '#083B34', brass: '#FFC93C',
  voices: ['#FFD24A', '#FFFFFF', '#FF8A6B', '#8FD6FF', '#C4EE6B', '#F9A8E8'], drum: '#5FA596',
};
const LOW = 38;
const HIGH = 106;
const DRUMS = { kick: 0, snare: 1, hat: 2 };

/** Dessine un tronçon de carton. x0 = position (en croches) du bord gauche. */
export function drawCard(g, piece, { x, y, w, h, scale, from, now = -1, muted = new Set(), months, silence, still = false }) {
  const X = (p) => x + (p - from) * scale;
  const to = from + w / scale;
  const top = y + h * 0.13;
  const drumH = h * 0.11;
  const field = h - h * 0.13 - drumH - h * 0.05;
  const dot = Math.max(1.6, (field / (HIGH - LOW)) * 2.3);
  const end = piece.length;
  g.save();
  g.beginPath(); g.rect(x, y - 12, w, h + 24); g.clip();

  // Panneaux pliés en accordéon, deux mesures chacun
  for (let p = Math.floor(from / 14) * 14; p < to && p < end; p += 14) {
    if (p < 0) continue;
    const odd = (p / 14) % 2;
    const a = X(p);
    const b = X(Math.min(end, p + 14));
    const lift = Math.min(6, h * 0.015);
    g.fillStyle = odd ? COLORS.card : COLORS.fold;
    g.beginPath();
    g.moveTo(a, y + (odd ? lift : 0)); g.lineTo(b + 0.6, y + (odd ? 0 : lift));
    g.lineTo(b + 0.6, y + h - (odd ? 0 : lift)); g.lineTo(a, y + h - (odd ? lift : 0));
    g.fill();
  }

  // Noms des mois et repli des longues absences
  g.textBaseline = 'middle';
  piece.bars.forEach((bar, i) => {
    const at = X(i * 7);
    if (at > x + w || at < x - 260) return;
    const px = Math.max(10, h * 0.062);
    if (!i || piece.bars[i - 1].month !== bar.month) {
      g.fillStyle = COLORS.brass;
      g.font = `${px}px Shrikhand, serif`;
      g.fillText(months[bar.month], at + 6, y + h * 0.085);
    }
    if (bar.folded && silence) {
      g.fillStyle = '#BFE3DA';
      g.font = `600 ${Math.max(10, px * 0.7)}px "Hanken Grotesk", sans-serif`;
      g.fillText(silence(bar.folded), at + 6, top + field * 0.5);
    }
  });

  for (const n of piece.notes) {
    const a = X(n.p);
    if (a > x + w) break;
    const drum = DRUMS[n.voice];
    const support = drum === undefined && typeof n.voice === 'string';
    const len = Math.max(dot, (drum === undefined ? Math.min(n.d, 3) * scale * 0.86 : dot));
    if (a + len < x) continue;
    if (support && n.voice === 'chord' && n.d > 1) continue;
    const cy = drum === undefined
      ? top + field * (1 - (n.m - LOW) / (HIGH - LOW))
      : top + field + drumH * (0.25 + drum * 0.3);
    const lit = !still && now >= n.p && now < n.p + Math.max(0.7, Math.min(3, n.d));
    const off = muted.has(n.voice);
    g.fillStyle = off ? COLORS.edge : typeof n.voice === 'number' ? COLORS.voices[n.voice] : COLORS.drum;
    if (lit && !off) {
      g.globalAlpha = 0.35;
      g.beginPath(); g.roundRect(a - dot, cy - dot * 1.5, len + dot * 2, dot * 3, dot * 1.5); g.fill();
      g.globalAlpha = 1;
      if (typeof n.voice !== 'number') g.fillStyle = COLORS.brass;
    }
    const hh = lit && !off ? dot * 1.35 : dot;
    g.beginPath(); g.roundRect(a, cy - hh / 2, len, hh, hh / 2); g.fill();
  }
  g.restore();
}

/** La barre de lecture en laiton. */
export function drawReader(g, x, y, h) {
  g.fillStyle = COLORS.ink;
  g.fillRect(x - 3, y - 12, 6, h + 24);
  g.fillStyle = COLORS.brass;
  g.beginPath(); g.arc(x, y - 12, 8, 0, 7); g.arc(x, y + h + 12, 8, 0, 7); g.fill();
}

function heading(g, { title, line, w, y, size }) {
  g.fillStyle = COLORS.ink;
  g.textBaseline = 'alphabetic';
  let px = size;
  do { g.font = `${px}px Shrikhand, serif`; px -= 2; } while (g.measureText(title).width > w - 128 && px > 20);
  g.fillText(title, 64, y);
  g.font = `600 ${Math.round(size * 0.4)}px "Hanken Grotesk", sans-serif`;
  g.fillText(line, 66, y + size * 0.66);
}

/** Affiche : l'année entière, sur quatre bandes. */
export function drawPoster(canvas, piece, text) {
  const [w, h] = [1200, 675];
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d');
  g.fillStyle = COLORS.pink; g.fillRect(0, 0, w, h);
  heading(g, { ...text, w, y: 88, size: 58 });
  const rows = piece.bars.length > 26 ? 4 : piece.bars.length > 10 ? 2 : 1;
  const span = Math.ceil((piece.bars.length + 1) / rows) * 7;
  const gap = 14;
  const rh = (h - 158 - 58 - gap * (rows - 1)) / rows;
  for (let i = 0; i < rows; i++) {
    drawCard(g, piece, { x: 64, y: 158 + i * (rh + gap), w: w - 128, h: rh, scale: (w - 128) / span, from: i * span, months: text.months, still: true });
  }
  g.fillStyle = COLORS.ink;
  g.font = '600 20px "Hanken Grotesk", sans-serif';
  g.fillText(text.url, 66, h - 24);
}

/** Une image de la vidéo. */
export function drawFrame(g, piece, now, muted, text) {
  const [w, h] = [1280, 720];
  g.fillStyle = COLORS.pink; g.fillRect(0, 0, w, h);
  heading(g, { ...text, w, y: 104, size: 64 });
  const card = { x: 0, y: 200, w, h: 420, scale: 26 };
  drawCard(g, piece, { ...card, from: now - 380 / 26, now, muted, months: text.months, silence: text.silence });
  drawReader(g, 380, card.y, card.h);
  g.fillStyle = COLORS.ink;
  g.font = '600 24px "Hanken Grotesk", sans-serif';
  g.fillText(text.url, 66, h - 34);
}
