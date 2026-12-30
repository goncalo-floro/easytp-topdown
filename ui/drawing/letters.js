"use strict";
// Lê um texto escrito à mão ou em letra de imprensa. É uma rede pequena, treinada com tipos de letra manuscritos livres (ver making/letters/).
// Os números que aprendeu estão em weights.js. Devolve tudo em minúsculas: o que se lê serve de nome.
globalThis.Letters = (() => {
  const CHARS = " abcdefghijklmnopqrstuvwxyz0123456789-.,:!?'/+=%()#&áàâãäåçéèêëíìîïñóòôõöúùûüœß", COUNT = CHARS.length + 1;
  // altura e largura do filtro, canais que entram e que saem, o que encolhe a seguir, e a distância entre os pontos que olha
  const LAYERS = [[3, 3, 1, 20, 2, 2], [3, 3, 20, 40, 2, 2], [3, 3, 40, 64, 2, 1], [3, 3, 64, 64], [4, 1, 64, 88], [1, 5, 88, 88, 1, 1, 1], [1, 5, 88, 88, 1, 1, 2], [1, 5, 88, 88, 1, 1, 3]];
  let net = null;
  function load() {
    const text = globalThis.LETTER_WEIGHTS, bytes = typeof Buffer === "function" ? new Uint8Array(Buffer.from(text.data, "base64")) : Uint8Array.from(atob(text.data), c => c.charCodeAt(0)), small = new Int8Array(bytes.buffer, bytes.byteOffset, bytes.length); let at = 0;
    const take = (n, scales, group) => { const out = new Float32Array(n); for (let i = 0; i < n; i++) out[i] = small[at++] * scales[i % group]; return out; };
    net = LAYERS.map(([h, w, a, b], i) => ({ w: take(h * w * a * b, text.scales[i], b), b: Float32Array.from(text.bias[i]) })); net.push({ w: take(88 * COUNT, text.scales[LAYERS.length], COUNT), b: Float32Array.from(text.bias[LAYERS.length]) });
  }
  function convolve(x, H, W, [h, w, a, b, ph = 1, pw = 1, far = 1], { w: k, b: bias }, residual) {
    const flat = h === 4, OH = flat ? H - 3 : H, out = new Float32Array(OH * W * b), up = flat ? 0 : h >> 1, side = (w >> 1) * far;
    for (let y = 0; y < OH; y++) for (let c = 0; c < W; c++) {
      const o = (y * W + c) * b; for (let n = 0; n < b; n++) out[o + n] = bias[n];
      for (let i = 0; i < h; i++) { const v = y + i - up; if (v < 0 || v >= H) continue; for (let j = 0; j < w; j++) { const u = c + j * far - side; if (u < 0 || u >= W) continue; const s = (v * W + u) * a, q = (i * w + j) * a * b; for (let m = 0; m < a; m++) { const z = x[s + m]; if (z === 0) continue; const r = q + m * b; for (let n = 0; n < b; n++) out[o + n] += z * k[r + n]; } } }
      for (let n = 0; n < b; n++) { if (out[o + n] < 0) out[o + n] = 0; if (residual) out[o + n] += x[o + n]; }
    }
    if (ph === 1 && pw === 1) return [out, OH, W];
    const PH = OH / ph | 0, PW = W / pw | 0, small = new Float32Array(PH * PW * b);
    for (let y = 0; y < PH; y++) for (let c = 0; c < PW; c++) for (let n = 0; n < b; n++) { let m = 0; for (let i = 0; i < ph; i++) for (let j = 0; j < pw; j++) m = Math.max(m, out[((y * ph + i) * W + c * pw + j) * b + n]); small[(y * PW + c) * b + n] = m; }
    return [small, PH, PW];
  }
  /** O logaritmo da probabilidade de cada letra em cada coluna. */
  function look({ wide, data }) {
    if (!net) load();
    let x = data, H = 32, W = wide; LAYERS.forEach((l, i) => { [x, H, W] = convolve(x, H, W, l, net[i], i > 4); });
    const { w, b } = net[LAYERS.length], out = [];
    for (let t = 0; t < W; t++) { const row = Float32Array.from(b); for (let m = 0; m < 88; m++) { const z = x[t * 88 + m]; if (z) for (let n = 0; n < COUNT; n++) row[n] += z * w[m * COUNT + n]; } const top = Math.max(...row); let sum = 0; for (const v of row) sum += Math.exp(v - top); const l = Math.log(sum) + top; out.push(row.map(v => v - l)); }
    return out;
  }
  const add = (a, b) => a === -Infinity ? b : b === -Infinity ? a : Math.max(a, b) + Math.log1p(Math.exp(-Math.abs(a - b)));
  /** A probabilidade de lá estar escrita esta palavra. */
  function score(rows, word) {
    const ids = [...word.toLowerCase()].map(c => CHARS.indexOf(c) + 1); if (!ids.length || ids.some(i => !i)) return -Infinity;
    const path = [0, ...ids.flatMap(i => [i, 0])]; let now = new Float64Array(path.length).fill(-Infinity); now[0] = rows[0][0]; now[1] = rows[0][path[1]];
    for (let t = 1; t < rows.length; t++) { const next = new Float64Array(path.length); for (let s = 0; s < path.length; s++) { let v = now[s]; if (s > 0) v = add(v, now[s - 1]); if (s > 1 && path[s] && path[s] !== path[s - 2]) v = add(v, now[s - 2]); next[s] = v + rows[t][path[s]]; } now = next; }
    return add(now[path.length - 1], now[path.length - 2]);
  }
  /** words são os nomes que se esperam: se um deles servir quase tão bem como o que se leu, fica esse. */
  function read(strip, words = []) {
    const rows = look(strip); let text = "", last = 0, sum = 0, n = 0, best = 0, first = 0, end = 0;
    for (const [at, row] of rows.entries()) { let k = 0; for (let i = 1; i < COUNT; i++) if (row[i] > row[k]) k = i; best += row[k]; if (k && k !== last) { text += CHARS[k - 1]; sum += Math.exp(row[k]); if (!n++) first = at; end = at; } last = k; }
    text = text.replace(/\s+/g, " ").trim(); let sure = n ? sum / n : 0;
    const bare = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), same = !words.includes(text) && text === bare(text) && words.find(w => bare(w) === bare(text)); // só falhou o acento
    if (same) return { text: same, sure };
    const each = n > 2 ? (end - first) / (n - 1) : 0, more = each && rows.length - 1 - end > each * .8 && words.find(w => w.length === text.length + 1 && bare(w).startsWith(bare(text))); // sobrou tinta no fim: falta uma letra
    if (more) return { text: more, sure: Math.min(sure, .9) };
    if (words.length && n) { let pick = null, top = -Infinity; for (const w of words) { const off = Math.abs(w.length - text.length); if (off > (text.length < 3 ? text.length - 1 : Math.max(2, text.length * .4))) continue; const s = score(rows, w) - off * 1.5; if (s > top) { top = s; pick = w; } } const lost = (best - top) / Math.max(1, pick?.length ?? 1); if (pick && lost < 1.7) { if (pick.toLowerCase() !== text) sure = Math.min(.95, Math.max(sure, Math.exp(-lost * .5))); text = pick; } }
    return { text, sure };
  }
  return { read, look, CHARS };
})();
