// Escreve um PNG a partir de pontos RGBA, sem instalar nada.
import { deflateSync } from "node:zlib";
const TABLE = Int32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
const crc = b => { let c = -1; for (const v of b) c = TABLE[(c ^ v) & 255] ^ c >>> 8; return ~c >>> 0; };
const part = (kind, body) => { const out = Buffer.alloc(body.length + 12); out.writeUInt32BE(body.length); out.write(kind, 4, "latin1"); body.copy(out, 8); out.writeUInt32BE(crc(out.subarray(4, body.length + 8)), body.length + 8); return out; };
export function png({ w, h, data }) {
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8); const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(data.buffer, data.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", head), part("IDAT", deflateSync(raw, { level: 9 })), part("IEND", Buffer.alloc(0))]);
}
