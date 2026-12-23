/* Mida — fonctionne hors ligne.
   L'app est servie depuis un cache complet : tous ses fichiers viennent de la même version.
   Une nouvelle version est téléchargée à part, chaque fichier est vérifié, puis elle attend l'accord de l'utilisateur. */
// --- bloc écrit par « npm run release », ne pas modifier à la main ---
const VERSION = 'mida-1.4.1-05ce2792';
const FILES = {
  'index.html': '0a0e94ec077cc7e0',
  'app.css': 'a8d2f79330f807dd',
  'app/actions.js': 'dfb6a4aa781b9085',
  'app/aliments.js': '5b511a12d9e4145a',
  'app/base.js': 'a49378763277ea9f',
  'app/feuilles.js': 'c001a2e4ddede554',
  'app/journal.js': '7544942810f0aba9',
  'app/menus.js': 'd230f52abfd73de2',
  'app/profil.js': '345d7148163cfb18',
  'app/ramadan.js': '4eb498d23ae9bb74',
  'app/recettes.js': '36405ef17b715458',
  'app/scan.js': 'ede8e0c5517031c0',
  'app/suivi.js': '93985a05be68f000',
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
  'planner.js': '36df8db0ac944a0e',
  'store.js': '0fdf6344dd7f0d11',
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
