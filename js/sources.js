// D'où viennent les commits : l'API publique de GitHub, ou un fichier lu sur place.

export class SourceError extends Error {
  constructor(code, data = {}) { super(code); this.code = code; Object.assign(this, data); }
}

const API = 'https://api.github.com/search/commits';
const pad = (n) => String(n).padStart(2, '0');

async function search(user, from, to, page, sort) {
  const q = `author:${user}+author-date:${from}..${to}`;
  const order = sort ? '&sort=author-date&order=asc' : '';
  let res;
  try {
    res = await fetch(`${API}?q=${q}${order}&per_page=100&page=${page}`, {
      headers: { Accept: 'application/vnd.github+json' }, credentials: 'omit', referrerPolicy: 'no-referrer',
    });
  } catch { throw new SourceError('network'); }
  if (res.status === 403 || res.status === 429) {
    const after = Number(res.headers.get('retry-after'));
    const reset = Number(res.headers.get('x-ratelimit-reset')) - Date.now() / 1000;
    throw new SourceError('limit', { seconds: Math.ceil(after || (reset > 0 ? reset : 60)) + 1 });
  }
  if (res.status === 422) throw new SourceError('unknown-user');
  if (!res.ok) throw new SourceError('github', { status: res.status });
  const json = await res.json();
  // Pseudo inconnu : GitHub ignore le filtre et renvoie les commits de tout le monde.
  const own = json.items.filter((x) => x.author?.login?.toLowerCase() === user.toLowerCase());
  if (json.items.length && !own.length) throw new SourceError('unknown-user');
  // On ne garde que le nom du dépôt et la date.
  return { total: json.total_count, seen: json.items.length, items: own.map((x) => ({ sha: x.sha, repo: x.repository.name, date: x.commit.author.date })) };
}

/** Dix requêtes par minute sans compte : on en utilise sept au maximum. */
export async function fromGitHub(user, year, onProgress = () => {}) {
  const seen = new Map();
  const first = await search(user, `${year}-01-01`, `${year}-12-31`, 1, true);
  const { total } = first;
  if (!total) throw new SourceError('empty');
  if (total <= 500) {
    const pages = Math.ceil(total / 100);
    first.items.forEach((c) => seen.set(c.sha, c));
    for (let p = 2; p <= pages; p++) {
      onProgress(p / pages);
      (await search(user, `${year}-01-01`, `${year}-12-31`, p, true)).items.forEach((c) => seen.set(c.sha, c));
    }
  } else {
    // Gros volumes : un échantillon de 100 commits tous les deux mois, pondéré par le vrai total
    for (let m = 1; m <= 11; m += 2) {
      onProgress(m / 12);
      const end = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
      const part = await search(user, `${year}-${pad(m)}-01`, `${year}-${pad(m + 1)}-${pad(end)}`, 1, false);
      const weight = part.seen ? part.total / part.seen : 1;
      part.items.forEach((c) => seen.set(c.sha, { ...c, weight }));
    }
  }
  // Quelques résultats viennent d'autres auteurs : on compte ce qui reste, pas ce que GitHub annonce.
  const commits = [...seen.values()];
  return { commits, total: Math.round(commits.reduce((s, c) => s + (c.weight || 1), 0)), sampled: total > 500 };
}

/**
 * Avec une autorisation : les dépôts choisis par la personne, publics et privés, puis ses autres commits publics.
 * Le jeton ne quitte pas cette fonction.
 */
export async function fromToken(token, year, onProgress = () => {}) {
  const get = async (path) => {
    let res;
    try {
      res = await fetch(`https://api.github.com${path}`, {
        headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` }, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
      });
    } catch { throw new SourceError('network'); }
    if (res.status === 409 || res.status === 404) return []; // dépôt vide ou retiré entre-temps
    if (res.status === 403 || res.status === 429) throw new SourceError('limit', { seconds: Number(res.headers.get('retry-after')) || 60 });
    if (!res.ok) throw new SourceError('github', { status: res.status });
    return res.json();
  };
  const all = async (path, pick, max = 10) => {
    const out = [];
    for (let page = 1; page <= max; page++) {
      const part = pick(await get(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`)) || [];
      out.push(...part);
      if (part.length < 100) break;
    }
    return out;
  };
  const { login } = await get('/user');
  const installs = await all('/user/installations', (r) => r.installations);
  const repos = new Map();
  for (const i of installs) {
    for (const r of await all(`/user/installations/${i.id}/repositories`, (x) => x.repositories)) {
      if (r.pushed_at && Number(r.pushed_at.slice(0, 4)) >= year) repos.set(r.id, r);
    }
  }
  const seen = new Map();
  const queue = [...repos.values()];
  let done = 0;
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let r = queue.shift(); r; r = queue.shift()) {
      const list = await all(`/repos/${r.full_name}/commits?author=${encodeURIComponent(login)}&since=${year - 1}-12-31T00:00:00Z&until=${year + 1}-01-02T00:00:00Z`, (x) => x, 20);
      for (const c of list) seen.set(c.sha, { repo: r.name, date: c.commit.author.date });
      onProgress(++done / repos.size);
    }
  }));
  try {
    const open = await fromGitHub(login, year);
    if (!open.sampled) for (const c of open.commits) if (!seen.has(c.sha)) seen.set(c.sha, c);
  } catch { /* la recherche publique n'est qu'un complément */ }
  const commits = [...seen.values()];
  if (!commits.length) throw new SourceError('empty');
  return { login, commits };
}

/** PowerShell 5 écrit en UTF-16 : on regarde la marque d'ordre des octets. */
export function decodeText(buffer) {
  const b = new Uint8Array(buffer);
  const kind = b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : 'utf-8';
  return new TextDecoder(kind).decode(buffer);
}

/** Lignes « projet ⇥ empreinte ⇥ date », ou simple liste de dates ISO. */
export function parseLog(text) {
  const seen = new Map();
  let i = 0;
  for (const line of text.split(/\r?\n/)) {
    const date = /\d{4}-\d\d-\d\d[T ]\d\d:\d\d\S*/.exec(line);
    if (!date) continue;
    const cols = line.split('\t');
    const full = cols.length >= 3;
    const key = full ? cols[1] : `l${i++}`;
    if (!seen.has(key)) seen.set(key, { repo: full ? cols[0].trim() : '?', date: date[0] });
  }
  return [...seen.values()];
}
