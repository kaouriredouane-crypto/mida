import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { serve, launch, open, BROWSER } from './helpers.mjs';

// Le contexte WebKit de Playwright ne permet pas de piloter les service workers de façon fiable.
const only = { skip: BROWSER !== 'chromium' };
const sha = b => createHash('sha256').update(b).digest('hex').slice(0, 16);
const STATE = { days: { '2026-01-05': { train: true, items: [] } } };
const MARK = Buffer.from('\nwindow.__v2 = true;');

test('mise à jour en bloc : incomplète elle est refusée, complète elle attend l\'accord', only, async () => {
  let mode = 1; // 1 : version actuelle, 2 : nouvelle version dont un fichier est encore ancien, 3 : nouvelle version complète
  const srv = await serve((p, b) => {
    if (mode === 1) return b;
    if (p === 'sw.js') return b.toString().replace(/'calc\.js': '([^']+)'/, (_, h) => { sw.old = h; return `'calc.js': '${sw.next}'`; }).replace(/const VERSION = '([^']+)'/, `const VERSION = '$1-${mode}'`);
    if (p === 'calc.js' && mode === 3) return Buffer.concat([b, MARK]);
    return b;
  });
  const { readFileSync } = await import('node:fs');
  const sw = { next: sha(Buffer.concat([readFileSync(new URL('../calc.js', import.meta.url)), MARK])) };
  const browser = await launch();
  const { page, ctx } = await open(browser, srv.url, { state: STATE, sw: 'allow', path: '?sw=1' });
  await page.waitForFunction(() => navigator.serviceWorker.controller);

  await page.evaluate(() => caches.open('fonte-1.0.0-test')); // l'autre app de la même adresse

  mode = 2;
  await page.evaluate(() => MidaDiag.check()); await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => MidaDiag.updateReady()), false, 'un mélange de versions doit être refusé');
  await page.reload(); await page.waitForSelector('body.ready');
  assert.equal(await page.evaluate(() => window.__v2), undefined);

  mode = 3;
  await page.evaluate(() => MidaDiag.check());
  await page.waitForSelector('[data-a="apply-update"]');
  assert.equal(await page.evaluate(() => window.__v2), undefined, 'rien ne change avant l\'accord');
  await Promise.all([page.waitForEvent('load'), page.click('[data-a="apply-update"]')]);
  await page.waitForSelector('body.ready');
  assert.equal(await page.evaluate(() => window.__v2), true);
  assert.equal(await page.evaluate(() => Object.keys(S.days).length), 1);
  assert.equal(await page.evaluate(async () => (await caches.keys()).filter(k => k.startsWith('mida-')).length), 1, 'l\'ancien cache est supprimé');
  assert.ok(await page.evaluate(() => caches.has('fonte-1.0.0-test')), 'le cache de Fonte est intact');

  srv.close(); // plus de serveur : l'app doit s'ouvrir quand même
  await page.reload(); await page.waitForSelector('body.ready');
  assert.equal(await page.evaluate(() => Object.keys(S.days).length), 1);
  await browser.close();
});
