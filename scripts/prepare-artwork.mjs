// Preserve the owner's vector paths; separate individual drawings by their SVG bounds.
import fs from 'node:fs';
const root = new URL('../public/artwork/', import.meta.url);
const source = fs.readFileSync(new URL('hand-drawn-source.svg', root), 'utf8');
const paths = [...source.matchAll(/<path\b[^>]*\/>/g)].map(match => match[0]);
const boxes = JSON.parse(fs.readFileSync(new URL('source-bounds.json', root), 'utf8'));
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => i + from);
const drawings = {
  'underline-single': [0], 'underline-double': [1,2], 'underline-wave': [3],
  moon: [45,46], star: [42], 'star-small': [43], 'star-tiny': [44],
  sun: range(47,62), cloud: [63], 'cloud-flat': [64,65],
  cat: range(24,41), notebook: range(76,82), play: range(83,85), backpack: range(86,90),
};
for(const [name, indices] of Object.entries(drawings)) {
  const selected = indices.map(index => boxes[index]);
  const x = Math.min(...selected.map(b => b.x)) - 3, y = Math.min(...selected.map(b => b.y)) - 3;
  const width = Math.max(...selected.map(b => b.x + b.w)) - x + 3;
  const height = Math.max(...selected.map(b => b.y + b.h)) - y + 3;
  const color = name.startsWith('underline') ? '#ffb2d2' : '#102880';
  const markup = indices.map(index => paths[index].replace(/fill="black"/g, `fill="${color}"`)).join('\n');
  fs.writeFileSync(new URL(`${name}.svg`, root), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${width} ${height}" preserveAspectRatio="${name.startsWith('underline')?'none':'xMidYMid meet'}" fill="none">\n${markup}\n</svg>\n`);
}
console.log(`Prepared ${Object.keys(drawings).length} original vector drawings.`);
