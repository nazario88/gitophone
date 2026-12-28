// L'instrument : tout est synthétisé, aucun échantillon à télécharger.
import { rng } from './compose.js';

const hz = (m) => 440 * 2 ** ((m - 69) / 12);

function noiseBuffer(ctx, seconds, shape) {
  const random = rng('souffle');
  const buf = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = (random() * 2 - 1) * shape(i / d.length);
  }
  return buf;
}

export function createOrgan(ctx, destination) {
  const out = ctx.createGain();
  out.gain.value = 0.55;
  const squeeze = ctx.createDynamicsCompressor();
  squeeze.threshold.value = -16;
  squeeze.ratio.value = 5;
  squeeze.release.value = 0.2;
  const loud = ctx.createGain();
  loud.gain.value = 1.8;
  const limit = ctx.createDynamicsCompressor(); // garde-fou des semaines très chargées
  limit.threshold.value = -5;
  limit.knee.value = 0;
  limit.ratio.value = 20;
  limit.attack.value = 0.001;
  limit.release.value = 0.08;
  const ceiling = ctx.createGain();
  ceiling.gain.value = 0.85;
  out.connect(squeeze).connect(loud).connect(limit).connect(ceiling).connect(destination);

  const hall = ctx.createConvolver();
  hall.buffer = noiseBuffer(ctx, 2.2, (x) => (1 - x) ** 3.2);
  const wet = ctx.createGain();
  wet.gain.value = 0.32;
  hall.connect(wet).connect(out);
  const hiss = noiseBuffer(ctx, 1, () => 1);

  const mix = { 0: [0.3, -0.15], 1: [0.24, 0.35], 2: [0.3, -0.45], 3: [0.22, 0.15], 4: [0.4, 0.5], 5: [0.16, -0.6],
    bass: [0.42, 0], chord: [0.16, 0.1], kick: [0.7, 0], snare: [0.2, 0.1], hat: [0.09, 0.3], bell: [0.18, 0.4] };
  const bus = {};
  for (const [id, [level, pan]] of Object.entries(mix)) {
    const g = ctx.createGain();
    g.gain.value = level;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    const send = ctx.createGain();
    send.gain.value = id === 'kick' || id === 'bass' ? 0.08 : 0.6;
    g.connect(p).connect(out);
    p.connect(send).connect(hall);
    bus[id] = g;
  }

  /** Enveloppe d'une note ; tout est débranché quand elle s'éteint. */
  function envelope(id, t, attack, hold, release, peak) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + Math.max(attack, hold));
    g.gain.exponentialRampToValueAtTime(0.0008, t + Math.max(attack, hold) + release);
    g.connect(bus[id]);
    return { g, end: t + Math.max(attack, hold) + release + 0.02 };
  }
  function osc(type, f, t, end, gain, to, detune = 0) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = detune;
    const g = ctx.createGain();
    g.gain.value = gain;
    o.connect(g).connect(to);
    o.start(t);
    o.stop(end);
    o.onended = () => g.disconnect(); // une note finie ne coûte plus rien
    return { o, g };
  }
  function hush(t, end, type, f, gain, to) {
    const s = ctx.createBufferSource();
    s.buffer = hiss;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = gain;
    s.connect(filter).connect(g).connect(to);
    s.start(t, (f % 7) / 10);
    s.stop(Math.min(end, t + 0.9));
    s.onended = () => g.disconnect();
  }

  const play = {
    // Flûte d'orgue : tuyau bouché + souffle à l'attaque
    0(t, f, d, v) {
      const { g, end } = envelope(0, t, 0.018, d, 0.14, v);
      osc('sine', f, t, end, 0.75, g);
      osc('sine', f * 2, t, end, 0.2, g, 3);
      osc('triangle', f, t, end, 0.3, g, -7);
      hush(t, t + 0.05, 'bandpass', f * 3, 0.35, g);
    },
    // Célesta : FM courte
    1(t, f, d, v) {
      const { g, end } = envelope(1, t, 0.003, 0.01, 1.1, v);
      const { o } = osc('sine', f, t, end, 1, g);
      const mod = osc('sine', f * 4, t, end, 0, o.frequency);
      mod.g.gain.setValueAtTime(f * 1.4 * v, t);
      mod.g.gain.exponentialRampToValueAtTime(0.01, t + 0.35);
    },
    // Pizzicato
    2(t, f, d, v) {
      const { g, end } = envelope(2, t, 0.004, 0.02, 0.38, v);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 2;
      lp.frequency.setValueAtTime(f * 7, t);
      lp.frequency.exponentialRampToValueAtTime(f * 1.2, t + 0.25);
      lp.connect(g);
      osc('sawtooth', f, t, end, 0.55, lp, -4);
      osc('triangle', f, t, end, 0.6, lp, 4);
    },
    // Basson : anche dans le grave
    3(t, f, d, v) {
      const { g, end } = envelope(3, t, 0.03, d, 0.12, v);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = Math.min(1800, f * 5);
      lp.connect(g);
      osc('square', f, t, end, 0.4, lp);
      osc('sawtooth', f, t, end, 0.4, lp, 6);
    },
    // Marimba
    4(t, f, d, v) {
      const { g, end } = envelope(4, t, 0.002, 0.01, 0.5, v);
      osc('sine', f, t, end, 1, g);
      const top = envelope(4, t, 0.001, 0.004, 0.09, v * 0.4);
      osc('sine', f * 3.93, t, top.end, 1, top.g);
    },
    // Grelots
    5(t, f, d, v) {
      const { g, end } = envelope(5, t, 0.002, 0.01, 0.7, v);
      [1, 2.76, 5.4].forEach((r, i) => f * r < 16000 && osc('sine', f * r, t, end, 0.7 / (i + 1), g));
    },
    bass(t, f, d, v) {
      const { g, end } = envelope('bass', t, 0.02, d * 0.8, 0.25, v);
      osc('triangle', f, t, end, 0.8, g);
      osc('sine', f * 2, t, end, 0.35, g);
    },
    chord(t, f, d, v) {
      const { g, end } = envelope('chord', t, 0.012, d, 0.1, v);
      osc('triangle', f, t, end, 0.8, g, 5);
      osc('square', f, t, end, 0.12, g, -5);
    },
    bell(t, f, d, v) {
      const { g, end } = envelope('bell', t, 0.002, 0.01, 2.4, v);
      [1, 2, 2.99, 4.2].forEach((r, i) => osc('sine', f * r, t, end, 0.6 / (i + 1), g));
    },
    kick(t, f, d, v) {
      const { g, end } = envelope('kick', t, 0.002, 0.01, 0.28, v);
      const { o } = osc('sine', 110, t, end, 1, g);
      o.frequency.setValueAtTime(120, t);
      o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
    },
    snare(t, f, d, v) {
      const { g, end } = envelope('snare', t, 0.001, 0.01, 0.16, v);
      hush(t, end, 'bandpass', 2100, 1.2, g);
      osc('triangle', 190, t, t + 0.07, 0.4, g);
    },
    hat(t, f, d, v) {
      const { g, end } = envelope('hat', t, 0.001, 0.005, 0.06, v);
      hush(t, end, 'highpass', 8200, 1, g);
    },
  };

  return {
    note(n, when, eighth) { play[n.voice](Math.max(when, ctx.currentTime), hz(n.m), Math.max(0.05, n.d * eighth * 0.92), n.v); },
    mute(voice, on) { bus[voice].gain.setTargetAtTime(on ? 0 : mix[voice][0], ctx.currentTime, 0.02); },
    fade(t) { out.gain.setTargetAtTime(0, t, 0.05); },
    dispose() { out.disconnect(); squeeze.disconnect(); ceiling.disconnect(); hall.disconnect(); },
  };
}

/** Rend le morceau entier et l'emballe en WAV 16 bits. */
export async function renderWav(piece, muted) {
  const rate = 44100;
  const ctx = new OfflineAudioContext(2, Math.ceil((piece.seconds + 2) * rate), rate);
  const organ = createOrgan(ctx, ctx.destination);
  muted.forEach((v) => organ.mute(v, true));
  // Créer toutes les notes d'avance ferait calculer des milliers d'oscillateurs muets :
  // on suspend le rendu chaque seconde pour ne programmer que la suivante.
  const notes = piece.notes.filter((n) => !muted.has(n.voice));
  let next = 0;
  const fill = (until) => {
    for (; next < notes.length && notes[next].p * piece.eighth < until; next++) {
      organ.note(notes[next], notes[next].p * piece.eighth + 0.05, piece.eighth);
    }
  };
  if (ctx.suspend) {
    fill(1.1);
    for (let s = 1; s < piece.seconds; s++) {
      ctx.suspend(s).then(() => { fill(s + 1.1); return ctx.resume(); });
    }
  } else fill(Infinity);
  return toWav(await ctx.startRendering());
}

function toWav(buf) {
  const [l, r] = [buf.getChannelData(0), buf.getChannelData(1)];
  const v = new DataView(new ArrayBuffer(44 + l.length * 4));
  const text = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); v.setUint32(4, 36 + l.length * 4, true); text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * 4, true);
  v.setUint16(32, 4, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, l.length * 4, true);
  const put = (at, x) => v.setInt16(at, Math.max(-1, Math.min(1, x)) * 32767, true);
  for (let i = 0; i < l.length; i++) { put(44 + i * 4, l[i]); put(46 + i * 4, r[i]); }
  return new Blob([v], { type: 'audio/wav' });
}
