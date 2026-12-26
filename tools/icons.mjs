// Pure-Node bespoke barbell & calibrated plates icon generator (zero dependencies).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function hex(c) {
  return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
}

function mix(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k)
  ];
}

function roundedBox(x, y, cx, cy, hw, hh, r) {
  const qx = Math.abs(x - cx) - hw + r;
  const qy = Math.abs(y - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

const BG = hex(0x2c4a52);
const SHAFT = hex(0xe8e6de);
const COLLAR = hex(0xc7c3b7);
const RED = hex(0xc8433c);
const BLUE = hex(0x3a73a5);
const GOLD = hex(0xdca92b);

// Minimal symmetric Olympic barbell icon with calibrated Red / Blue / Gold plates.
function sample(u, v) {
  const ax = Math.abs(u - 0.5);
  const ay = Math.abs(v - 0.5);
  const px = ax;
  const py = ay;
  let col = BG;

  // Inner shaft
  if (roundedBox(px, py, 0, 0, 0.41, 0.026, 0.01) <= 0.002) col = SHAFT;
  // Sleeve collar ring
  if (roundedBox(px, py, 0.145, 0, 0.024, 0.068, 0.01) <= 0.002) col = COLLAR;
  // Innermost 25kg red plate
  if (roundedBox(px, py, 0.215, 0, 0.036, 0.235, 0.022) <= 0.002) col = RED;
  // Middle 20kg blue plate
  if (roundedBox(px, py, 0.295, 0, 0.032, 0.195, 0.02) <= 0.002) col = BLUE;
  // Outer 15kg gold plate
  if (roundedBox(px, py, 0.365, 0, 0.025, 0.135, 0.018) <= 0.002) col = GOLD;
  // End sleeve cap
  if (roundedBox(px, py, 0.412, 0, 0.018, 0.044, 0.012) <= 0.002) col = SHAFT;

  // Subtle top highlight for depth without cheap gradients
  const glow = (1 - v) * 0.08;
  return mix(col, [255, 255, 250], glow);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const subs = [0.25, 0.75];
  for (let y = 0; y < n; y++) {
    const rowOffset = y * (n * 3 + 1);
    for (let x = 0; x < n; x++) {
      let r = 0, g = 0, b = 0;
      for (const sy of subs) for (const sx of subs) {
        const s = sample((x + sx) / n, (y + sy) / n);
        r += s[0]; g += s[1]; b += s[2];
      }
      const p = rowOffset + 1 + x * 3;
      data[p] = r >> 2;
      data[p + 1] = g >> 2;
      data[p + 2] = b >> 2;
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated icons/app-{180,192,512}.png');
