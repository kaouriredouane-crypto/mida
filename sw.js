/* Mida — fonctionne hors ligne.
   L'app est servie depuis un cache complet : tous ses fichiers viennent de la même version.
   Une nouvelle version est téléchargée à part, chaque fichier est vérifié, puis elle attend l'accord de l'utilisateur. */
// --- bloc écrit par « npm run release », ne pas modifier à la main ---
const VERSION = 'mida-1.3.0-cb2dd819';
const FILES = {
  'index.html': '4d697854b184d8fd',
  'app.css': 'e34ef0301a38e4a7',
  'app/actions.js': '5beeab880809d662',
  'app/aliments.js': '22463d1045129d0a',
  'app/base.js': '23fbec8b61f35fff',
  'app/feuilles.js': 'c001a2e4ddede554',
  'app/journal.js': '94f3c0456bb7f787',
  'app/menus.js': '7e0bc3b5418d4d33',
  'app/profil.js': 'f436c0b1fb33e9c1',
  'app/recettes.js': '36405ef17b715458',
  'app/suivi.js': '93985a05be68f000',
  'calc.js': 'a0f7b09c181817ab',
  'catalog.js': '2c402e79d005e71d',
  'diag.js': '79088121bfea55c9',
  'dishes.js': '6b39782d428be392',
  'foods.js': '74e7f39abd28d92c',
  'fx.js': '298393db2ce36dfe',
  'icons/apple-touch-icon.png': '596696e562c92c1f',
  'icons/icon-192.png': 'd45b9119b3045bea',
  'manifest.webmanifest': 'bef48ee3c9572ef3',
  'planner.js': '7a9987ba581e7718',
  'store.js': '515990ea5091a839',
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
