/* Mida — fonctionne hors ligne.
   L'app est servie depuis un cache complet : tous ses fichiers viennent de la même version.
   Une nouvelle version est téléchargée à part, chaque fichier est vérifié, puis elle attend l'accord de l'utilisateur. */
// --- bloc écrit par « npm run release », ne pas modifier à la main ---
const VERSION = 'mida-1.6.0-3e2cfa64';
const FILES = {
  'index.html': '9f47ef9301091ed9',
  'app.css': 'd11240d9031721b4',
  'app/actions.js': 'dfb6a4aa781b9085',
  'app/aliments.js': '8dd37bdfc9c1c0bf',
  'app/base.js': 'c8c9ddb3961f3e7e',
  'app/feuilles.js': '623991e893053ce3',
  'app/journal.js': '7544942810f0aba9',
  'app/menus.js': '204c0d22b654e402',
  'app/profil.js': '2fceff7096b1c551',
  'app/ramadan.js': '4eb498d23ae9bb74',
  'app/recettes.js': 'c93606c1c3c7d07d',
  'app/regles.js': '52bdb2045810605c',
  'app/scan.js': 'ee06ce00e59838f1',
  'app/suivi.js': 'd880bd88abbaaf15',
  'barcode.js': '3ea290ef836fd1ea',
  'calc.js': 'a0f7b09c181817ab',
  'catalog.js': 'b85a91bf074c563f',
  'diag.js': '79088121bfea55c9',
  'dishes.js': '6b39782d428be392',
  'foods.js': '74e7f39abd28d92c',
  'fx.js': '298393db2ce36dfe',
  'icons/apple-touch-icon.png': '596696e562c92c1f',
  'icons/icon-192.png': 'd45b9119b3045bea',
  'manifest.webmanifest': 'bef48ee3c9572ef3',
  'planner.js': '1157d5a8dfba357d',
  'ruler.js': '2f8451bfdc3d6892',
  'store.js': '362a52c0e52ddc0d',
  'track.js': '18d42415b92cf6cd',
};
// --- fin du bloc ---

async function sha(buf) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  return Array.from(h, b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    // tout est vérifié avant d'écrire : un fichier absent ou d'une autre version annule l'installation
    const got = await Promise.all(Object.entries(FILES).map(async ([path, hash]) => {
      const res = await fetch(`${path}?v=${hash}`, { cache: 'reload' });
      if (!res.ok) throw new Error(`${path} : ${res.status}`);
      if (await sha(await res.clone().arrayBuffer()) !== hash) throw new Error(`${path} : autre version`);
      return [path, res];
    }));
    const cache = await caches.open(VERSION);
    await Promise.all(got.map(([path, res]) => cache.put(path, res)));
  })());
});
self.addEventListener('message', e => { if (e.data === 'activer') self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    // l'adresse est partagée avec d'autres apps (Fonte) : on ne touche qu'aux caches de Mida
    await Promise.all(keys.filter(k => k !== VERSION && k.startsWith('mida-')).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const isHome = req.mode === 'navigate' && new URL(req.url).pathname === new URL('./', location.href).pathname;
    return (await cache.match(isHome ? 'index.html' : req, { ignoreSearch: true })) || fetch(req);
  })());
});
