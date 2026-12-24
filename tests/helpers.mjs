import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname } from 'node:path';
import * as playwright from 'playwright';

export const BROWSER = process.env.BROWSER || 'chromium';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };

/** Sert le dépôt. `tweak(chemin, contenu)` peut modifier un fichier, ou renvoyer null pour le faire échouer. */
export async function serve(tweak = (p, b) => b) {
  const srv = http.createServer(async (q, r) => {
    const path = decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html').slice(1);
    const url = new URL('../' + path, import.meta.url);
    const body = existsSync(url) && !path.includes('..') ? await tweak(path, readFileSync(url)) : null;
    if (body == null) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  });
  await new Promise(ok => srv.listen(0, ok));
  return { url: `http://localhost:${srv.address().port}/`, close: () => { srv.closeAllConnections(); srv.close(); } };
}

export const launch = () => playwright[BROWSER].launch();

/** Ouvre l'app dans un iPhone 13 simulé. `state` : données de départ. */
export async function open(browser, url, { state, init, sw = 'block', path = '', motion = 'reduce', scheme = 'light' } = {}) {
  const ctx = await browser.newContext({ ...playwright.devices['iPhone 13'], defaultBrowserType: undefined, deviceScaleFactor: 1, serviceWorkers: sw, reducedMotion: motion, colorScheme: scheme });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  if (init) await page.addInitScript(init);
  if (state) await page.addInitScript(s => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem('mida.v1', JSON.stringify(s)); } }, state);
  await page.goto(url + path);
  await page.waitForSelector('body.ready');
  return { page, ctx, errors };
}

const TOP = '.sheet >> nth=-1 >> ';
/** Règle un champ : l'ouvre, tape la valeur sur la règle et valide ; une valeur vide choisit « Laisser vide ». */
export async function rule(page, field, v) {
  const n = await page.locator('.sheet').count(); await page.click(field); await page.waitForSelector(TOP + '[data-a="n-ok"]');
  if (v === '') await page.click(TOP + '[data-a="n-none"]'); else { await page.fill(TOP + '.rg-in', v); await page.click(TOP + '[data-a="n-ok"]'); }
  await page.waitForFunction(k => document.querySelectorAll('.sheet').length <= k, n);
}
