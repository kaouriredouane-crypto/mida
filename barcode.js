/* Mida — lecture des codes-barres EAN-13, UPC-A et EAN-8 dans une image en niveaux de gris.
   Safari n'offre pas de lecteur : celui-ci lit plusieurs lignes et ne garde qu'un code dont la clé est juste. */
window.MidaBarcode = (function () {
  'use strict';
  const L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map(s => [...s].map(Number)), G = L.map(p => [...p].reverse());
  const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
  const valid = c => /^(\d{8}|\d{12,14})$/.test(c) && [...c].reverse().reduce((a, d, i) => a + d * (i % 2 ? 3 : 1), 0) % 10 === 0;
  /** Code tapé ou lu, ramené à sa forme usuelle ; null s'il est faux. */
  function clean(s) { const c = String(s).replace(/\D/g, ''); return !valid(c) ? null : c.length === 12 ? '0' + c : c; }

  /** Position des bords d'une ligne, au sous-pixel. Le seuil suit l'éclairage local. */
  function edges(row) {
    const n = row.length, half = Math.max(12, Math.round(n / 14)), sum = new Float64Array(n + 1), out = [];
    for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + row[i];
    const lo = new Float32Array(n), hi = new Float32Array(n), B = Math.max(6, half >> 1), mn = [], mx = [];
    for (let i = 0; i < n; i += B) { let a = 255, b = 0; for (let j = i; j < Math.min(n, i + B); j++) { a = Math.min(a, row[j]); b = Math.max(b, row[j]); } mn.push(a); mx.push(b); }
    for (let i = 0; i < n; i++) { const k = Math.floor(i / B); lo[i] = Math.min(mn[k], mn[k - 1] ?? 255, mn[k + 1] ?? 255); hi[i] = Math.max(mx[k], mx[k - 1] ?? 0, mx[k + 1] ?? 0); }
    const th = i => { const a = Math.max(0, i - half), b = Math.min(n, i + half + 1), mean = (sum[b] - sum[a]) / (b - a); return hi[i] - lo[i] < 24 ? lo[i] - 1 : (mean + (hi[i] + lo[i]) / 2) / 2; };
    let dark = row[0] < th(0);
    for (let i = 1; i < n; i++) { const t = th(i), d = row[i] < t; if (d === dark) continue; const a = row[i - 1] - t, b = row[i] - t; out.push([i - 1 + (a === b ? .5 : Math.min(1, Math.max(0, a / (a - b)))), d]); dark = d; }
    return out;
  }
  /** Écart entre quatre barres mesurées et un chiffre, en modules. Compare aussi les bords de même sens, moins sensibles au flou. */
  function digit(w, sets) {
    const tot = w[0] + w[1] + w[2] + w[3]; let best = null, second = 9;
    sets.forEach(([name, P]) => P.forEach((p, d) => {
      let e = 0; for (let j = 0; j < 4; j++) e += Math.abs(w[j] / tot * 7 - p[j]) * .5;
      for (let j = 0; j < 3; j++) e += Math.abs((w[j] + w[j + 1]) / tot * 7 - p[j] - p[j + 1]);
      if (!best || e < best.e) { if (best) second = best.e; best = { e, d, name }; } else if (e < second) second = e;
    }));
    return best.e < 1.9 && second - best.e > .18 ? best : null;
  }
  const same = (w, m) => w.every(x => x > m * .35 && x < m * 1.9);
  function read(w) {
    // w : largeurs alternées, w[0] est un espace
    for (const [n, len] of [[6, 59], [4, 43]]) for (let s = 1; s + len <= w.length; s += 2) {
      const total = n === 6 ? 95 : 67; let sum = 0; for (let i = s; i < s + len; i++) sum += w[i];
      const m = sum / total; if (w[s - 1] < m * 4.5 || !(w[s + len] === undefined || w[s + len] > m * 3.5)) continue;
      if (!same([w[s], w[s + 1], w[s + 2]], m) || !same([w[s + len - 3], w[s + len - 2], w[s + len - 1]], m) || !same(w.slice(s + 3 + n * 4, s + 8 + n * 4), m)) continue;
      let left = '', par = '', right = '', ok = true;
      for (let k = 0; ok && k < n; k++) { const x = digit(w.slice(s + 3 + k * 4, s + 7 + k * 4), n === 6 ? [['L', L], ['G', G]] : [['L', L]]); if (x) { left += x.d; par += x.name; } else ok = false; }
      for (let k = 0; ok && k < n; k++) { const a = s + 8 + n * 4 + k * 4, x = digit(w.slice(a, a + 4), [['L', L]]); if (x) right += x.d; else ok = false; }
      if (!ok) continue;
      const first = n === 6 ? PARITY.indexOf(par) : 0; if (first < 0) continue;
      const code = (n === 6 ? first : '') + left + right; if (valid(code)) return code;
    }
    return null;
  }
  function line(row) {
    const e = edges(row), run = l => { let i = 0; while (i < l.length && !l[i][1]) i++; if (l.length - i < 44) return null; const p = l.slice(i).map(x => x[0]), w = [i ? p[0] - l[i - 1][0] : p[0]]; for (let j = 1; j < p.length; j++) w.push(p[j] - p[j - 1]); w.push(row.length - p[p.length - 1]); return read(w); };
    return run(e) || run(e.map(([x, d]) => [row.length - x, !d]).reverse());
  }
  /** Cherche un code : `gray` contient w × h points. Il faut deux lignes d'accord. */
  function decode(gray, w, h, turn = true) {
    const votes = {}, N = 24, row = new Float32Array(w);
    for (let k = 0; k < N; k++) {
      const y = Math.round(h * (.5 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) / N * .92)), a = Math.max(0, y - 1), b = Math.min(h - 1, y + 1);
      for (let x = 0; x < w; x++) { let s = 0; for (let j = a; j <= b; j++) s += gray[j * w + x]; row[x] = s / (b - a + 1); }
      const c = line(row); if (c && (votes[c] = (votes[c] || 0) + 1) >= 2) return clean(c);
    }
    if (!turn) return null;
    const t = new Uint8ClampedArray(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) t[x * h + y] = gray[y * w + x];
    return decode(t, h, w, false);
  }
  function gray(rgba) { const o = new Uint8ClampedArray(rgba.length / 4); for (let i = 0, j = 0; j < o.length; i += 4, j++) o[j] = (rgba[i] * 77 + rgba[i + 1] * 151 + rgba[i + 2] * 28) >> 8; return o; }
  /** Motif noir et blanc d'un EAN-13 : sert aux tests. */
  function modules(c) { const f = (p, k) => p.map((n, i) => String((i + k) % 2).repeat(n)).join(''), P = PARITY[c[0]]; return '101' + [...c.slice(1, 7)].map((d, i) => f((P[i] === 'L' ? L : G)[d], 0)).join('') + '01010' + [...c.slice(7)].map(d => f(L[d], 1)).join('') + '101'; }
  return { decode, clean, gray, modules };
})();
