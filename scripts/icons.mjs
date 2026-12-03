// Gera ícones SVG (cor e monocromático) e PNG 192/512 (+ maskable) para os dois apps.
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

const LIME = '#B9F56A';
const DARK = '#101815';
const glyph = {
  calistrack: '<rect x="5" y="8" width="5" height="16" rx="2"/><rect x="22" y="8" width="5" height="16" rx="2"/><path d="M10 16h12"/>',
  linguatrack: '<path transform="translate(4 4)" d="M5 8l6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6"/>',
  nutristock: '<rect x="9" y="5" width="14" height="22" rx="3"/><path d="M9 13h14M13 17v4"/>',
};
const svg = (app, { mono = false, maskable = false } = {}) => {
  const inner = maskable
    ? `<rect width="32" height="32" fill="${LIME}"/><g transform="translate(6.4 6.4) scale(0.6)">`
    : `<rect width="32" height="32" rx="9" fill="${mono ? 'none' : LIME}" ${mono ? 'stroke="currentColor" stroke-width="2"' : ''}/><g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${inner}<g fill="none" stroke="${mono ? 'currentColor' : DARK}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${glyph[app]}</g></g></svg>`;
};

for (const app of Object.keys(glyph)) {
  const dir = `apps/${app}/public`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/icon.svg`, svg(app));
  writeFileSync(`${dir}/icon-mono.svg`, svg(app, { mono: true }));
  for (const size of [192, 512]) {
    await sharp(Buffer.from(svg(app)), { density: 72 * (size / 32) }).resize(size, size).png().toFile(`${dir}/icon-${size}.png`);
  }
  await sharp(Buffer.from(svg(app, { maskable: true })), { density: 72 * 16 }).resize(512, 512).png().toFile(`${dir}/icon-maskable-512.png`);
}
console.log('ícones gerados');
