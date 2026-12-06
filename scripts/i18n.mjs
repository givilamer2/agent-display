import { readFile } from 'node:fs/promises';

const MAP_PATH = new URL('../src/i18n-zh-en.json', import.meta.url);
let cached = null;

async function loadMap() {
  if (!cached) {
    const raw = await readFile(MAP_PATH, 'utf8');
    const map = JSON.parse(raw);
    cached = Object.entries(map).sort((a, b) => b[0].length - a[0].length);
  }
  return cached;
}

/**
 * Replace the upstream Chinese UI copy with the board's English voice.
 *
 * The upstream page is vendored as a single HTML file, so the translation is
 * applied last, after the live themes and adapters have been injected. Entries
 * are replaced longest-first so a short fragment cannot split a longer phrase.
 */
export async function translateUi(html) {
  const entries = await loadMap();
  let out = html;
  for (const [source, target] of entries) {
    if (out.includes(source)) out = out.split(source).join(target);
  }
  return out;
}
