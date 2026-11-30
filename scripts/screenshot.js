// Regenerates assets/screenshot.webp (the README image) from demo/theme.html.
// Uses the installed Google Chrome through playwright-core; set CHROME_PATH
// to use another Chromium build.
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const page_url = pathToFileURL(join(root, 'demo/theme.html')).href;
const out = process.argv[2] ?? join(root, 'assets/screenshot.webp');

const browser = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 840, height: 525 }, deviceScaleFactor: 1440 / 840, colorScheme: 'light' });
  await page.goto(page_url, { waitUntil: 'networkidle' });
  for (const frame of page.frames()) await frame.evaluate(() => document.fonts.ready);
  // Guard: the theme sets exactly the five core tokens, nothing else.
  const FIVE = ['--surface', '--text', '--accent', '--text-on-accent', '--font-ui'];
  const set = await page.frames()[1].evaluate(() =>
    [...document.getElementById('five-tokens').sheet.cssRules].flatMap(r => [...r.style]));
  if (set.length !== FIVE.length || !FIVE.every(p => set.includes(p)))
    throw new Error(`demo/panel.html #five-tokens must set exactly ${FIVE.join(', ')}; it sets ${set.join(', ')}`);
  const png = await page.screenshot({ type: 'png' });
  await sharp(png).webp({ quality: 80, effort: 6 }).toFile(out);
  console.log(`wrote ${out}`);
} finally {
  await browser.close();
}
