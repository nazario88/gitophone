import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { test } from 'node:test';
import { buildScore, encodeScore, decodeScore, parseLocal, slotOf, daysInYear } from '../js/score.js';
import { compose, bestWindow } from '../js/compose.js';
import { parseLog, decodeText, fromGitHub } from '../js/sources.js';

const today = new Date(2030, 0, 1);
const fake = (n, year = 2024, step = 7) => Array.from({ length: n }, (_, i) => {
  const d = new Date(Date.UTC(year, 0, 1 + ((i * step) % daysInYear(year)), (i * 5) % 24));
  return { repo: `r${i % 9}`, date: d.toISOString() };
});

test('heure locale conservée', () => {
  assert.deepEqual(parseLocal('2026-03-01T23:30:00+05:30'), { year: 2026, day: 59, hour: 23 });
  assert.equal(parseLocal('n/a'), null);
  assert.deepEqual([23, 5, 6, 12, 18, 21].map(slotOf), [0, 0, 1, 2, 3, 3]);
});
test('voix : 5 projets + les autres', () => {
  const s = buildScore(fake(200), { year: 2024, today });
  assert.equal(s.voices.length, 6);
  assert.equal(s.voices[5].others, 4);
  assert.equal(s.voices.reduce((a, v) => a + v.count, 0), 200);
});
for (const [label, commits, year] of [
  ['vide', [], 2025], ['un seul, 31 décembre bissextile', [{ repo: 'a', date: '2024-12-31T23:59:00Z' }], 2024],
  ['clairsemé', fake(12, 2025, 29), 2025], ['dense', fake(4000), 2024],
]) {
  test(`aller-retour du lien et composition : ${label}`, async () => {
    const s = buildScore(commits, { year, name: 'Zoé', today });
    const link = await encodeScore(s);
    const back = await decodeScore(link);
    assert.deepEqual(back.events, s.events);
    assert.deepEqual([back.name, back.total, back.lastDay], [s.name, s.total, s.lastDay]);
    const a = compose(s);
    assert.deepEqual(a.notes, compose(back).notes);
    for (const n of a.notes) {
      assert.ok(n.p >= 0 && n.p < a.length && n.d > 0 && n.v > 0 && n.v <= 1, JSON.stringify(n));
      assert.ok(n.m === 0 || (n.m >= 24 && n.m <= 112), `hauteur ${n.m}`);
    }
    assert.ok(a.seconds < 140);
    assert.ok(bestWindow(a, 30) >= 0);
  });
}
test('lien abîmé refusé', async () => {
  await assert.rejects(decodeScore('zzzz'));
  await assert.rejects(decodeScore('%%%'));
});
test('fichier : tabulations, doublons, UTF-16', () => {
  const t = 'a\tabc\t2026-01-02T10:00:00+01:00\r\nb\tabc\t2026-01-02T10:00:00+01:00\r\nbruit\r\n';
  assert.equal(parseLog(t).length, 1);
  assert.equal(parseLog('2026-01-02T10:00:00Z\n2026-01-02T10:00:00Z').length, 2);
  const u16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(t, 'utf16le')]);
  assert.equal(parseLog(decodeText(u16.buffer.slice(u16.byteOffset, u16.byteOffset + u16.length))).length, 1);
});
test('GitHub : pseudo inconnu, gros volume, limite', async () => {
  const real = globalThis.fetch;
  const item = (login, i) => ({ sha: `${login}${i}${Math.random()}`, author: { login }, repository: { name: 'r' }, commit: { author: { date: '2024-02-01T10:00:00Z' } } });
  const answer = (total, login) => { let calls = 0; globalThis.fetch = async () => { calls++; return new Response(JSON.stringify({ total_count: total, items: Array.from({ length: 100 }, (_, i) => item(login, i)) })); }; return () => calls; };
  try {
    answer(1383476973, 'quelqu-un');
    await assert.rejects(fromGitHub('zoe', 2024), { code: 'unknown-user' });
    const calls = answer(9000, 'Zoe');
    const r = await fromGitHub('zoe', 2024);
    assert.equal(calls(), 7);
    assert.equal(r.commits.length, 600);
    assert.equal(r.total, 54000);
    assert.equal(r.commits[0].weight, 90);
    globalThis.fetch = async () => new Response('{}', { status: 403, headers: { 'retry-after': '30' } });
    await assert.rejects(fromGitHub('zoe', 2024), { code: 'limit', seconds: 31 });
  } finally { globalThis.fetch = real; }
});
if (process.env.LOG && existsSync(process.env.LOG)) test('vrai fichier', async () => {
  const s = buildScore(parseLog(readFileSync(process.env.LOG, 'utf8')), { year: 2026, name: 'nazario88' });
  const p = compose(s);
  console.log({ total: s.total, events: s.events.length, bars: p.bars.length, sec: p.seconds, form: p.form, minor: p.minor,
    mois: p.months.map((m) => `${m.n}${m.minor ? 'm' : 'M'}`).join(' '), notes: p.notes.length, lien: (await encodeScore(s)).length });
});
