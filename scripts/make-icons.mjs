// Draws the app icons into public/icons. Run: node scripts/make-icons.mjs
import { chromium } from "@playwright/test";
const art = (scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#0f3f4b"/>
<g transform="translate(256 256) scale(${scale}) translate(-256 -256)"><g transform="rotate(-7 256 250)"><rect x="92" y="78" width="328" height="342" rx="14" fill="#fff"/><rect x="118" y="104" width="276" height="250" fill="#7cc0c1"/>
<circle cx="334" cy="160" r="32" fill="#ffd042"/><path d="M118 354V292l78-92 62 74 46-44 90 100v24Z" fill="#17624a"/><path d="M196 200l-30 36 22-6 12 14 14-22Z" fill="#fff"/></g>
<path d="M330 474c0 0 84-86 84-146a84 84 0 1 0-168 0c0 60 84 146 84 146Z" fill="#d3264a" stroke="#fff" stroke-width="14"/><circle cx="330" cy="328" r="30" fill="#fff"/></g></svg>`;
const browser = await chromium.launch(), page = await browser.newPage();
for (const [name, size, scale] of [["icon-192", 192, 0.96], ["icon-512", 512, 0.96], ["icon-maskable-512", 512, 0.74], ["apple-touch-icon", 180, 0.88]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw}</style>${art(scale)}`);
  await page.screenshot({ path: `public/icons/${name}.png` });
}
await browser.close();
