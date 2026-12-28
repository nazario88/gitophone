// Extrait vidéo : on filme le carton pendant qu'il joue, sans quitter le navigateur.
import { drawScene } from './view.js';

const TYPES = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
export const videoType = () => (typeof MediaRecorder === 'undefined' ? null : TYPES.find((t) => MediaRecorder.isTypeSupported(t)) || null);

const drawFrame = (g, piece, pos, muted, text) => drawScene(g, piece, { w: 1280, h: 720, pos, live: true, muted, text });

export async function recordClip(player, start, seconds, text, { onProgress, signal }) {
  const { piece } = player;
  const canvas = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 });
  const g = canvas.getContext('2d', { alpha: false });
  drawFrame(g, piece, start, player.muted, text);
  player.setRate(1);
  await player.play(start);
  const sink = player.ctx.createMediaStreamDestination();
  player.master.connect(sink);
  const stream = canvas.captureStream(30);
  stream.addTrack(sink.stream.getAudioTracks()[0]);
  const type = videoType();
  const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5e6, audioBitsPerSecond: 192000 });
  const chunks = [];
  recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((ok, ko) => { recorder.onstop = ok; recorder.onerror = () => ko(new Error('recorder')); });
  recorder.start(1000);
  const t0 = player.ctx.currentTime;
  const loop = setInterval(() => {
    const t = player.ctx.currentTime - t0;
    drawFrame(g, piece, player.playing ? player.position : piece.length, player.muted, text);
    onProgress(Math.min(1, t / seconds));
    if (t > seconds - 0.8) player.master.gain.setTargetAtTime(0, player.ctx.currentTime, 0.25);
    if (t >= seconds || signal.aborted) { clearInterval(loop); recorder.stop(); }
  }, 1000 / 30);
  try { await done; } finally {
    clearInterval(loop);
    player.stop();
    player.master.disconnect(sink);
    stream.getTracks().forEach((t) => t.stop());
    setTimeout(() => player.master.gain.setValueAtTime(1, player.ctx.currentTime), 450);
    player.master.gain.cancelScheduledValues(player.ctx.currentTime);
  }
  if (signal.aborted) return null;
  return { blob: new Blob(chunks, { type: type.split(';')[0] }), ext: type.includes('mp4') ? 'mp4' : 'webm' };
}
