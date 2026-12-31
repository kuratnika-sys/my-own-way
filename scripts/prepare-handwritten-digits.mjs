// Convert the user's numeric handwriting sheet into a local, digits-only font.
// Usage: node scripts/prepare-handwritten-digits.mjs "path/to/Frame 4.png"
import fs from 'node:fs';
import { PNG } from 'pngjs';
import opentype from 'opentype.js';

if (!process.argv[2]) throw new Error('Pass the original Frame 4.png handwriting sheet.');
const source = PNG.sync.read(fs.readFileSync(process.argv[2]));
if (source.width !== 1984 || source.height !== 2806) throw new Error('Unexpected sheet dimensions.');
const glyphs = [new opentype.Glyph({ name: '.notdef', advanceWidth: 600, path: new opentype.Path() }),
  new opentype.Glyph({ name: 'space', unicode: 32, advanceWidth: 250, path: new opentype.Path() })];

for (let digit = 0; digit < 10; digit++) {
  const column = digit < 6 ? digit : digit - 6;
  const top = digit < 6 ? 656 : 977;
  const left = 264 + column * 255;
  const height = digit < 6 ? 156 : 154;
  const baseline = digit < 6 ? 813 : 1135;
  const width = 181;
  const pixels = new Set();
  let minX = width, maxX = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const index = ((top + y) * source.width + left + x) * 4;
    if (source.data[index] < 100 && source.data[index + 1] < 100 && source.data[index + 2] < 100) {
      pixels.add(`${x},${y}`); minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    }
  }
  const edges = [];
  const outgoing = new Map();
  const add = (x, y, nx, ny, direction) => {
    const edge = { x, y, nx, ny, direction, used: false };
    edges.push(edge);
    const key = `${x},${y}`;
    if (!outgoing.has(key)) outgoing.set(key, []);
    outgoing.get(key).push(edge);
  };
  for (const point of pixels) {
    const [x, y] = point.split(',').map(Number);
    if (!pixels.has(`${x},${y - 1}`)) add(x, y, x + 1, y, 0);
    if (!pixels.has(`${x + 1},${y}`)) add(x + 1, y, x + 1, y + 1, 1);
    if (!pixels.has(`${x},${y + 1}`)) add(x + 1, y + 1, x, y + 1, 2);
    if (!pixels.has(`${x - 1},${y}`)) add(x, y + 1, x, y, 3);
  }
  const path = new opentype.Path();
  const scale = 6;
  const fontPoint = ([x, y]) => [Math.round((x - minX) * scale + 35), Math.round((baseline - top - y) * scale)];
  for (const first of edges) {
    if (first.used) continue;
    let edge = first;
    const loop = [];
    do {
      loop.push([edge.x, edge.y]); edge.used = true;
      if (edge.nx === first.x && edge.ny === first.y) break;
      const options = (outgoing.get(`${edge.nx},${edge.ny}`) || []).filter(candidate => !candidate.used);
      const priority = [1, 0, 3, 2];
      options.sort((a, b) => priority.indexOf((a.direction - edge.direction + 4) % 4) - priority.indexOf((b.direction - edge.direction + 4) % 4));
      if (!options.length) throw new Error(`Open outline in digit ${digit}`);
      edge = options[0];
    } while (true);
    const corners = loop.filter((point, i) => {
      const prev = loop[(i + loop.length - 1) % loop.length], next = loop[(i + 1) % loop.length];
      return (point[0] - prev[0]) * (next[1] - point[1]) !== (point[1] - prev[1]) * (next[0] - point[0]);
    });
    path.moveTo(...fontPoint(corners[0]));
    corners.slice(1).forEach(point => path.lineTo(...fontPoint(point)));
    path.close();
  }
  glyphs.push(new opentype.Glyph({ name: `digit${digit}`, unicode: 48 + digit, advanceWidth: (maxX - minX + 1) * scale + 100, path }));
}
const font = new opentype.Font({ familyName: 'My Own Way Digits', styleName: 'Regular', unitsPerEm: 1000, ascender: 900, descender: -100, glyphs });
const output = new URL('../public/fonts/MyOwnWayDigits.otf', import.meta.url);
fs.writeFileSync(output, Buffer.from(font.toArrayBuffer()));
console.log('Created MyOwnWayDigits.otf with all 10 handwritten numerals.');
