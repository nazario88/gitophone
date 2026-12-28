// Autorisation GitHub dans une popup. Le jeton vit dans une variable, le temps de la lecture.
import { fromToken, SourceError } from './sources.js';

/** Adresse du relais (voir relay/index.php). Vide : seule la méthode par fichier est proposée. */
export const RELAY = 'https://www.innospira.fr/toolbox/git-de-barbarie/';
const ORIGIN = RELAY && new URL(RELAY).origin;

/** Le relais n'est contacté qu'à l'ouverture de la fenêtre, jamais au chargement de la page. */
export const isReady = () => (RELAY
  ? fetch(`${RELAY}?a=ready`, { credentials: 'omit', signal: AbortSignal.timeout(6000) }).then((r) => r.json()).then((r) => r.ready === true).catch(() => false)
  : Promise.resolve(false));

function askToken(signal) {
  const [w, h] = [Math.min(1000, screen.availWidth), Math.min(760, screen.availHeight)];
  const popup = window.open(`${RELAY}?a=login`, 'git-de-barbarie', `popup,width=${w},height=${h},left=${(screen.availWidth - w) / 2},top=${(screen.availHeight - h) / 2}`);
  if (!popup) return Promise.reject(new SourceError('blocked'));
  return new Promise((ok, ko) => {
    const end = () => { clearInterval(watch); removeEventListener('message', hear); };
    const hear = (e) => {
      if (e.origin !== ORIGIN || e.source !== popup || e.data?.source !== 'git-de-barbarie') return;
      end();
      popup.close();
      if (typeof e.data.token === 'string') ok(e.data.token); else ko(new SourceError(e.data.error === 'denied' ? 'denied' : 'expired'));
    };
    const watch = setInterval(() => {
      if (!popup.closed) return;
      clearInterval(watch);
      setTimeout(() => { end(); ko(new SourceError('closed')); }, 300); // le message peut suivre la fermeture
    }, 400);
    addEventListener('message', hear);
    signal?.addEventListener('abort', () => { end(); popup.close(); ko(new SourceError('closed')); });
  });
}

export async function readPrivate(year, { onProgress, signal }) {
  const token = await askToken(signal);
  let result;
  try { result = await fromToken(token, year, onProgress); } finally {
    const cut = await fetch(`${RELAY}?a=revoke`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }), credentials: 'omit',
    }).then((r) => r.ok, () => false);
    if (result) result.cut = cut;
  }
  return result;
}
