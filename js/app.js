import { buildScore, encodeScore, decodeScore } from './score.js';
import { compose, bestWindow, rng } from './compose.js';
import { fromGitHub, parseLog, decodeText, SourceError } from './sources.js';
import { Player } from './player.js';
import { drawGrid, drawLanes, drawHead, drawScene, COLORS } from './view.js';
import { isReady, readPrivate } from './private.js';
import { renderWav } from './organ.js';
import { recordClip, videoType } from './video.js';
import { t, lang, setLang } from './i18n.js';

const $ = (id) => document.getElementById(id);
const player = new Player();
const SITE = location.origin + location.pathname.replace(/index\.html$/, '');
const thisYear = new Date().getFullYear();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
let piece;
let link = SITE;
let recording = null;
let busy = 0;
const BACKING = ['bass', 'chord', 'bell', 'kick', 'snare', 'hat'];

// ---- Le morceau courant ----

const count = (n) => n.toLocaleString(lang);
const titleOf = (p) => t.title(t.forms[p.form], t.tonics[p.tonic], p.minor);
const lineOf = (p) => (p.score.source === 'demo' ? t.demo : t.line(p.score.name, count(p.score.total), p.score.year));
const voiceName = (v, i) => (v.others ? t.others(v.others) : v.label && v.label !== '?' ? v.label : i === 5 ? t.others(0) : t.project(i + 1));
const texts = () => ({ title: titleOf(piece), line: lineOf(piece), months: t.months, url: SITE.replace(/^https?:\/\//, '').replace(/\/$/, '') });

async function show(score) {
  recording?.abort();
  player.muted.clear();
  piece = compose(score);
  await player.load(piece);
  link = score.source === 'demo' ? SITE
    : score.source === 'github' ? `${SITE}?u=${encodeURIComponent(score.name)}&y=${score.year}`
    : `${SITE}#${await encodeScore(score)}`;
  render();
}

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const make = (tag, props = {}, ...kids) => { const el = Object.assign(document.createElement(tag), props); el.append(...kids); return el; };

function track(color, name, sub, n, voices) {
  const box = make('input', { type: 'checkbox', checked: !voices.every((v) => player.muted.has(v)) });
  box.style.setProperty('--voice', color);
  box.addEventListener('change', () => voices.forEach((v) => player.mute(v, !box.checked)));
  const who = make('span', { className: 'who', title: name }, name, make('small', { textContent: sub }));
  return make('li', {}, make('label', {}, box, who, make('small', { className: 'n', textContent: n })));
}

function render() {
  const { score } = piece;
  const demo = score.source === 'demo';
  $('piece-title').textContent = titleOf(piece);
  $('piece-line').textContent = lineOf(piece);
  $('view').setAttribute('aria-label', t.view(titleOf(piece), lineOf(piece)));
  $('seek').max = piece.length;
  $('seek').setAttribute('aria-label', t.position);
  $('total').textContent = clock(piece.seconds);
  document.querySelectorAll('.days span').forEach((el, i) => { el.textContent = t.days[i]; });
  $('band').replaceChildren(
    ...score.voices.map((v, i) => track(COLORS.voices[i], voiceName(v, i), t.instruments[i], v.count ? count(v.count) : '', [i])),
    track(COLORS.rhythm, t.rhythm, t.rhythmSub, '', BACKING),
  );
  $('nudge').hidden = score.source !== 'github' || score.total >= 150;
  $('nudge-text').textContent = t.nudge(count(score.total));
  $('share-note').textContent = demo ? t.shareDemo : score.source === 'github' ? t.shareLink : t.shareFile;
  $('link').value = link;
  $('link').setAttribute('aria-label', t.linkLabel);
  const mine = score.source === 'file' || score.source === 'private' || !score.name;
  const post = demo ? 'Git de Barbarie' : mine ? t.post(titleOf(piece), score.year) : t.postOther(score.name, titleOf(piece), score.year);
  $('to-x').href = `https://x.com/intent/post?text=${encodeURIComponent(post)}&url=${encodeURIComponent(link)}`;
  $('to-bsky').href = `https://bsky.app/intent/compose?text=${encodeURIComponent(`${post} ${link}`)}`;
  $('to-in').href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(link)}`;
  $('native').hidden = !navigator.share;
  $('native').onclick = () => navigator.share({ title: 'Git de Barbarie', text: post, url: link }).catch(() => {});
  $('lang').textContent = t.other;
  playState();
  commands();
}

function commands() {
  const since = `${$('year').value}-01-01`;
  $('sh').textContent = `for d in */; do git -C "$d" log --all --no-merges --author="$(git -C "$d" config user.email)" --since=${since} --pretty="\${d%/}%x09%h%x09%aI" 2>/dev/null; done > commits.txt`;
  $('ps').textContent = `Get-ChildItem -Directory | ForEach-Object { $m = git -C $_.FullName config user.email; git -C $_.FullName log --all --no-merges "--author=$m" --since=${since} "--pretty=$($_.Name)%x09%h%x09%aI" 2>$null } > commits.txt`;
}

/** Un carton inventé, pour que l'orgue ne soit pas vide à l'arrivée. */
function demoScore() {
  const random = rng('fete foraine');
  const commits = [];
  for (let d = 0; d < 365; d++) {
    const month = d / 30.4;
    const pulse = 0.45 + 0.4 * Math.sin(month * 1.3) + (d % 7 > 4 ? -0.3 : 0);
    if (month > 7 && month < 7.9) continue;
    for (let k = 0; k < 5; k++) {
      if (random() > pulse * 0.6) continue;
      const night = month > 9 || (month > 2 && month < 4);
      const hour = random() < (night ? 0.4 : 0.04) ? 23 : 8 + Math.floor(random() * 13);
      commits.push({ repo: `p${Math.floor(random() ** 1.7 * 5)}`, date: new Date(Date.UTC(2025, 0, 1 + d, hour)).toISOString() });
    }
  }
  const s = buildScore(commits, { year: 2025, name: 'demo', source: 'demo' });
  s.voices.forEach((v) => { v.label = null; });
  return s;
}

async function fromUser(user, year, autoplay) {
  const job = ++busy;
  const button = $('form').querySelector('button');
  button.disabled = true;
  $('status').textContent = t.loading;
  try {
    const { commits, total, sampled } = await fromGitHub(user, year, (p) => {
      if (job === busy) $('status').textContent = `${t.loading} ${Math.round(p * 100)} %`;
    });
    if (job !== busy) return;
    await show(buildScore(commits, { year, name: user, source: 'github', total }));
    history.replaceState(null, '', link);
    $('status').textContent = `${t.ready(count(total))}${sampled ? ` ${t.sampled}` : ''}`;
    if (autoplay) { await player.play(0); $('play').focus({ preventScroll: true }); }
  } catch (e) {
    if (job !== busy) return;
    if (!(e instanceof SourceError)) console.error(e);
    $('status').textContent = (t.errors[e.code] || t.errors.network)(e);
  } finally { if (job === busy) button.disabled = false; }
}

// ---- Formulaire ----

for (let y = thisYear; y >= 2008; y--) $('year').append(new Option(y, y));
$('year').addEventListener('change', commands);

const user = $('user');
const syncError = (announce) => {
  const bad = user.matches(':user-invalid');
  user.setAttribute('aria-invalid', bad);
  if (bad) user.setAttribute('aria-describedby', 'user-error'); else user.removeAttribute('aria-describedby');
  $('announcer').textContent = '';
  if (bad && announce) setTimeout(() => { $('announcer').textContent = $('user-error').textContent; }, 500);
};
user.addEventListener('blur', () => syncError(true));
user.addEventListener('input', () => syncError(false));
user.addEventListener('invalid', () => syncError(false));

$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  user.value = user.value.trim().replace(/^@/, '');
  fromUser(user.value, Number($('year').value), true);
});

/** Morceau venu d'une source privée : on ferme la fenêtre et on joue. */
async function adopt(score) {
  busy++;
  $('form').querySelector('button').disabled = false;
  await show(score);
  $('status').textContent = t.ready(count(score.total));
  $('private').close();
  history.replaceState(null, '', SITE);
  await player.play(0);
}

// ---- Projets privés ----

let asking = null;
$('connect').addEventListener('click', async () => {
  const year = Number($('year').value);
  const say = (m) => { $('connect-status').textContent = m; };
  asking?.abort();
  const mine = new AbortController();
  asking = mine;
  say(t.waiting);
  try {
    const { login, commits, cut } = await readPrivate(year, { signal: mine.signal, onProgress: (p) => say(t.reading(Math.round(p * 100))) });
    const score = buildScore(commits, { year, name: login, source: 'private' });
    if (!score.events.length) throw new SourceError('empty');
    await adopt(score);
    say('');
    $('status').textContent += ` ${cut ? t.cut : t.notCut}`;
  } catch (e) {
    if (asking !== mine) return;
    if (!(e instanceof SourceError)) console.error(e);
    say(t[e.code] || (t.errors[e.code] || t.errors.network)(e));
  } finally { if (asking === mine) asking = null; }
});
$('private').addEventListener('close', () => { asking?.abort(); });

$('file').addEventListener('change', async (e) => {
  const files = [...e.target.files];
  e.target.value = '';
  if (!files.length) return;
  const year = Number($('year').value);
  const text = (await Promise.all(files.map(async (f) => decodeText(await f.arrayBuffer())))).join('\n');
  const score = buildScore(parseLog(text), { year, name: user.validity.valid ? user.value : '', source: 'file' });
  if (!score.events.length) { $('file-error').textContent = t.noFile(year); return; }
  $('file-error').textContent = t.ready(count(score.total));
  await adopt(score);
});

// ---- Lecture ----

function playState() {
  $('play').classList.toggle('on', player.playing);
  $('play').setAttribute('aria-label', player.playing ? t.pause : t.play);
}
player.onstate = playState;
function toggle() {
  if (recording) return recording.abort();
  return player.playing ? player.stop() : player.play();
}
$('play').addEventListener('click', toggle);
addEventListener('keydown', (e) => {
  if (e.key !== ' ' || e.target.closest('button, input, select, textarea, a, summary, pre, dialog')) return;
  e.preventDefault();
  toggle();
});
$('seek').addEventListener('input', (e) => { if (!recording) player.seek(Number(e.target.value)); });
$('speed').addEventListener('change', (e) => { if (!recording) player.setRate(Number(e.target.value)); });
$('volume').addEventListener('input', (e) => player.setVolume(Number(e.target.value)));

const canvas = $('view');
const g = canvas.getContext('2d');
let drag = null;
const at = (e) => { const r = canvas.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * piece.length; };
canvas.addEventListener('pointerdown', (e) => {
  if (recording) return;
  canvas.setPointerCapture(e.pointerId);
  drag = { was: player.playing };
  player.stop();
  player.seek(at(e));
});
canvas.addEventListener('pointermove', (e) => { if (drag) player.seek(at(e)); });
const drop = () => { if (drag) { const { was } = drag; drag = null; if (was) player.play(); } };
canvas.addEventListener('pointerup', drop);
canvas.addEventListener('pointercancel', drop);

let drawn = '';
function frame() {
  requestAnimationFrame(frame);
  if (!piece) return;
  const [w, h] = [canvas.clientWidth, canvas.clientHeight];
  const dpr = Math.min(2, devicePixelRatio || 1);
  const pos = player.position;
  const live = player.playing;
  const state = [w, h, dpr, pos, live, [...player.muted], lang, piece.score.name, piece.notes.length, document.fonts.status].join();
  if (state === drawn || !w) return;
  drawn = state;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const css = getComputedStyle(document.documentElement);
  const grid = parseFloat(css.getPropertyValue('--grid'));
  const lane = parseFloat(css.getPropertyValue('--lane'));
  const inner = { x: 0, w, pos, live, muted: player.muted };
  drawGrid(g, piece, { ...inner, y: 0, h: grid, months: t.months });
  drawLanes(g, piece, { ...inner, y: grid, lane });
  if (pos > 0 || live) drawHead(g, (pos / piece.length) * w, 24, h - 24);
  if (document.activeElement !== $('seek') || live) $('seek').value = pos;
  $('now').textContent = clock(pos * piece.eighth);
}
requestAnimationFrame(frame);

// ---- Fenêtres ----

for (const d of document.querySelectorAll('dialog')) {
  d.querySelector('[data-close]').addEventListener('click', () => d.close());
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    d.addEventListener('click', (e) => {
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
    });
  }
}
let ready = false;
const openPrivate = async () => {
  $('connect-status').textContent = '';
  ready ||= await isReady();
  $('authorize').hidden = !ready;
  $('by-file').open = !ready;
  if (!$('private').open) $('private').showModal();
};
$('open-private').addEventListener('click', openPrivate);
$('nudge-go').addEventListener('click', openPrivate);
function poster(c) {
  c.width = 1200; c.height = 675;
  drawScene(c.getContext('2d'), piece, { w: 1200, h: 675, text: texts(), muted: player.muted });
}
$('open-share').addEventListener('click', async () => {
  await document.fonts.ready;
  poster($('poster'));
  $('poster').setAttribute('aria-label', t.view(titleOf(piece), lineOf(piece)));
  $('file-status').textContent = '';
  $('share').showModal();
});
$('share').addEventListener('close', () => recording?.abort());

// ---- Copier, télécharger ----

const timers = new WeakMap();
function report(button, message) {
  const tip = button.nextElementSibling;
  clearTimeout(timers.get(button));
  tip.textContent = '';
  requestAnimationFrame(() => { tip.textContent = message; });
  timers.set(button, setTimeout(() => { tip.textContent = ''; }, 2000));
}
async function copy(button, target) {
  try {
    await navigator.clipboard.writeText(target.matches('input') ? target.value : target.innerText.trim());
    report(button, t.copied);
  } catch { report(button, t.copyFail); }
}
if ('CommandEvent' in window) {
  document.addEventListener('command', (e) => { if (e.command === '--copy') copy(e.source, e.target); }, true);
} else {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[command="--copy"]');
    if (b) copy(b, $(b.getAttribute('commandfor')));
  });
}

function save(blob, ext) {
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(blob),
    download: `git-de-barbarie-${[piece.score.name, piece.score.year].filter(Boolean).join('-')}.${ext}`,
  });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function making(button, work) {
  const all = ['get-video', 'get-image', 'get-wav'].map($);
  all.forEach((b) => { b.disabled = true; });
  try { $('file-status').textContent = await work(); } catch (e) {
    console.error(e);
    $('file-status').textContent = t.failed;
  } finally { all.forEach((b) => { b.disabled = false; }); }
}
$('get-image').addEventListener('click', (e) => making(e.currentTarget, async () => {
  await document.fonts.ready;
  const c = document.createElement('canvas');
  poster(c);
  save(await new Promise((ok, ko) => { c.toBlob((b) => (b ? ok(b) : ko(new Error('blob'))), 'image/png'); }), 'png');
  return t.saved;
}));
$('get-wav').addEventListener('click', (e) => making(e.currentTarget, async () => {
  $('file-status').textContent = t.rendering;
  save(await renderWav(piece, player.muted), 'wav');
  return t.saved;
}));
$('get-video').addEventListener('click', (e) => making(e.currentTarget, async () => {
  if (!videoType()) return t.failed;
  recording = new AbortController();
  const seconds = Math.min(30, piece.seconds + 1);
  let shown = -1;
  try {
    const clip = await recordClip(player, bestWindow(piece, seconds), seconds, texts(), {
      signal: recording.signal,
      onProgress: (p) => {
        const step = Math.floor(p * 10) * 10;
        if (step !== shown) { shown = step; $('file-status').textContent = t.filming(step); }
      },
    });
    if (!clip) return t.stopped;
    save(clip.blob, clip.ext);
    return clip.ext === 'mp4' ? t.saved : t.savedWebm;
  } finally { recording = null; player.setRate(Number($('speed').value)); }
}));

$('lang').addEventListener('click', () => { setLang(lang === 'fr' ? 'en' : 'fr'); render(); });

// ---- Arrivée ----

async function start() {
  setLang((navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en');
  const query = new URLSearchParams(location.search);
  const who = (query.get('u') || '').replace(/^@/, '');
  const year = clamp(Number(query.get('y')) || thisYear, 2008, thisYear);
  const packed = location.hash.slice(1);
  $('year').value = year;
  if (packed) {
    try { await show(await decodeScore(packed)); return; } catch { $('status').textContent = t.badLink; }
  }
  await show(demoScore());
  if (/^[a-z\d][a-z\d-]{0,38}$/i.test(who)) {
    user.value = who;
    fromUser(who, year, false);
  }
}
addEventListener('hashchange', () => location.reload());
start();
