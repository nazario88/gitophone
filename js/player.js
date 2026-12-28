// Lecture : la position avance au rythme choisi, le son est programmé un peu en avance.
import { createOrgan } from './organ.js';

export class Player {
  constructor() {
    this.muted = new Set();
    this.piece = null;
    this.playing = false;
    this.rate = 1;
    this.volume = 0.9;
    this.pos = 0;
    this.onstate = () => {};
  }

  async load(piece) { this.stop(); this.piece = piece; this.pos = 0; }

  get position() {
    if (!this.playing) return this.pos;
    const since = Math.max(0, this.ctx.currentTime - this.anchor);
    return Math.min(this.piece.length, this.pos + (since * this.rate) / this.piece.eighth);
  }

  /** Branche un orgue neuf : c'est ce qui coupe net les notes déjà programmées. */
  #plug() {
    this.organ?.dispose();
    this.organ = createOrgan(this.ctx, this.master);
    this.muted.forEach((v) => this.organ.mute(v, true));
  }

  async play(from = this.pos >= this.piece.length ? 0 : this.pos) {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      // Le volume agit après la prise vidéo : l'enregistrement garde son niveau
      this.speaker = this.ctx.createGain();
      this.speaker.gain.value = this.volume;
      this.master.connect(this.speaker).connect(this.ctx.destination);
    }
    await this.ctx.resume();
    clearInterval(this.timer);
    this.#plug();
    this.pos = from;
    this.anchor = this.ctx.currentTime + 0.08;
    this.next = this.piece.notes.findIndex((n) => n.p >= from - 1e-6);
    if (this.next < 0) this.next = this.piece.notes.length;
    this.playing = true;
    this.timer = setInterval(() => this.#schedule(), 25);
    this.#schedule();
    this.onstate();
  }

  #schedule() {
    const ahead = document.hidden ? 1.6 : 0.14; // les onglets en arrière-plan sont ralentis
    const { notes, eighth, length } = this.piece;
    if (this.rate > 0.02) {
      const limit = this.ctx.currentTime + ahead;
      for (; this.next < notes.length; this.next++) {
        const n = notes[this.next];
        const at = this.anchor + ((n.p - this.pos) * eighth) / this.rate;
        if (at > limit) break;
        this.organ.note(n, at, eighth / Math.max(0.5, this.rate));
      }
    }
    if (this.position >= length) { this.stop(); this.pos = 0; this.onstate(); }
  }

  setRate(rate) {
    if (this.playing) {
      const p = this.position;
      this.anchor = Math.max(this.anchor, this.ctx.currentTime);
      this.pos = p;
    }
    this.rate = rate;
  }

  stop() {
    if (!this.playing) return;
    this.pos = this.position;
    this.playing = false;
    clearInterval(this.timer);
    const organ = this.organ;
    this.organ = null;
    organ.fade(this.ctx.currentTime);
    setTimeout(() => organ.dispose(), 400);
    this.onstate();
  }

  seek(p) {
    const at = Math.max(0, Math.min(this.piece.length - 0.01, p));
    if (this.playing) this.play(at); else this.pos = at;
  }

  setVolume(v) {
    this.volume = v;
    this.speaker?.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
  }

  mute(voice, on) {
    if (on) this.muted.add(voice); else this.muted.delete(voice);
    this.organ?.mute(voice, on);
  }
}
