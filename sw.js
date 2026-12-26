/* Mida — fonctionne hors ligne.
   L'app est servie depuis un cache complet : tous ses fichiers viennent de la même version.
   Une nouvelle version est téléchargée à part, chaque fichier est vérifié, puis elle attend l'accord de l'utilisateur. */
// --- bloc écrit par « npm run release », ne pas modifier à la main ---
const VERSION = 'mida-1.8.0-55fbdc4e';
const FILES = {
  'index.html': 'b4d140d33c657b81',
  'app.css': 'd1ac94008f9e69e1',
  'app/actions.js': '0c20c5bc35e4cdeb',
  'app/activites.js': '6b53b992afe9c221',
  'app/aliments.js': '8dd37bdfc9c1c0bf',
  'app/base.js': 'a3bc541ef2df86dc',
  'app/ecran.js': 'c6ffd9187a1d1ff1',
  'app/feuilles.js': '00b969e3d675a36d',
  'app/journal.js': '62ad89a7ee99429d',
  'app/menus.js': '204c0d22b654e402',
  'app/profil.js': '2fceff7096b1c551',
  'app/ramadan.js': '4eb498d23ae9bb74',
  'app/recettes.js': 'c93606c1c3c7d07d',
  'app/regles.js': 'ed951a7df105bc02',
  'app/scan.js': 'ee06ce00e59838f1',
  'app/suivi.js': '24ee65cc5a7ef74b',
  'barcode.js': '3ea290ef836fd1ea',
  'calc.js': '4f878742744ed02d',
  'catalog.js': 'b88641db375a7c81',
  'diag.js': '79088121bfea55c9',
  'dishes.js': 'ffafb77dcdcff50a',
  'foods.js': '74e7f39abd28d92c',
  'fx.js': '0ddc6b7dac48bf2b',
  'icons/apple-touch-icon.png': '596696e562c92c1f',
  'icons/icon-192.png': 'd45b9119b3045bea',
  'manifest.webmanifest': 'bef48ee3c9572ef3',
  'planner.js': '943ce22d3c9d6a49',
  'ruler.js': '2f8451bfdc3d6892',
  'store.js': '3a1f5820f384bf7a',
  'track.js': 'a0a45c7d014bdb0d',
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
