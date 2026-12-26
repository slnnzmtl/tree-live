// Just enough PNG for the baselines: 8-bit RGB, no interlace, top row first.
import zlib from "node:zlib";

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const paeth = (a, b, c) => { const p = a + b - c, x = Math.abs(p - a), y = Math.abs(p - b), z = Math.abs(p - c); return x <= y && x <= z ? a : y <= z ? b : c; };
const guess = (f, a, b, c) => (f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : paeth(a, b, c));

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(zlib.crc32(body), body.length + 4);
  return out;
}

export function encodePng(rgb, width, height) {
  const row = width * 3, raw = Buffer.alloc((row + 1) * height), tries = [0, 1, 2, 3, 4].map(() => Buffer.alloc(row));
  for (let y = 0; y < height; y++) {
    const at = y * row;
    let best = 0, least = Infinity;
    for (let f = 0; f < 5; f++) {
      let sum = 0;
      for (let i = 0; i < row; i++) {
        const a = i > 2 ? rgb[at + i - 3] : 0, b = y ? rgb[at + i - row] : 0, c = i > 2 && y ? rgb[at + i - row - 3] : 0;
        const v = (rgb[at + i] - guess(f, a, b, c)) & 255;
        tries[f][i] = v; sum += v < 128 ? v : 256 - v;
      }
      if (sum < least) { least = sum; best = f; }
    }
    raw[y * (row + 1)] = best; tries[best].copy(raw, y * (row + 1) + 1);
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([SIGNATURE, chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

export function decodePng(file) {
  if (!file.subarray(0, 8).equals(SIGNATURE)) throw new Error("not a PNG");
  let width, height;
  const data = [];
  for (let p = 8; p < file.length;) {
    const size = file.readUInt32BE(p), type = file.toString("latin1", p + 4, p + 8), body = file.subarray(p + 8, p + 8 + size);
    if (type === "IHDR") {
      width = body.readUInt32BE(0); height = body.readUInt32BE(4);
      if (body[8] !== 8 || body[9] !== 2 || body[12] !== 0) throw new Error("only 8-bit RGB PNG without interlace");
    }
    if (type === "IDAT") data.push(body);
    p += size + 12;
  }
  const raw = zlib.inflateSync(Buffer.concat(data)), row = width * 3, rgb = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (row + 1)], at = y * row;
    for (let i = 0; i < row; i++) {
      const a = i > 2 ? rgb[at + i - 3] : 0, b = y ? rgb[at + i - row] : 0, c = i > 2 && y ? rgb[at + i - row - 3] : 0;
      rgb[at + i] = raw[y * (row + 1) + 1 + i] + guess(f, a, b, c);
    }
  }
  return { rgb, width, height };
}
