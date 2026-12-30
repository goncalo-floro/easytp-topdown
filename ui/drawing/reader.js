"use strict";
// Olha para um desenho e diz o que lá está: as formas, os textos, e que texto dá nome a que forma. Não precisa de internet nem do DOM,
// por isso corre igual na interface, no comando e dentro de outras ferramentas. Precisa de letters.js para ler os textos.
globalThis.Reader = (() => {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const COLORS = [["black", 25, 25, 28], ["white", 250, 250, 250], ["grey", 140, 140, 140], ["red", 214, 45, 45], ["orange", 240, 140, 35], ["yellow", 245, 212, 60], ["green", 60, 160, 70], ["teal", 30, 150, 150], ["blue", 45, 95, 205], ["purple", 130, 70, 175], ["pink", 238, 130, 180], ["brown", 125, 80, 45]];
  function colorName([r, g, b]) {
    const most = Math.max(r, g, b), least = Math.min(r, g, b), gap = most - least, light = (most + least) / 510, full = gap ? gap / (255 * (1 - Math.abs(2 * light - 1)) + 1e-6) : 0;
    if (light < .16) return "black"; if (gap < 26 || full < .13) return light > .86 ? "white" : light < .3 ? "black" : "grey";
    let hue = most === r ? ((g - b) / gap + 6) % 6 : most === g ? (b - r) / gap + 2 : (r - g) / gap + 4; hue *= 60;
    if (hue < 14 || hue >= 345) return light > .72 ? "pink" : "red"; if (hue < 42) return light < .42 ? "brown" : "orange"; if (hue < 68) return light < .34 ? "brown" : "yellow"; if (hue < 165) return "green"; if (hue < 196) return "teal"; if (hue < 256) return "blue"; if (hue < 292) return "purple"; return "pink";
  }

  /** Em pequeno, para ser rápido: cada ponto é a média dos que lá cabiam. */
  function shrink({ width, height, data }, most) {
    const by = Math.max(1, Math.max(width, height) / most), w = Math.max(1, Math.round(width / by)), h = Math.max(1, Math.round(height / by)), out = new Uint8ClampedArray(w * h * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x * by), y0 = Math.floor(y * by), x1 = Math.max(x0 + 1, Math.min(width, Math.floor((x + 1) * by))), y1 = Math.max(y0 + 1, Math.min(height, Math.floor((y + 1) * by))); let r = 0, g = 0, b = 0, n = 0;
      for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) { const i = (v * width + u) * 4, a = data[i + 3] / 255; r += data[i] * a + 255 * (1 - a); g += data[i + 1] * a + 255 * (1 - a); b += data[i + 2] * a + 255 * (1 - a); n++; }
      const o = (y * w + x) * 3; out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n;
    }
    return { w, h, rgb: out, by };
  }
  // ---------- endireitar uma fotografia ----------
  /** A folha em cima da mesa: os quatro cantos, se os cantos da fotografia ficarem de fora dela. */
  const sheet = p => framed(p, (r, g, b) => r * .3 + g * .59 + b * .11) ?? framed(p, (r, g, b) => { const top = Math.max(r, g, b, 1); return clamp(255 - (top - Math.min(r, g, b)) / top * 700, 0, 255); }); // mais clara do que a mesa, ou com menos cor do que ela
  function framed({ w, h, rgb }, value) {
    const n = w * h, light = new Uint8Array(n), hist = new Uint32Array(256); let all = 0;
    for (let i = 0; i < n; i++) { const v = value(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]) | 0; light[i] = v; hist[v]++; all += v; }
    let top = -1, cut = 128, under = 0, low = 0; for (let v = 0; v < 255; v++) { under += hist[v]; low += v * hist[v]; if (!under || under === n) continue; const d = under * (n - under) * (low / under - (all - low) / (n - under)) ** 2; if (d > top) { top = d; cut = v; } }
    for (const part of [1, .85, .7, .55]) { const found = above(cut * part); if (found) return found; } return null; // um canto da folha à sombra pode ser mais escuro do que o resto dela
    function above(cut) {
    const seen = new Uint8Array(n), stack = new Int32Array(n); let best = [];
    for (let s = 0; s < n; s++) { if (seen[s] || light[s] <= cut) continue; const list = []; let k = 0; stack[k++] = s; seen[s] = 1; while (k) { const i = stack[--k], x = i % w; list.push(i); for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !seen[j] && light[j] > cut) { seen[j] = 1; stack[k++] = j; } } if (list.length > best.length) best = list; }
    if (best.length < n * .2) return null;
    const far = f => { let at = 0, d = -Infinity; for (const i of best) { const v = f(i % w, i / w | 0); if (v > d) { d = v; at = i; } } return [at % w, at / w | 0]; }, area = q => Math.abs(q.reduce((a, [x, y], i) => a + x * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * y, 0)) / 2;
    let quad = null; for (const m of [1, .6, 1.7]) { const q = [far((x, y) => -x * m - y), far((x, y) => x * m - y), far((x, y) => x * m + y), far((x, y) => y - x * m)]; if (!quad || area(q) > area(quad)) quad = q; } // uma folha comprida não tem os cantos na diagonal
    const within = (x, y) => quad.every(([a, b], i) => { const [c, d] = quad[(i + 1) % 4]; return (c - a) * (y - b) - (d - b) * (x - a) >= -Math.hypot(c - a, d - b) * w * .006; });
    let out = 0, dark = 0, spill = 0; for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (!within(x, y)) { out++; if (light[y * w + x] <= cut) dark++; } for (const i of best) if (!within(i % w, i / w | 0)) spill++;
    const corners = [[0, 0], [w - 1, 0], [w - 1, h - 1], [0, h - 1]].filter(([x, y]) => !within(x, y)).length;
    return corners === 4 && out > n / 4 * .03 && dark > out * .8 && spill < best.length * .03 && area(quad) > n * .2 ? quad : null;
    }
  }
  /** Quanto está torta uma folha que enche a fotografia toda: o ângulo em que os traços ficam mais direitos. */
  function tilt({ w, h, rgb }) {
    const dots = []; for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 3, j = i - w * 3, d = Math.abs(rgb[i] - rgb[j]) + Math.abs(rgb[i + 1] - rgb[j + 1]) + Math.abs(rgb[i + 2] - rgb[j + 2]); if (d > 60) dots.push([x - w / 2, y - h / 2]); }
    if (dots.length < 200) return 0; const score = a => { const c = Math.cos(a), s = Math.sin(a), rows = new Float64Array(w + h); for (const [x, y] of dots) rows[Math.round(y * c - x * s + (w + h) / 2)]++; return rows.reduce((t, v) => t + v * v, 0); };
    let best = 0, most = score(0); const flat = most; for (let g = -14; g <= 14; g += .5) { const v = score(g * Math.PI / 180); if (v > most) { most = v; best = g; } } return Math.abs(best) >= 1.5 && most > flat * 1.12 ? best * Math.PI / 180 : 0;
  }
  /** A fotografia como se a folha tivesse sido digitalizada: sem mesa à volta e direita. O que já está direito volta igual. */
  function straighten(image) {
    const p = shrink(image, 600), { w, h, by } = p, { width, height, data } = image; if (Math.min(w, h) < 60) return image;
    const bin = i => p.rgb[i * 3] >> 3 << 10 | p.rgb[i * 3 + 1] >> 3 << 5 | p.rgb[i * 3 + 2] >> 3, bins = new Map(); for (let i = 0; i < w * h; i++) bins.set(bin(i), (bins.get(bin(i)) ?? 0) + 1); const [most, times] = [...bins].sort((a, b) => b[1] - a[1])[0];
    if (times > w * h * .3 && [w + 1, w * 2 - 2, w * (h - 2) + 1, w * (h - 1) - 2].filter(i => bin(i) === most).length > 1) return image; // feito no computador
    let quad = sheet(p); if (quad) { const cx = quad.reduce((a, q) => a + q[0], 0) / 4, cy = quad.reduce((a, q) => a + q[1], 0) / 4; quad = quad.map(([x, y]) => [cx + (x - cx) * .985, cy + (y - cy) * .985]); }
    else { const a = tilt(p); if (!a) return image; const c = Math.cos(a), s = Math.sin(a); quad = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => [w / 2 + x * w / 2 * c - y * h / 2 * s, h / 2 + x * w / 2 * s + y * h / 2 * c]); }
    const q = quad.map(([x, y]) => [x * by, y * by]), long = (a, b) => Math.hypot(q[a][0] - q[b][0], q[a][1] - q[b][1]), z = Math.min(1, 2400 / Math.max(width, height)), W = Math.round(Math.max(long(0, 1), long(3, 2)) * z), H = Math.round(Math.max(long(0, 3), long(1, 2)) * z), out = new Uint8ClampedArray(W * H * 4);
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, den = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / den, k = (dx1 * sy - sx * dy1) / den, a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = (x + .5) / W, v = (y + .5) / H, t = g * u + k * v + 1, fx = clamp((a * u + b * v + x0) / t - .5, 0, width - 1), fy = clamp((d * u + e * v + y0) / t - .5, 0, height - 1), ix = fx | 0, iy = fy | 0, jx = Math.min(width - 1, ix + 1), jy = Math.min(height - 1, iy + 1), tx = fx - ix, ty = fy - iy, o = (y * W + x) * 4; for (let c = 0; c < 4; c++) out[o + c] = (data[(iy * width + ix) * 4 + c] * (1 - tx) + data[(iy * width + jx) * 4 + c] * tx) * (1 - ty) + (data[(jy * width + ix) * 4 + c] * (1 - tx) + data[(jy * width + jx) * 4 + c] * tx) * ty; }
    return { width: W, height: H, data: out };
  }
  /** No browser: endireita o que está no canvas, e devolve o endereço da imagem como ficou. */
  function upright(canvas, url) {
    const g = canvas.getContext("2d", { willReadFrequently: true }), before = g.getImageData(0, 0, canvas.width, canvas.height), after = straighten(before); if (after === before) return url;
    canvas.width = after.width; canvas.height = after.height; g.putImageData(new ImageData(after.data, after.width, after.height), 0, 0); return canvas.toDataURL("image/jpeg", .9);
  }
  /** Um quadro de giz, ou o modo escuro: as cores ficam as mesmas, só se troca o claro com o escuro. */
  function turn({ w, h, rgb }) {
    const n = w * h, light = i => (Math.max(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]) + Math.min(rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2])) / 2 | 0, step = Math.max(8, Math.ceil(Math.max(w, h) / 12)), mids = []; let up = 0, down = 0;
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) { // aos bocados, porque a luz muda de um lado para o outro
      const hist = new Uint32Array(256); let count = 0, m = 0; for (let v = y; v < Math.min(h, y + step); v++) for (let u = x; u < Math.min(w, x + step); u++) { hist[light(v * w + u)]++; count++; }
      for (let sum = 0; m < 255 && (sum += hist[m]) < count / 2; m++); mids.push(m); hist.forEach((c, v) => { if (v > m + 30) up += c * (v - m); else if (v < m - 30) down += c * (m - v); }); }
    const mid = mids.sort((a, b) => a - b)[mids.length >> 1];
    if (mid > 120 || up < down * 2.5 || up < n * .5) return false; for (let i = 0; i < n * 3; i += 3) { const add = 255 - Math.max(rgb[i], rgb[i + 1], rgb[i + 2]) - Math.min(rgb[i], rgb[i + 1], rgb[i + 2]); rgb[i] += add; rgb[i + 1] += add; rgb[i + 2] += add; } return true;
  }
  /** A cor do fundo. Num desenho feito no computador é uma só; numa fotografia muda com a luz, e o papel passa a branco. */
  function paper(p) {
    const { w, h, rgb } = p, bins = new Uint32Array(32768); let best = 0;
    for (let i = 0; i < w * h; i++) { const k = rgb[i * 3] >> 3 << 10 | rgb[i * 3 + 1] >> 3 << 5 | rgb[i * 3 + 2] >> 3; if (++bins[k] > bins[best]) best = k; }
    const flat = bins[best] / (w * h) > .3; let back = [(best >> 10 << 3) + 4, (best >> 5 & 31) * 8 + 4, (best & 31) * 8 + 4];
    if (flat) { // o valor exato
      const sum = [0, 0, 0]; let n = 0; for (let i = 0; i < w * h; i++) if (Math.abs(rgb[i * 3] - back[0]) < 9 && Math.abs(rgb[i * 3 + 1] - back[1]) < 9 && Math.abs(rgb[i * 3 + 2] - back[2]) < 9) { sum[0] += rgb[i * 3]; sum[1] += rgb[i * 3 + 1]; sum[2] += rgb[i * 3 + 2]; n++; }
      return { flat, back: sum.map(v => v / n) };
    }
    const size = Math.max(12, Math.round(Math.max(w, h) / 32)), cols = Math.ceil(w / size), rows = Math.ceil(h / size), grid = [0, 1, 2].map(() => new Float32Array(cols * rows));
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) for (let c = 0; c < 3; c++) { const count = new Uint16Array(256); let n = 0; for (let v = y * size; v < Math.min(h, (y + 1) * size); v++) for (let u = x * size; u < Math.min(w, (x + 1) * size); u++) { count[rgb[(v * w + u) * 3 + c]]++; n++; } let k = 255, sum = 0; while (k > 0 && (sum += count[k]) < n * .2) k--; grid[c][y * cols + x] = k; }
    const wide = grid.map(g => { const near = (a, r, pick) => a.map((_, i) => { const x = i % cols, y = i / cols | 0, list = []; for (let v = Math.max(0, y - r); v <= Math.min(rows - 1, y + r); v++) for (let u = Math.max(0, x - r); u <= Math.min(cols - 1, x + r); u++) list.push(a[v * cols + u]); return pick(list); }); return near(near(g, 2, l => l.sort((a, b) => a - b)[Math.floor(l.length * .8)]), 1, l => l.reduce((a, b) => a + b) / l.length); });
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const gx = clamp((x + .5) / size - .5, 0, cols - 1), gy = clamp((y + .5) / size - .5, 0, rows - 1), x0 = gx | 0, y0 = gy | 0, x1 = Math.min(cols - 1, x0 + 1), y1 = Math.min(rows - 1, y0 + 1), fx = gx - x0, fy = gy - y0; for (let c = 0; c < 3; c++) { const g = wide[c], v = (g[y0 * cols + x0] * (1 - fx) + g[y0 * cols + x1] * fx) * (1 - fy) + (g[y1 * cols + x0] * (1 - fx) + g[y1 * cols + x1] * fx) * fy, i = (y * w + x) * 3 + c; rgb[i] = rgb[i] * 250 / Math.max(v, 40); } }
    back = [250, 250, 250]; return { flat, back };
  }
  function split(p, { flat, back }) {
    const { w, h, rgb } = p, n = w * h, far = new Uint8Array(n), hist = new Uint32Array(256);
    for (let i = 0; i < n; i++) { const d = Math.max(Math.abs(rgb[i * 3] - back[0]), Math.abs(rgb[i * 3 + 1] - back[1]), Math.abs(rgb[i * 3 + 2] - back[2])); far[i] = d; hist[Math.round(d)]++; }
    let limit = 26;
    if (!flat) { let sum = 0, all = 0, low = 0, under = 0, top = -1; for (let i = 0; i < 256; i++) all += i * hist[i]; for (let i = 0; i < 256; i++) { under += hist[i]; if (!under || under === n) continue; low += i * hist[i]; const a = low / under, b = (all - low) / (n - under), v = under * (n - under) * (a - b) ** 2; if (v > top) { top = v; sum = i; } } limit = clamp(sum * .75, 30, 80); }
    // as cores que há, da mais comum para a mais rara
    const strict = new Map(), loose = new Map(), join = flat ? 42 : 70, even = (i, j) => Math.abs(rgb[i * 3] - rgb[j * 3]) + Math.abs(rgb[i * 3 + 1] - rgb[j * 3 + 1]) + Math.abs(rgb[i * 3 + 2] - rgb[j * 3 + 2]) < 40;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (far[i] < limit) continue; const bins = even(i, i - 1) && even(i, i + 1) && even(i, i - w) && even(i, i + w) ? strict : loose, k = rgb[i * 3] >> 4 << 8 | rgb[i * 3 + 1] >> 4 << 4 | rgb[i * 3 + 2] >> 4, b = bins.get(k) ?? [0, 0, 0, 0]; b[0]++; b[1] += rgb[i * 3]; b[2] += rgb[i * 3 + 1]; b[3] += rgb[i * 3 + 2]; bins.set(k, b); }
    const colors = [], apart = (a, b) => Math.hypot((a[0] - b[0]) * .9, (a[1] - b[1]) * 1.1, a[2] - b[2]), tone = a => Math.max(...a) - Math.min(...a);
    const mixed = (at, k) => { const v = k.map((c, i) => c - back[i]), len = v.reduce((s, c) => s + c * c, 0) || 1, t = at.reduce((s, c, i) => s + (c - back[i]) * v[i], 0) / len; return t > .1 && t < 1.15 && apart(at, back.map((c, i) => c + v[i] * t)) < (flat ? 34 : 60); };
    for (const [bins, thin] of [[strict, false], [loose, true]]) for (const [c, r, g, b] of [...bins.values()].sort((a, b) => b[0] - a[0])) { const at = [r / c, g / c, b / c], near = colors.find(k => apart(k.at, at) < join || !flat && tone(k.at) < 45 && tone(at) < 45 && Math.abs(k.at[1] - at[1]) < 80); if (near) { if (!thin) { if (!flat && near.n < c * 20) near.at = near.at.map((v, i) => (v * near.n + at[i] * c) / (near.n + c)); near.n += c; } } else if (thin && colors.some(k => mixed(at, k.at) || colors.some(o => o !== k && apart(at, k.at.map((v, i) => (v + o.at[i]) / 2)) < 50))) continue; else if (c > Math.max(thin ? 24 : 6, n * (thin ? 8e-5 : 2e-5)) && colors.length < 14) colors.push({ at, n: c }); }
    const label = new Int16Array(n).fill(-1);
    if (colors.length) for (let i = 0; i < n; i++) if (far[i] >= limit) { let best = 0, d = Infinity; const at = [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]]; for (let k = 0; k < colors.length; k++) { // um ponto da borda é uma mistura com o fundo: conta a direção, e não a força
      const c = colors[k].at, full = Math.max(1, Math.max(...c.map((v, j) => Math.abs(v - back[j])))), t = clamp(far[i] / full, .15, 1), e = apart(at, c.map((v, j) => back[j] + (v - back[j]) * t)); if (e < d) { d = e; best = k; } } label[i] = best; }
    return { far, label, colors, limit };
  }
  function components(label, w, h) {
    const id = new Int32Array(w * h).fill(-1), parts = [], stack = new Int32Array(w * h);
    for (let s = 0; s < w * h; s++) {
      if (label[s] < 0 || id[s] >= 0) continue;
      const k = label[s], n = parts.length, part = { id: n, color: k, area: 0, edge: 0, x0: w, y0: h, x1: 0, y1: 0, sx: 0, sy: 0 }; let top = 0; stack[top++] = s; id[s] = n;
      while (top) { const i = stack[--top], x = i % w, y = i / w | 0; part.area++; part.sx += x; part.sy += y; if (x < part.x0) part.x0 = x; if (x > part.x1) part.x1 = x; if (y < part.y0) part.y0 = y; if (y > part.y1) part.y1 = y; let open = 0;
        for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { if (!u && !v) continue; const a = x + u, b = y + v; if (a < 0 || b < 0 || a >= w || b >= h) { if (!u || !v) open++; continue; } const j = b * w + a; if (label[j] !== k) { if (!u || !v) open++; continue; } if (id[j] < 0) { id[j] = n; stack[top++] = j; } }
        part.edge += open; }
      parts.push(part);
    }
    return { id, parts };
  }
  const box = p => ({ x: p.x0, y: p.y0, w: p.x1 - p.x0 + 1, h: p.y1 - p.y0 + 1 }), thick = p => 2 * p.area / Math.max(1, p.edge);
  const inside = (a, b) => { const x = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) + 1, y = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + 1; return x > 0 && y > 0 ? x * y / ((a.x1 - a.x0 + 1) * (a.y1 - a.y0 + 1)) : 0; };
  const gapOf = (a, b) => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1));

  /** Junta as migalhas às partes a que estão coladas, e diz quem toca em quem. */
  function tidy(found, w, h) {
    const { id, parts } = found, small = Math.max(5, w * h * 1.4e-5), into = parts.map(p => p.id), root = i => { while (into[i] !== i) i = into[i] = into[into[i]]; return i; };
    const touch = () => { const t = new Map(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (id[i] < 0) continue; for (const j of [x + 1 < w ? i + 1 : -1, y + 1 < h ? i + w : -1]) { if (j < 0 || id[j] < 0) continue; const a = root(id[i]), b = root(id[j]); if (a === b) continue; for (const [p, q] of [[a, b], [b, a]]) { if (!t.has(p)) t.set(p, new Map()); t.get(p).set(q, (t.get(p).get(q) ?? 0) + 1); } } } return t; };
    const absorb = (a, b) => { const p = parts[a], q = parts[b]; into[a] = b; q.area += p.area; q.sx += p.sx; q.sy += p.sy; q.edge += Math.max(0, p.edge * .3); q.x0 = Math.min(q.x0, p.x0); q.y0 = Math.min(q.y0, p.y0); q.x1 = Math.max(q.x1, p.x1); q.y1 = Math.max(q.y1, p.y1); (q.with ??= []).push(p, ...(p.with ?? [])); };
    let t = touch();
    for (const p of [...parts].sort((a, b) => a.area - b.area)) { const near = t.get(p.id); if (!near || root(p.id) !== p.id) continue; if (p.area >= small && thick(p) >= 1.5) continue; const [to] = [...near].map(([k, n]) => [root(k), n]).filter(([k]) => k !== p.id).sort((a, b) => b[1] - a[1])[0] ?? []; if (to !== undefined && parts[to].area > p.area) absorb(p.id, to); }
    const settle = () => { for (let i = 0; i < id.length; i++) if (id[i] >= 0) id[i] = root(id[i]); return parts.filter(p => root(p.id) === p.id); };
    return { id, small, first: settle(), touching: t, join };
    function rest(p, own, line) {
      const pad = line * .9, W = p.x1 - p.x0 + 1, H = p.y1 - p.y0 + 1, left = new Int16Array(W * H).fill(-1);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = x + p.x0, v = y + p.y0, i = id[v * w + u]; if (i >= 0 && root(i) === p.id && !own.some(q => u >= q.x0 - pad && u <= q.x1 + pad && v >= q.y0 - pad && v <= q.y1 + pad)) left[y * W + x] = 0; }
      const more = components(left, W, H); for (const q of more.parts) { const b = box(q); if (q.area < small * 2 || Math.max(b.w, b.h) < line * 3.5) continue; const n = parts.length; for (let y = q.y0; y <= q.y1; y++) for (let x = q.x0; x <= q.x1; x++) if (more.id[y * W + x] === q.id) id[(y + p.y0) * w + x + p.x0] = n; into.push(n); parts.push({ ...q, id: n, color: p.color, x0: q.x0 + p.x0, x1: q.x1 + p.x0, y0: q.y0 + p.y0, y1: q.y1 + p.y0 }); }
    }
    function join(text) { // text são as partes que são letras: ficam de fora
    t = touch(); for (const p of parts) if (text.has(p)) t.delete(p.id);
    // um contorno a caneta à volta de várias cores, encostadas umas às outras: cada cor é uma coisa, e o contorno não é nenhuma
    for (const p of [...parts]) { if (root(p.id) !== p.id || text.has(p)) continue; const b = box(p); if (p.area / (b.w * b.h) > .4) continue; const line = thick(p), own = [...(t.get(p.id) ?? [])].map(([k]) => parts[root(k)]).filter((q, i, l) => q !== p && !text.has(q) && l.indexOf(q) === i && inside(q, p) > .72 && q.area > Math.max(small * 3, line * line * 2)); if (own.length < 2) { continue; }
      const loose = own.filter(q => !own.some(o => o !== q && inside(q, o) > .72)); if (loose.length < 2) continue; for (const q of loose) { q.raw = box(q); q.x0 -= line; q.y0 -= line; q.x1 += line; q.y1 += line; for (const k of ["x0", "y0", "x1", "y1"]) q[k] = clamp(Math.round(q[k]), 0, k[0] === "x" ? w - 1 : h - 1); q.outlined = true; } p.gone = true; rest(p, loose, line); }
    for (const p of [...parts].sort((a, b) => a.area - b.area)) { if (root(p.id) !== p.id || text.has(p) || p.gone) continue; const line = thick(p), b = box(p); for (const [k] of [...(t.get(p.id) ?? [])].sort((a, b) => b[1] - a[1])) { const q = parts[root(k)]; if (q === p || q.gone || text.has(q) || q.color === p.color || thick(q) < line * 2.2 || line > 9) continue; const wide = { x0: q.x0 - line * 2 - 2, y0: q.y0 - line * 2 - 2, x1: q.x1 + line * 2 + 2, y1: q.y1 + line * 2 + 2 }; if (inside(p, wide) > .97 && b.w * b.h) { absorb(p.id, q.id); break; } } }
    // o que está pintado dentro de um contorno, e os pormenores dentro de uma forma, são a mesma coisa
    for (const p of [...parts].sort((a, b) => a.area - b.area)) { if (root(p.id) !== p.id || text.has(p) || p.gone) continue; const near = [...(t.get(p.id) ?? [])].map(([k, n]) => [root(k), n]).filter(([k]) => k !== p.id && !text.has(parts[k]) && !parts[k].gone); for (const [k, n] of near.sort((a, b) => b[1] - a[1])) { const q = parts[k]; if (inside(p, q) > .72 || inside(q, p) > .85 && n > 4) { const [out, core] = inside(p, q) > .72 && !(inside(q, p) > .85 && box(q).w * box(q).h < box(p).w * box(p).h) ? [q, p] : [p, q]; if (core.color !== out.color && core.area > out.area * .45 && out.area / (box(out).w * box(out).h) < .5) out.fill = core.fill ?? core.color; absorb(core.id, out.id); break; } } }
    return settle().filter(p => p.area >= small && !p.gone && !text.has(p));
    }
  }

  // ---------- textos ----------
  function lines(parts, crumbs, w, h, touching) {
    const byId = new Map([...parts, ...crumbs].map(p => [p.id, p])), hugs = (p, t) => [...(touching.get(p.id) ?? [])].some(([k]) => { const q = byId.get(k), b = box(p); if (!q || q.color === p.color || q.area < p.area * 2 || Math.max(b.w, b.h) < Math.min(b.w, b.h) * 1.6) return false; const x = (p.x0 + p.x1) / 2, y = (p.y0 + p.y1) / 2, far = t * 2 + 2; return x > q.x0 - far && x < q.x1 + far && y > q.y0 - far && y < q.y1 + far && Math.min(Math.abs(x - q.x0), Math.abs(x - q.x1), Math.abs(y - q.y0), Math.abs(y - q.y1)) < t * 2 + 2; }), holds = p => { const near = [...(touching.get(p.id) ?? [])].map(([k]) => byId.get(k)).filter(Boolean), b = box(p); const own = near.filter(q => q.color !== p.color && inside(q, p) > .7 && !near.some(o => o !== q && o.color === q.color && o.area > q.area * .6 && inside(o, p) < .5)); return own.reduce((n, q) => n + q.area, 0) > b.w * b.h * .2 || parts.some(q => q.color !== p.color && q.area > b.w * b.h * .25 && inside(q, p) > .95 && !near.some(o => o.color === q.color && o.area > q.area * .6 && inside(o, p) < .5)) || p.area < b.w * b.h * .1 || b.w * b.h > 900 && parts.filter(q => q !== p && inside(q, p) > .95 && box(q).h > b.h * .15).length > 1; };
    const tall = Math.max(16, h * .17), letters = parts.filter(p => { const b = box(p), t = thick(p); return  b.h >= 5 && b.h <= tall && !holds(p) && b.w <= b.h * 14 && t < Math.max(2.2, b.h * .42) && (p.area / (b.w * b.h) < .78 || b.w < b.h * .65 || t < b.h * .3) && !hugs(p, t); }), full = new Set(letters.filter(p => { const b = box(p); return thick(p) > b.h * .28 && p.area / (b.w * b.h) > .69 && b.w > b.h * .6; })); // cheias, como uma bola: só são letras se estiverem no meio de outras
    const every = [...parts, ...crumbs], group = new Map(letters.map(l => [l, [l]]));
    const sorted = [...letters].sort((a, b) => a.x0 - b.x0);
    for (const a of sorted) for (const b of sorted) { if (b.x0 < a.x0 || a === b || group.get(a) === group.get(b)) continue; const A = box(a), B = box(b), big = Math.max(A.h, B.h), over = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0); if (a.color !== b.color || over < .35 * Math.min(A.h, B.h) || big > 3 * Math.min(A.h, B.h) || b.x0 - a.x1 > (full.has(a) || full.has(b) ? .4 : .75) * big) continue; const all = [...group.get(a), ...group.get(b)]; for (const x of all) group.set(x, all); }
    const taken = new Set(), out = [...new Set(group.values())].map(list => { const good = list.filter(p => !full.has(p)); const rows = list.map(p => box(p).h).sort((a, b) => a - b), pen = list.length > 3 && new Set(list.map(p => `${box(p).w},${box(p).h}`)).size > 2 && list.some(p => !full.has(p)) && rows.at(-1) < rows[0] * 2.2; return pen || good.length > 1 && good.length > list.length - good.length ? list : good; /* pen: uma caneta grossa enche as letras */ }).filter(list => list.length).map(list => ({ parts: [...list], x0: Math.min(...list.map(p => p.x0)), x1: Math.max(...list.map(p => p.x1)), y0: Math.min(...list.map(p => p.y0)), y1: Math.max(...list.map(p => p.y1)), color: list[0].color })).sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0));
    return out.filter(line => { // os acentos e as pintas dos i ficam com a palavra que está por baixo
      if (line.parts.every(p => taken.has(p))) return false; line.parts = line.parts.filter(p => !taken.has(p)); const high = line.y1 - line.y0 + 1, top = line.y0, low = line.y1;
      for (const d of every) { const b = box(d); if (d.color !== line.color || taken.has(d) || line.parts.includes(d) || (group.get(d)?.length ?? 0) > 1 || b.h > high * .55 || b.w > high * .75 || d.x0 < line.x0 - high * .3 || d.x1 > line.x1 + high * .5 || d.y1 < top - high * .42 || d.y0 > low + high * .15) continue; line.parts.push(d); line.y0 = Math.min(line.y0, d.y0); line.y1 = Math.max(line.y1, d.y1); line.x0 = Math.min(line.x0, d.x0); line.x1 = Math.max(line.x1, d.x1); }
      line.parts.forEach(p => taken.add(p)); return true;
    });
  }
  /** O bocado da imagem com um texto, só com a tinta dele, na altura que o leitor de letras conhece. */
  function strip(line, id, far, w, label) {
    const own = new Set(line.parts.map(p => p.id)), W = line.x1 - line.x0 + 1, H = line.y1 - line.y0 + 1, z = 27 / H, wide = Math.max(8, Math.round(W * z)) + 8, out = new Float32Array(32 * wide); let most = 1;
    for (const p of line.parts) if (p.with) for (const q of p.with) own.add(q.id);
    const ink = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : label[(y + line.y0) * w + x + line.x0] === line.color && own.has(id[(y + line.y0) * w + x + line.x0]) ? far[(y + line.y0) * w + x + line.x0] : 0;
    for (let y = 0; y < 27; y++) for (let x = 0; x < wide - 8; x++) { let v = 0; const sx = (x + .5) / z - .5, sy = (y + .5) / z - .5;
      if (z >= 1) { const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0; v = (ink(x0, y0) * (1 - fx) + ink(x0 + 1, y0) * fx) * (1 - fy) + (ink(x0, y0 + 1) * (1 - fx) + ink(x0 + 1, y0 + 1) * fx) * fy; }
      else { const a = Math.floor(x / z), b = Math.max(a + 1, Math.floor((x + 1) / z)), c = Math.floor(y / z), d = Math.max(c + 1, Math.floor((y + 1) / z)); let n = 0; for (let j = c; j < d; j++) for (let i = a; i < b; i++) { v += ink(i, j); n++; } v /= n; }
      out[(y + 2) * wide + x + 4] = v; if (v > most) most = v; }
    for (let i = 0; i < out.length; i++) out[i] /= most;
    return { wide, data: out };
  }

  // ---------- formas ----------
  function shapeOf(p, id, w) {
    const b = p.raw ?? box(p), own = new Set([p.id, ...(p.with ?? []).map(q => q.id)]), left = new Int32Array(b.h).fill(b.w), right = new Int32Array(b.h).fill(-1); let full = 0, up = 0;
    for (let y = 0; y < b.h; y++) { for (let x = 0; x < b.w; x++) if (own.has(id[(y + b.y) * w + x + b.x])) { if (x < left[y]) left[y] = x; if (x > right[y]) right[y] = x; } if (right[y] >= 0) { const n = right[y] - left[y] + 1; full += n; up += n * y; } }
    const r = full / (b.w * b.h), low = up / Math.max(1, full) / Math.max(1, b.h - 1), long = Math.max(b.w, b.h) / Math.max(1, Math.min(b.w, b.h)), solid = p.area / Math.max(1, full), row = f => { const y = clamp(Math.round((b.h - 1) * f), 0, b.h - 1); return Math.max(0, right[y] - left[y] + 1) / b.w; };
    const hollow = p.fill === undefined && solid < .55; let shape = "free";
    if (thick(p) < Math.min(b.w, b.h) * .22 && r < .3 || long > 5 && Math.min(b.w, b.h) < thick(p) * 2.6 && p.fill === undefined && !p.raw) shape = "line";
    if (r > .87) shape = long > 6 && Math.min(b.w, b.h) < 7 ? "line" : "rect"; else if (r > .68 && long < 1.9 && row(.5) > .9 && row(.06) < .72 && row(.94) < .72) shape = "circle";
    else if (shape === "free" && r > .36 && r < .66) { if (row(.08) < .35 && row(.92) > .75 || row(.92) < .35 && row(.08) > .75) shape = "triangle"; else if (row(.5) > .85 && row(.08) < .4 && row(.92) < .4) shape = low > .42 && low < .58 ? "diamond" : "free"; }
    return { shape, hollow };
  }

  // ---------- juntar tudo ----------
  const plain = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  /**
   * Lê um desenho. image é { width, height, data } em RGBA. Opções: most (pontos do lado maior), words (nomes que se esperam, para acertar nas letras), names ({ número do texto: nome certo }).
   * Devolve { width, height, elements: [{ id, name, sure, shape, color, x, y, w, h }], texts: [{ id, text, sure, x, y, w, h, names }] }, em pontos da imagem original.
   */
  function read(image, { most = 1100, words = [], names = {} } = {}) {
    const p = shrink(image, most), { w, h, by } = p, dark = turn(p), back = paper(p), { far, label, colors } = split(p, back), { id, small, first, touching, join } = tidy(components(label, w, h), w, h), big = first.filter(q => q.area >= small), crumbs = first.filter(q => q.area < small && q.area > 1);
    const known = words.map(t => [plain(t), t]), texts = [], used = new Set();
    for (const line of lines(big, crumbs, w, h, touching)) {
      const wide = line.x1 - line.x0 + 1, high = line.y1 - line.y0 + 1, many = line.parts.filter(q => box(q).h > high * .3).length; if (many < 2 && wide < high * 1.5) { line.single = true; }
      const got = globalThis.Letters ? Letters.read(strip(line, id, far, w, label), known.map(k => k[1])) : { text: "", sure: 0 }, bare = plain(got.text).replace(/ /g, "");
      if (!bare || /^(.)\1*$/.test(bare) && (bare.length > 1 || !/[a-z0-9]/.test(bare) || line.single) || got.sure < (line.single ? .9 : many > 2 ? .3 : .55) || got.sure < .7 && /[^\p{L}\p{N} -]/u.test(got.text)) continue;
      line.parts.forEach(q => used.add(q)); texts.push({ line, text: got.text, sure: got.sure });
    }
    const elements = join(used).filter(q => !texts.some(t => inside(q, t.line) > .8 && box(q).h < (t.line.y1 - t.line.y0) * .8) && (box(q).w > 3 && box(q).h > 1 || box(q).h > 3)).map(q => { const c = colors[q.fill ?? q.color].at, s = shapeOf(q, id, w); return { part: q, ...s, rgb: c, color: dark ? { black: "white", white: "black" }[colorName(c)] ?? colorName(c) : colorName(c), x0: q.x0, y0: q.y0, x1: q.x1, y1: q.y1 }; });
    texts.sort((a, b) => a.line.y0 - b.line.y0 || a.line.x0 - b.line.x0); texts.forEach((t, i) => { t.id = i + 1; Object.assign(t, { x0: t.line.x0, y0: t.line.y0, x1: t.line.x1, y1: t.line.y1 }); if (names[t.id] !== undefined) { t.text = names[t.id]; t.sure = 1; } });
    // Uma letra que toca noutra coisa sai da palavra: "inimi" e, ao lado, um "g" e um "o" perdidos. Se juntos derem um nome conhecido, é esse
    for (const t of texts) {
      const own = plain(t.text), high = t.y1 - t.y0 + 1, ink = colors[t.line.color]?.at; if (!ink || own.length < 2 || names[t.id] !== undefined || known.some(k => k[0] === own)) continue;
      for (const side of [1, -1]) { let { x0, x1 } = t; const lost = []; for (;;) { const e = elements.find(e => !e.gone && !lost.includes(e) && Math.hypot(e.rgb[0] - ink[0], e.rgb[1] - ink[1], e.rgb[2] - ink[2]) < 70 && e.y1 - e.y0 < high * 1.8 && e.x1 - e.x0 < high * 1.5 && Math.min(e.y1, t.y1) - Math.max(e.y0, t.y0) > .4 * Math.min(high, e.y1 - e.y0 + 1) && (side > 0 ? e.x0 > x1 - 3 && e.x0 - x1 < high * .6 : e.x1 < x0 + 3 && x0 - e.x1 < high * .6)); if (!e || lost.length > 7) break; lost.push(e); x0 = Math.min(x0, e.x0); x1 = Math.max(x1, e.x1); }
        const word = lost.length && known.find(([k]) => (side > 0 ? k.startsWith(own) : k.endsWith(own)) && k.length > own.length && k.length - own.length <= lost.length + 1); if (word) { t.text = word[1]; Object.assign(t, { x0, x1 }); lost.forEach(e => { e.gone = true; }); break; } }
    }
    attach(elements, texts, w, h);
    const out = o => ({ x: Math.round(o.x0 * by), y: Math.round(o.y0 * by), w: Math.round((o.x1 - o.x0 + 1) * by), h: Math.round((o.y1 - o.y0 + 1) * by) }), order = elements.filter(e => !e.gone).sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
    order.forEach((e, i) => { e.id = i + 1; e.open = !e.name && e.hollow && order.some(o => !o.name && !o.hollow && o.shape === e.shape && o.color === e.color); }); // só se diz que é vazio quando também há um cheio igual
    return { width: image.width, height: image.height, photo: !back.flat, paper: hex(back.back), elements: order.map(e => ({ id: e.id, name: e.name ?? "", ...(e.text && { from: e.text.id }), shape: e.shape, ...(e.hollow && { hollow: true }), ...(e.open && { open: true }), color: e.color, rgb: hex(e.rgb), ...out(e) })), texts: texts.map(t => ({ id: t.id, text: t.text, sure: Math.round(t.sure * 100) / 100, use: t.use ?? "none", ...out(t) })) };
  }
  const hex = c => `#${c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("")}`;
  const size = e => [e.x1 - e.x0 + 1, e.y1 - e.y0 + 1];
  /** Se duas formas são a mesma coisa: mesma cor, mesmo feitio e tamanho parecido. As compridas podem ter outro comprimento. */
  function alike(a, b) {
    const close = Math.hypot(a.rgb[0] - b.rgb[0], a.rgb[1] - b.rgb[1], a.rgb[2] - b.rgb[2]); if (close > (a.color === b.color ? 75 : 40) || a.hollow !== b.hollow && a.shape !== "line") return false;
    const [aw, ah] = size(a), [bw, bh] = size(b), ratio = (x, y) => Math.max(x, y) / Math.min(x, y), flat = e => size(e)[0] > 2.2 * size(e)[1];
    if (flat(a) && flat(b)) return ratio(ah, bh) < 2.2 || a.shape === b.shape && ratio(ah, bh) < 3; return ratio(aw * ah, bw * bh) < 4 && ratio(aw, bw) < 2.1 && ratio(ah, bh) < 2.1 && (a.shape === b.shape || [a.shape, b.shape].includes("free") || [a.shape, b.shape].every(s => s === "circle" || s === "diamond") && ratio(aw * ah, bw * bh) < 1.5);
  }
  /** Dá uma coluna a cada linha, com a soma mais pequena (método húngaro). */
  function match(cost) {
    const n = cost.length, m = cost[0].length, u = Array(n + 1).fill(0), v = Array(m + 1).fill(0), row = Array(m + 1).fill(0), way = Array(m + 1).fill(0);
    for (let i = 1; i <= n; i++) { row[0] = i; let j = 0; const least = Array(m + 1).fill(Infinity), used = Array(m + 1).fill(false);
      do { used[j] = true; const r = row[j]; let d = Infinity, next = 0; for (let k = 1; k <= m; k++) if (!used[k]) { const c = cost[r - 1][k - 1] - u[r] - v[k]; if (c < least[k]) { least[k] = c; way[k] = j; } if (least[k] < d) { d = least[k]; next = k; } } for (let k = 0; k <= m; k++) if (used[k]) { u[row[k]] += d; v[k] -= d; } else least[k] -= d; j = next; } while (row[j]);
      do { const k = way[j]; row[j] = row[k]; j = k; } while (j); }
    const out = Array(n).fill(m); for (let k = 1; k <= m; k++) if (row[k]) out[row[k] - 1] = k - 1; return out;
  }
  function attach(elements, texts, w, h) {
    const tall = t => t.y1 - t.y0 + 1, give = (t, e, use) => { t.use = use; e.name = t.text; e.text = t; };
    // 1. uma legenda: textos alinhados por baixo uns dos outros, cada um com uma amostra logo à esquerda
    const sample = t => elements.filter(e => !e.gone && e.x1 < t.x0 + 2 && t.x0 - e.x1 < tall(t) * 3.5 && Math.min(e.y1, t.y1) - Math.max(e.y0, t.y0) > .45 * Math.min(size(e)[1], tall(t)) && size(e)[1] < tall(t) * 3.2 && size(e)[0] < tall(t) * 6).sort((a, b) => b.x1 - a.x1)[0];
    const pairs = texts.map(t => [t, sample(t)]).filter(([, e]) => e), key = pairs.filter(([t]) => pairs.filter(([o]) => o !== t && Math.abs(o.x0 - t.x0) < tall(t) * 1.4 && Math.abs(o.y0 - t.y0) < tall(t) * 5).length > 0), others = elements.length - key.length;
    if (key.length > 1 && others > 0 && key.some(([, e]) => elements.some(o => o !== e && !key.some(k => k[1] === o) && alike(o, e)))) for (const [t, e] of key) { give(t, e, "legend"); e.gone = true; }
    // restos de um contorno, encostados à forma a que pertencem, não são nada
    for (const l of elements) { const thin = Math.min(...size(l)) < 9, o = !l.gone && !l.name && (thin || l.hollow) && elements.find(o => o !== l && !o.gone && !o.hollow && o.shape !== "line" && (thin ? Math.min(...size(o)) > 14 && inside(l, { x0: o.x0 - 7, y0: o.y0 - 7, x1: o.x1 + 7, y1: o.y1 + 7 }) > .9 && Math.min(Math.abs(l.y0 - o.y0), Math.abs(l.y1 - o.y1), Math.abs(l.x0 - o.x0), Math.abs(l.x1 - o.x1)) < 8 : inside(o, l) > .95 && size(o)[0] * size(o)[1] > size(l)[0] * size(l)[1] * .7)); if (o) l.gone = true; }
    const free = () => texts.filter(t => !t.use), can = e => !e.gone && !e.text;
    // 2. um traço ou uma seta que vai do texto até à forma
    for (const l of elements.filter(e => can(e) && e.shape === "line")) { const [t, dt] = free().map(t => [t, gapOf(t, l)]).sort((a, b) => a[1] - b[1])[0] ?? []; if (!t || dt > tall(t) * 1.1 || Math.max(...size(l)) < tall(t) * .8) continue; const ends = [[l.x0, l.y0], [l.x1, l.y1], [l.x0, l.y1], [l.x1, l.y0]].map(([x, y]) => ({ x0: x, y0: y, x1: x, y1: y })).sort((a, b) => gapOf(b, t) - gapOf(a, t))[0], [e, de] = elements.filter(e => e !== l && can(e) && e.shape !== "line").map(e => [e, gapOf(e, ends)]).sort((a, b) => a[1] - b[1])[0] ?? []; if (e && de < tall(t) * 1.6 && gapOf(e, t) > tall(t) * .5) { give(t, e, "arrow"); l.gone = true; } }
    // 3. dentro da forma, na mais pequena que o contém
    for (const t of free()) { const [e] = elements.filter(e => can(e) && inside(t, e) > .92).sort((a, b) => size(a)[0] * size(a)[1] - size(b)[0] * size(b)[1]); if (e && size(e)[0] * size(e)[1] < w * h * .5) give(t, e, "inside"); }
    // 4. a mais perto, começando pelos pares mais juntos
    // Se dois textos querem a mesma, conta o que deixa todos mais perto: um "chão" ao lado de um inimigo é do chão, se o inimigo tiver outro nome colado
    const long = e => size(e)[0] > size(e)[1] * 3; // chão e plataformas são compridos, um inimigo não
    const left = free(), spots = elements.filter(can), cost = left.map(t => [...spots.map(e => { const d = gapOf(t, e); return d < tall(t) * 2.6 && size(e)[0] * size(e)[1] > tall(t) ** 2 * .2 ? d + Math.min(tall(t) * 4, Math.abs(t.x0 + t.x1 - e.x0 - e.x1) / 2) * .12 + ((globalThis.Words?.long(t.text) ?? long(e)) === long(e) ? 0 : tall(t) * 1.2) : 1e6; }), ...left.map(() => tall(t) * 7)]);
    if (left.length) match(cost).forEach((k, i) => { if (k < spots.length && cost[i][k] < 1e6) give(left[i], spots[k], "near"); });
    // 5. cada nome vale para tudo o que é parecido. Numa legenda chega a cor, quando só há uma amostra dessa cor
    const same = (a, b) => Math.hypot(a.rgb[0] - b.rgb[0], a.rgb[1] - b.rgb[1], a.rgb[2] - b.rgb[2]) < 45, samples = elements.filter(e => e.gone && e.text?.use === "legend");
    for (const e of elements) if (!e.gone && !e.name) { const like = samples.filter(o => same(o, e)); if (like.length === 1) e.name = like[0].name; }
    for (const e of elements) if (!e.gone && !e.name) { const like = elements.filter(o => o.text && o.name && !(o.hollow && o.text.use === "inside") && alike(o, e)).sort((a, b) => Math.abs(size(a)[0] * size(a)[1] - size(e)[0] * size(e)[1]) - Math.abs(size(b)[0] * size(b)[1] - size(e)[0] * size(e)[1]))[0]; if (like) e.name = like.name; }
    for (const t of free()) if (t.y1 < h * .3 && tall(t) > 0) { t.use = "title"; break; }
  }

  // ---------- respostas ----------
  /** O nome de cada coisa, ou o que ela é quando ninguém lhe deu um. */
  const nameOf = (e, say = (pt, en) => en) => { const she = v => ["line", "free"].includes(e.shape) ? v.replace(/o$/, "a") : v; return e.name || say(`${SHAPES[e.shape][0]} ${she(NAMES[e.color][0])}${e.open ? ` ${she("vazio")}` : ""}`, `${e.open ? "empty " : ""}${NAMES[e.color][1]} ${SHAPES[e.shape][1]}`); };
  const SHAPES = { rect: ["retângulo", "rectangle"], circle: ["círculo", "circle"], triangle: ["triângulo", "triangle"], diamond: ["losango", "diamond"], line: ["linha", "line"], free: ["forma", "shape"] };
  const NAMES = { black: ["preto", "black"], white: ["branco", "white"], grey: ["cinzento", "grey"], red: ["vermelho", "red"], orange: ["laranja", "orange"], yellow: ["amarelo", "yellow"], green: ["verde", "green"], teal: ["turquesa", "teal"], blue: ["azul", "blue"], purple: ["roxo", "purple"], pink: ["rosa", "pink"], brown: ["castanho", "brown"] };
  /** Curto, para uma IA: um grupo por nome, com os sítios em x, y, largura e altura. cols põe-nos em quadrados. */
  function brief(result, { cols = 0, say } = {}) {
    const unit = cols ? result.width / cols : 1, n = v => cols ? Math.round(v / unit * 2) / 2 : Math.round(v), groups = {};
    for (const e of result.elements) { const g = groups[nameOf(e, say)] ??= { is: `${e.hollow ? "hollow " : ""}${e.color} ${e.shape}`, at: [] }; g.at.push([n(e.x), n(e.y), Math.max(cols ? .5 : 1, n(e.w)), Math.max(cols ? .5 : 1, n(e.h))]); }
    const title = result.texts.find(t => t.use === "title"), loose = result.texts.filter(t => t.use === "none").map(t => t.text);
    return { size: [n(result.width), n(result.height)], ...(title && { title: title.text }), things: groups, ...(loose.length && { texts: loose }) };
  }
  /** Um mapa de letras. letters diz a letra de cada nome; o que não tiver letra não entra. solid são as que enchem os quadrados todos. */
  function map(result, letters, { cols = 40, solid = "#=", say } = {}) {
    const unit = result.width / cols, rows = Math.max(1, Math.round(result.height / unit) + 1), grid = Array.from({ length: rows }, () => Array(cols).fill("."));
    const list = result.elements.map(e => [e, letters[nameOf(e, say)]]).filter(([, l]) => l).sort((a, b) => solid.includes(b[1]) - solid.includes(a[1]));
    const sorted = f => list.filter(([, l]) => solid.includes(l)).map(([e]) => f(e)).sort((a, b) => a - b), tops = sorted(e => e.y), ends = sorted(e => e.y + e.h), level = (y, list = tops) => list.find(t => y - t < unit * .4); // uma folha torta não faz degraus no chão
    // Onde começa a primeira linha: o sítio que menos estica o desenho e não põe à mesma altura o que estava em alturas diferentes
    const heights = [...new Set(tops.map(y => level(y) / unit))], cost = by => heights.reduce((sum, h, i) => sum + (h + by - Math.round(h + by)) ** 2 + (i && Math.round(h + by) === Math.round(heights[i - 1] + by) ? 1 : 0), by / 100), by = Array.from({ length: 20 }, (_, i) => i / 20).reduce((best, b) => cost(b) < cost(best) - 1e-9 ? b : best, 0), row = y => clamp(Math.round(level(y) / unit + by), 0, rows - 1);
    for (const [e, l] of list) {
      if (solid.includes(l)) { const x0 = Math.round(e.x / unit), x1 = Math.max(x0 + 1, Math.round((e.x + e.w) / unit)), y0 = row(e.y), y1 = l === "=" ? y0 + 1 : Math.max(y0 + 1, Math.round(level(e.y + e.h, ends) / unit + by)); // de uma prancha só conta a parte de cima
        for (let y = y0; y < Math.min(rows, y1); y++) for (let x = Math.max(0, x0); x < Math.min(cols, x1); x++) grid[y][x] = l; }
      else { let x = clamp(Math.floor((e.x + e.w / 2) / unit), 0, cols - 1), y = clamp(Math.floor((e.y + e.h) / unit - .3 + by), 0, rows - 1);
        const under = list.filter(([s, k]) => solid.includes(k) && s.x <= e.x + e.w / 2 && s.x + s.w >= e.x + e.w / 2 && s.y > e.y + e.h - unit * .5).sort((a, b) => a[0].y - b[0].y)[0]?.[0], gap = under ? (under.y - e.y - e.h) / unit : 9;
        if (gap < 2) y = Math.max(0, row(under.y) - 1 - Math.max(0, Math.round(gap - .15))); // conta-se a partir do que está por baixo
        while (y > 0 && solid.includes(grid[y][x])) y--; grid[y][x] = l; }
    }
    return grid.map(r => r.join(""));
  }
  /** Tira as linhas vazias de baixo, e quase todas as de cima. */
  function trim(rows, above = 4) { const full = r => /[^.]/.test(r), first = rows.findIndex(full); if (first < 0) return rows; let last = rows.length - 1; while (!full(rows[last])) last--; return rows.slice(Math.max(0, first - above), last + 1); }
  return { read, straighten, upright, brief, map, trim, nameOf, colorName, alike, plain, SHAPES, NAMES };
})();
