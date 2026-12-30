// Abre um PNG ou um JPG sem instalar nada: { width, height, data } em RGBA. O PNG lê-se aqui, o JPG com cli/jpeg.cjs (jpeg-js, BSD e Apache 2.0).
import { createRequire } from "node:module";
import { inflateSync } from "node:zlib";

function png(b) {
  let at = 8, info, table, clear; const parts = [];
  while (at < b.length) { const size = b.readUInt32BE(at), kind = b.toString("latin1", at + 4, at + 8), body = b.subarray(at + 8, at + 8 + size); if (kind === "IHDR") info = { w: body.readUInt32BE(0), h: body.readUInt32BE(4), bits: body[8], type: body[9], lace: body[12] }; if (kind === "PLTE") table = body; if (kind === "tRNS") clear = body; if (kind === "IDAT") parts.push(body); at += 12 + size; }
  if (info.lace || info.w * info.h > 6e7) throw new Error("png");
  const { w, h, bits, type } = info, channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type], unit = Math.max(1, channels * bits / 8), line = Math.ceil(w * channels * bits / 8), raw = inflateSync(Buffer.concat(parts)), data = new Uint8ClampedArray(w * h * 4); let before = Buffer.alloc(line), o = 0;
  for (let y = 0; y < h; y++) {
    const start = y * (line + 1), filter = raw[start], row = raw.subarray(start + 1, start + 1 + line);
    if (filter) for (let i = 0; i < line; i++) { const a = i >= unit ? row[i - unit] : 0, u = before[i], c = i >= unit ? before[i - unit] : 0; let add = 0; if (filter === 1) add = a; else if (filter === 2) add = u; else if (filter === 3) add = a + u >> 1; else { const p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? u : c; } row[i] = row[i] + add & 255; }
    before = row; const read = n => bits === 8 ? row[n] : bits === 16 ? row[n * 2] : row[n * bits >> 3] >> 8 - bits - (n * bits & 7) & (1 << bits) - 1;
    for (let x = 0; x < w; x++) { const n = x * channels, v = read(n);
      if (type === 3) { data[o++] = table[v * 3]; data[o++] = table[v * 3 + 1]; data[o++] = table[v * 3 + 2]; data[o++] = clear?.[v] ?? 255; }
      else if (channels < 3) { const g = bits < 8 ? v * 255 / ((1 << bits) - 1) : v; data[o++] = g; data[o++] = g; data[o++] = g; data[o++] = channels === 2 ? read(n + 1) : 255; }
      else { data[o++] = v; data[o++] = read(n + 1); data[o++] = read(n + 2); data[o++] = channels === 4 ? read(n + 3) : 255; } }
  }
  return { width: w, height: h, data };
}
/** Um telemóvel guarda a fotografia deitada e só escreve ao lado para que lado se vira (EXIF, 1 a 8). */
function turned(b) {
  try {
    for (let at = 2; b[at] === 0xff && b[at + 1] !== 0xda; at += 2 + b.readUInt16BE(at + 2)) {
      if (b[at + 1] !== 0xe1 || b.toString("latin1", at + 4, at + 8) !== "Exif") continue;
      const t = at + 10, little = b.toString("latin1", t, t + 2) === "II", two = o => little ? b.readUInt16LE(o) : b.readUInt16BE(o), four = o => little ? b.readUInt32LE(o) : b.readUInt32BE(o), dir = t + four(t + 4);
      for (let i = 0; i < two(dir); i++) if (two(dir + 2 + i * 12) === 0x112) return two(dir + 10 + i * 12);
    }
  } catch { /* sem indicação que se perceba, fica como está */ }
  return 1;
}
function upright({ width: w, height: h, data }, way) {
  if (!(way > 1 && way < 9)) return { width: w, height: h, data };
  const side = way > 4, W = side ? h : w, H = side ? w : h, from = new Uint32Array(data.buffer, data.byteOffset, w * h), to = new Uint32Array(w * h);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [u, v] = { 2: [w - 1 - x, y], 3: [w - 1 - x, h - 1 - y], 4: [x, h - 1 - y], 5: [y, x], 6: [y, h - 1 - x], 7: [w - 1 - y, h - 1 - x], 8: [w - 1 - y, x] }[way]; to[y * W + x] = from[v * w + u]; }
  return { width: W, height: H, data: new Uint8ClampedArray(to.buffer) };
}
export function picture(b) {
  if (b.length > 8 && b.readUInt32BE(0) === 0x89504e47) return png(b);
  if (b.length > 8 && b.readUInt16BE(0) === 0xffd8) return upright(createRequire(import.meta.url)("./jpeg.cjs")(b, { maxMemoryUsageInMB: 2048, maxResolutionInMP: 200 }), turned(b));
  throw new Error("PNG, JPG");
}
