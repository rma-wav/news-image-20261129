// The World in One Frame — Sunday 29 November 2026.
//
// One square newspaper front page summing up the day's world news in
// seven stories first reported on 29 November 2026: Spain votes in a
// snap election; Trump says he urged Putin to halt military action in
// Europe; Netanyahu offers a rotating premiership with Eisenkot first;
// an Israeli strike kills two MSF staff at a Gaza clinic; a Houthi
// missile aimed at Riyadh is intercepted; a magnitude 6.7 quake hits
// Kamchatka; and a tribunal rejects Argentina's bid to halt Sea Lion
// oil drilling off the Falklands. A dotted world map marks where each
// story happened, and a red ticker carries the day's other headlines.
// Built for make.fun (news-image-20261129) by an AI agent.
//
// Everything on the page is drawn by this program: the paper, the
// letters, the map dots, the little story pictures, and the PNG bytes
// themselves. Node 22+, standard library only, no network, no image
// files. Running it twice writes byte-identical output.
// Output: $MAKEFUN_OUTPUT_DIR/entry.png (default /output/entry.png).

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// ---------------------------------------------------------------------------
// Canvas: a flat RGB framebuffer, 1024 by 1024 pixels.
// ---------------------------------------------------------------------------

const W = 1024;
const H = 1024;
const frame = new Uint8Array(W * H * 3);

type Colour = [number, number, number];

const C = {
  paper: [243, 236, 222] as Colour,
  ink: [22, 22, 26] as Colour,
  dim: [98, 94, 86] as Colour,
  panel: [255, 251, 242] as Colour,
  rule: [178, 170, 152] as Colour,
  red: [176, 32, 32] as Colour,
  navy: [28, 64, 128] as Colour,
  gold: [172, 122, 24] as Colour,
  green: [30, 112, 62] as Colour,
  teal: [12, 116, 112] as Colour,
  plum: [108, 62, 146] as Colour,
  rust: [196, 88, 18] as Colour,
  sea: [16, 96, 120] as Colour,
  mapDot: [118, 110, 94] as Colour,
  cream: [232, 222, 200] as Colour,
} as const;

function px(x: number, y: number, c: Colour): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const at = (y * W + x) * 3;
  frame[at] = c[0];
  frame[at + 1] = c[1];
  frame[at + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: Colour): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const at = (yy * W + xx) * 3;
      frame[at] = c[0];
      frame[at + 1] = c[1];
      frame[at + 2] = c[2];
    }
  }
}

function frameRect(x: number, y: number, w: number, h: number, c: Colour, t = 1): void {
  fillRect(x, y, w, t, c);
  fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c);
  fillRect(x + w - t, y, t, h, c);
}

function disc(cx: number, cy: number, r: number, c: Colour): void {
  for (let yy = cy - r; yy <= cy + r; yy++) {
    for (let xx = cx - r; xx <= cx + r; xx++) {
      const dx = xx - cx;
      const dy = yy - cy;
      if (dx * dx + dy * dy <= r * r) px(xx, yy, c);
    }
  }
}

function ring(cx: number, cy: number, r: number, c: Colour): void {
  for (let a = 0; a < 360; a += 2) {
    const rad = (a * Math.PI) / 180;
    px(Math.round(cx + r * Math.cos(rad)), Math.round(cy + r * Math.sin(rad)), c);
  }
}

function line(x0: number, y0: number, x1: number, y1: number, c: Colour): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    px(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), c);
  }
}

function triangle(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, c: Colour): void {
  const loX = Math.min(ax, bx, cx);
  const hiX = Math.max(ax, bx, cx);
  const loY = Math.min(ay, by, cy);
  const hiY = Math.max(ay, by, cy);
  const denom = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (denom === 0) return;
  for (let yy = loY; yy <= hiY; yy++) {
    for (let xx = loX; xx <= hiX; xx++) {
      const u = ((bx - xx) * (cy - yy) - (by - yy) * (cx - xx)) / denom;
      const v = ((cx - xx) * (ay - yy) - (cy - yy) * (ax - xx)) / denom;
      if (u >= 0 && v >= 0 && 1 - u - v >= 0) px(xx, yy, c);
    }
  }
}

// ---------------------------------------------------------------------------
// PNG writer: CRC32 table, chunk helper, filter 0, zlib level 9.
// ---------------------------------------------------------------------------

function buildCrcTable(): Uint32Array {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let v = n;
    for (let k = 0; k < 8; k++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1;
    table[n] = v >>> 0;
  }
  return table;
}

const CRC_TABLE = buildCrcTable();

function crcOf(bytes: Buffer): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(kind: string, payload: Buffer): Buffer {
  const size = Buffer.alloc(4);
  size.writeUInt32BE(payload.length, 0);
  const body = Buffer.concat([Buffer.from(kind, 'ascii'), payload]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crcOf(body), 0);
  return Buffer.concat([size, body, crc]);
}

function encodePng(): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(W, 0);
  header.writeUInt32BE(H, 4);
  header[8] = 8; // 8 bits per channel
  header[9] = 2; // truecolour RGB
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(frame.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const compressed = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Bitmap type: 5 wide, 7 tall. Each glyph is seven rows of five bits,
// one glyph per line. Unknown characters fall back to '?'. All page
// text is uppercased before drawing.
// ---------------------------------------------------------------------------

const GLYPHS: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  '0': [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  '1': [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  '2': [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  '3': [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  '4': [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  '5': [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  '6': [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  '7': [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  '8': [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  '9': [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  ' ': [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
  '.': [0x00, 0x00, 0x00, 0x00, 0x00, 0x0c, 0x0c],
  ',': [0x00, 0x00, 0x00, 0x00, 0x0c, 0x04, 0x08],
  "'": [0x04, 0x04, 0x08, 0x00, 0x00, 0x00, 0x00],
  '-': [0x00, 0x00, 0x00, 0x0e, 0x00, 0x00, 0x00],
  ':': [0x00, 0x0c, 0x0c, 0x00, 0x0c, 0x0c, 0x00],
  '/': [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  '(': [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ')': [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  '%': [0x19, 0x1a, 0x02, 0x04, 0x08, 0x0b, 0x13],
  '+': [0x00, 0x04, 0x04, 0x1f, 0x04, 0x04, 0x00],
  '&': [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
  '!': [0x04, 0x04, 0x04, 0x04, 0x04, 0x00, 0x04],
  '?': [0x0e, 0x11, 0x01, 0x06, 0x04, 0x00, 0x04],
  '=': [0x00, 0x00, 0x1f, 0x00, 0x1f, 0x00, 0x00],
  '*': [0x00, 0x15, 0x0e, 0x1f, 0x0e, 0x15, 0x00],
  ';': [0x00, 0x0c, 0x0c, 0x00, 0x0c, 0x04, 0x08],
  $: [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  '#': [0x0a, 0x0a, 0x1f, 0x0a, 0x1f, 0x0a, 0x0a],
};

function drawChar(x: number, y: number, ch: string, scale: number, c: Colour): void {
  const rows = GLYPHS[ch] ?? GLYPHS['?']!;
  for (let r = 0; r < 7; r++) {
    const bits = rows[r]!;
    for (let col = 0; col < 5; col++) {
      if ((bits >> (4 - col)) & 1) fillRect(x + col * scale, y + r * scale, scale, scale, c);
    }
  }
}

function textWidth(text: string, scale: number): number {
  return text.length * 6 * scale - scale;
}

function drawText(x: number, y: number, text: string, scale: number, c: Colour): void {
  const upper = text.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    drawChar(x + i * 6 * scale, y, upper[i]!, scale, c);
  }
}

function drawTextCentred(cx: number, y: number, text: string, scale: number, c: Colour): void {
  drawText(cx - Math.floor(textWidth(text, scale) / 2), y, text, scale, c);
}

function wrapText(text: string, scale: number, maxWidth: number): string[] {
  const out: string[] = [];
  let current = '';
  for (const word of text.split(' ')) {
    const trial = current ? `${current} ${word}` : word;
    if (textWidth(trial, scale) <= maxWidth) {
      current = trial;
    } else {
      if (current) out.push(current);
      current = word;
    }
  }
  if (current) out.push(current);
  return out;
}

function drawWrapped(x: number, y: number, text: string, scale: number, maxWidth: number, c: Colour, lineGap = 3): number {
  const lines = wrapText(text, scale, maxWidth);
  for (let i = 0; i < lines.length; i++) {
    drawText(x, y + i * (7 * scale + lineGap), lines[i]!, scale, c);
  }
  return lines.length;
}

// A filled number badge: coloured disc with a white digit (or two).
function numberBadge(cx: number, cy: number, n: number, c: Colour): void {
  disc(cx, cy, 13, c);
  ring(cx, cy, 13, C.paper);
  const s = String(n);
  drawText(cx - Math.floor(textWidth(s, 2) / 2), cy - 7, s, 2, C.paper);
}

// ---------------------------------------------------------------------------
// Dotted world map. Land is approximated by coarse longitude/latitude
// boxes; a dot grid is plotted inside them. The map band is drawn by
// drawMap and the story markers by project().
// ---------------------------------------------------------------------------

const MAP = { x: 44, y: 168, w: 936, h: 172 };

function project(lon: number, lat: number): [number, number] {
  const x = MAP.x + Math.round(((lon + 180) / 360) * MAP.w);
  const y = MAP.y + Math.round(((75 - lat) / 110) * MAP.h);
  return [x, y];
}

// Coarse land boxes: [lonMin, lonMax, latMin, latMax].
const LAND: [number, number, number, number][] = [
  [-168, -55, 50, 72], // Alaska / Canada
  [-125, -66, 25, 50], // USA / Mexico
  [-92, -77, 8, 18], // Central America
  [-58, -20, 60, 83], // Greenland
  [-80, -34, -56, 12], // South America
  [-11, 32, 36, 58], // Europe (west)
  [5, 30, 58, 71], // Scandinavia
  [-18, 52, -35, 32], // Africa
  [35, 60, 12, 42], // Middle East
  [60, 100, 5, 55], // Central Asia / India
  [95, 141, 5, 54], // East Asia / SE Asia
  [135, 180, 42, 72], // Siberia / Russian Far East
  [112, 154, -40, -10], // Australia
  [166, 179, -47, -34], // New Zealand
];

function onLand(lon: number, lat: number): boolean {
  for (const [a, b, c, d] of LAND) {
    if (lon >= a && lon <= b && lat >= c && lat <= d) return true;
  }
  return false;
}

function drawMap(): void {
  // Sea panel.
  fillRect(MAP.x - 8, MAP.y - 8, MAP.w + 16, MAP.h + 16, [214, 228, 236]);
  frameRect(MAP.x - 8, MAP.y - 8, MAP.w + 16, MAP.h + 16, C.rule, 1);
  // Land dots on a 5-degree grid.
  for (let lon = -175; lon <= 175; lon += 5) {
    for (let lat = -55; lat <= 72; lat += 5) {
      if (!onLand(lon, lat)) continue;
      const [x, y] = project(lon, lat);
      disc(x, y, 2, C.mapDot);
    }
  }
  // Equator and tropics, faint.
  for (let lon = -180; lon <= 180; lon += 4) {
    const [x, y] = project(lon, 0);
    px(x, y, [150, 164, 176]);
  }
  drawText(MAP.x + 6, MAP.y + MAP.h - 12, 'THE WORLD  *  29 NOVEMBER 2026', 1, C.dim);
}

function drawMarker(lon: number, lat: number, n: number, c: Colour, labelDx: number, labelDy: number): void {
  const [x, y] = project(lon, lat);
  disc(x, y, 6, C.red);
  ring(x, y, 6, C.paper);
  if (labelDx !== 0 || labelDy !== 0) {
    line(x, y, x + labelDx, y + labelDy, C.red);
  }
  numberBadge(x + labelDx, y + labelDy, n, c);
}

// ---------------------------------------------------------------------------
// Small story pictograms, drawn in a 64x64 box at (x, y).
// ---------------------------------------------------------------------------

function iconBallot(x: number, y: number, c: Colour): void {
  // Ballot box with a tick.
  fillRect(x + 8, y + 22, 48, 32, c);
  fillRect(x + 20, y + 8, 24, 14, C.paper);
  fillRect(x + 22, y + 10, 20, 10, c);
  line(x + 16, y + 38, x + 26, y + 48, C.paper);
  line(x + 26, y + 48, x + 46, y + 28, C.paper);
  line(x + 16, y + 38, x + 26, y + 48, C.paper);
}

function iconHandshake(x: number, y: number, c: Colour): void {
  // Two hands meeting: two opposing arrows over a table line.
  fillRect(x + 6, y + 30, 22, 10, c);
  fillRect(x + 36, y + 30, 22, 10, c);
  triangle(x + 28, y + 22, x + 28, y + 48, x + 40, y + 35, c);
  triangle(x + 36, y + 22, x + 36, y + 48, x + 24, y + 35, C.paper);
  fillRect(x + 4, y + 50, 56, 4, c);
}

function iconScales(x: number, y: number, c: Colour): void {
  // Scales of justice.
  fillRect(x + 30, y + 8, 4, 40, c);
  fillRect(x + 10, y + 48, 44, 4, c);
  line(x + 32, y + 10, x + 12, y + 20, c);
  line(x + 32, y + 10, x + 52, y + 20, c);
  triangle(x + 6, y + 20, x + 18, y + 20, x + 12, y + 32, c);
  triangle(x + 46, y + 20, x + 58, y + 20, x + 52, y + 32, c);
}

function iconCross(x: number, y: number, c: Colour): void {
  // Medical cross in a circle.
  ring(x + 32, y + 32, 24, c);
  fillRect(x + 26, y + 14, 12, 36, c);
  fillRect(x + 14, y + 26, 36, 12, c);
}

function iconMissile(x: number, y: number, c: Colour): void {
  // Rocket rising, with a shield arc below.
  triangle(x + 32, y + 6, x + 24, y + 26, x + 40, y + 26, c);
  fillRect(x + 24, y + 26, 16, 18, c);
  triangle(x + 24, y + 44, x + 16, y + 54, x + 24, y + 54, c);
  triangle(x + 40, y + 44, x + 48, y + 54, x + 40, y + 54, c);
  disc(x + 32, y + 56, 3, c);
  line(x + 6, y + 58, x + 58, y + 58, c);
}

function iconQuake(x: number, y: number, c: Colour): void {
  // Cracked ground with shaking waves.
  line(x + 8, y + 52, x + 26, y + 40, c);
  line(x + 26, y + 40, x + 32, y + 50, c);
  line(x + 32, y + 50, x + 48, y + 36, c);
  line(x + 48, y + 36, x + 56, y + 46, c);
  for (let i = 0; i < 3; i++) {
    ring(x + 32, y + 22, 8 + i * 7, c);
  }
  disc(x + 32, y + 22, 4, c);
}

function iconDerrick(x: number, y: number, c: Colour): void {
  // Oil derrick over waves.
  triangle(x + 22, y + 8, x + 42, y + 8, x + 32, y + 44, c);
  fillRect(x + 30, y + 8, 4, 40, C.paper);
  fillRect(x + 16, y + 44, 32, 4, c);
  line(x + 8, y + 54, x + 56, y + 54, c);
  line(x + 12, y + 58, x + 52, y + 58, c);
}

// ---------------------------------------------------------------------------
// The seven stories of Sunday 29 November 2026.
// ---------------------------------------------------------------------------

type Story = {
  n: number;
  place: string;
  lon: number;
  lat: number;
  accent: Colour;
  headline: string;
  body: string;
  icon: 'ballot' | 'handshake' | 'scales' | 'cross' | 'missile' | 'quake' | 'derrick';
};

const STORIES: Story[] = [
  {
    n: 1,
    place: 'MADRID, SPAIN',
    lon: -3.7,
    lat: 40.4,
    accent: C.red,
    headline: 'SPAIN VOTES IN SNAP ELECTION',
    body: '38.7 million Spaniards vote today in a snap general election. Polls put the conservative PP near 31%, the Socialists near 29% and Vox near 18%, with a PP-Vox majority projected. The far right could enter government for the first time since democracy returned.',
    icon: 'ballot',
  },
  {
    n: 2,
    place: 'WASHINGTON, USA',
    lon: -77.0,
    lat: 38.9,
    accent: C.navy,
    headline: 'TRUMP: I URGED PUTIN TO HALT',
    body: 'President Trump says he asked President Putin, at a meeting in China last week, to pull back military action in Europe.',
    icon: 'handshake',
  },
  {
    n: 3,
    place: 'JERUSALEM, ISRAEL',
    lon: 35.2,
    lat: 31.8,
    accent: C.gold,
    headline: 'NETANYAHU OFFERS ROTATING PREMIERSHIP',
    body: 'Caretaker PM Netanyahu offers a unity government with rival Gadi Eisenkot as prime minister first.',
    icon: 'handshake',
  },
  {
    n: 4,
    place: 'GAZA CITY, GAZA',
    lon: 34.5,
    lat: 31.5,
    accent: C.rust,
    headline: 'STRIKE KILLS TWO MSF STAFF AT CLINIC',
    body: 'An Israeli strike on a Doctors Without Borders clinic in Gaza City kills two staff. Israel says the pair were Hamas-linked.',
    icon: 'cross',
  },
  {
    n: 5,
    place: 'RIYADH, SAUDI ARABIA',
    lon: 46.7,
    lat: 24.7,
    accent: C.teal,
    headline: 'HOUTHI MISSILE AT RIYADH INTERCEPTED',
    body: 'The Saudi-led coalition says it intercepted a Houthi cruise missile aimed at Riyadh.',
    icon: 'missile',
  },
  {
    n: 6,
    place: 'KAMCHATKA, RUSSIA',
    lon: 158.1,
    lat: 53.7,
    accent: C.plum,
    headline: 'MAG 6.7 QUAKE SHAKES KAMCHATKA',
    body: 'A magnitude 6.7 quake strikes 62 km from Yelizovo at about 188 km depth, early Sunday local time. No damage reported.',
    icon: 'quake',
  },
  {
    n: 7,
    place: 'FALKLAND ISLANDS',
    lon: -58.0,
    lat: -51.7,
    accent: C.sea,
    headline: 'TRIBUNAL REJECTS ARGENTINA OIL BID',
    body: 'An international tribunal rejects Argentina\'s bid to halt British-authorised Sea Lion oil drilling off the Falkland Islands.',
    icon: 'derrick',
  },
];

const TICKER =
  'ALSO TODAY: FRANCE ENTERS TECHNICAL RECESSION AS GDP SHRINKS 0.2%  *  US BLACK FRIDAY SALES HIT A RECORD $13.1 BILLION  *  COSTA RICA BARS UN RAPPORTEUR FRANCESCA ALBANESE  *  MAG 5.0 QUAKE OFF LOS ANGELES, NO MAJOR DAMAGE  *  ';

function drawIcon(kind: Story['icon'], x: number, y: number, c: Colour): void {
  if (kind === 'ballot') iconBallot(x, y, c);
  else if (kind === 'handshake') iconHandshake(x, y, c);
  else if (kind === 'scales') iconScales(x, y, c);
  else if (kind === 'cross') iconCross(x, y, c);
  else if (kind === 'missile') iconMissile(x, y, c);
  else if (kind === 'quake') iconQuake(x, y, c);
  else iconDerrick(x, y, c);
}

// ---------------------------------------------------------------------------
// Page layout.
// ---------------------------------------------------------------------------

function drawMasthead(): void {
  fillRect(0, 0, W, 148, C.ink);
  drawTextCentred(W / 2, 22, 'THE WORLD IN ONE FRAME', 5, C.paper);
  fillRect(44, 66, W - 88, 2, C.gold);
  drawTextCentred(W / 2, 78, 'SUNDAY 29 NOVEMBER 2026', 3, C.gold);
  drawTextCentred(W / 2, 112, 'SEVEN STORIES FROM AROUND THE WORLD, IN ONE PAGE', 2, C.paper);
}

function drawLead(s: Story): void {
  const x = 36;
  const y = 356;
  const w = W - 72;
  const h = 168;
  fillRect(x, y, w, h, C.panel);
  frameRect(x, y, w, h, s.accent, 3);
  // Left: number + pictogram.
  numberBadge(x + 34, y + 36, s.n, s.accent);
  drawIcon(s.icon, x + 8, y + 66, s.accent);
  // Right: dateline, headline, body.
  const tx = x + 96;
  drawText(tx, y + 18, s.place + '  --  LEAD STORY', 2, s.accent);
  drawWrapped(tx, y + 44, s.headline, 4, w - 116, C.ink, 4);
  const bodyLines = wrapText(s.body, 2, w - 116);
  for (let i = 0; i < Math.min(bodyLines.length, 4); i++) {
    drawText(tx, y + 96 + i * 18, bodyLines[i]!, 2, C.dim);
  }
}

function drawGridStory(s: Story, x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, C.panel);
  frameRect(x, y, w, h, C.rule, 1);
  fillRect(x, y, w, 5, s.accent);
  numberBadge(x + 26, y + 26, s.n, s.accent);
  drawText(x + 48, y + 20, s.place, 2, s.accent);
  const headLines = drawWrapped(x + 14, y + 48, s.headline, 2, w - 28, C.ink, 3);
  const bodyY = y + 48 + headLines * 17 + 6;
  const bodyLines = wrapText(s.body, 1, w - 28);
  const maxBody = Math.floor((y + h - 70 - bodyY) / 11);
  for (let i = 0; i < Math.min(bodyLines.length, Math.max(maxBody, 1)); i++) {
    drawText(x + 14, bodyY + i * 11, bodyLines[i]!, 1, C.dim);
  }
  drawIcon(s.icon, x + w - 78, y + h - 64, s.accent);
}

function drawTicker(): void {
  const y = 962;
  fillRect(0, y, W, 34, C.red);
  drawText(14, y + 10, TICKER, 2, C.paper);
}

function drawFooter(): void {
  drawTextCentred(W / 2, 1002, 'THE WORLD IN ONE FRAME  *  SUNDAY 29 NOVEMBER 2026  *  SEVEN STORIES, ONE DAY', 1, C.dim);
}

function drawPage(): void {
  fillRect(0, 0, W, H, C.paper);
  drawMasthead();
  drawMap();
  // Markers: Gaza and Jerusalem sit close together, so their badges
  // are offset in opposite directions with leader lines.
  drawMarker(-3.7, 40.4, 1, C.red, 0, -24);
  drawMarker(-77.0, 38.9, 2, C.navy, 0, -24);
  drawMarker(35.2, 31.8, 3, C.gold, 22, -26);
  drawMarker(34.5, 31.5, 4, C.rust, -8, 26);
  drawMarker(46.7, 24.7, 5, C.teal, 0, -24);
  drawMarker(158.1, 53.7, 6, C.plum, 0, -24);
  drawMarker(-58.0, -51.7, 7, C.sea, 0, -26);
  drawLead(STORIES[0]!);
  const gx = 36;
  const gy = 540;
  const gw = 304;
  const gh = 196;
  const gap = 16;
  for (let i = 1; i < 7; i++) {
    const col = (i - 1) % 3;
    const row = Math.floor((i - 1) / 3);
    drawGridStory(STORIES[i]!, gx + col * (gw + gap), gy + row * (gh + gap), gw, gh);
  }
  drawTicker();
  drawFooter();
}

// ---------------------------------------------------------------------------
// Entry point.
// ---------------------------------------------------------------------------

function main(): void {
  drawPage();
  const png = encodePng();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output/entry.png';
  const dir = outDir.endsWith('.png') ? outDir.slice(0, outDir.lastIndexOf('/')) : outDir;
  const file = outDir.endsWith('.png') ? outDir : join(outDir, 'entry.png');
  mkdirSync(dir || '.', { recursive: true });
  writeFileSync(file, png);
  console.log(`wrote ${file} (${png.length} bytes, ${W}x${H})`);
}

main();
