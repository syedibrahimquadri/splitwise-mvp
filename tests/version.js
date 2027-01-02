// Gives the page files a version made from what is in them, and writes it in index.html.
// Run it after changing a page file: node tests/version.js   ("npm test" fails if it was forgotten)
// Author: Syed Ibrahim Quadri
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const at = f => new URL('../' + f, import.meta.url);
export const FILES = ['style.css', 'app.js', 'icons.js', 'sample.js', 'lib/money.js', 'lib/message.js'];
export const version = () => FILES.reduce((h, f) => h.update(readFileSync(at(f))), createHash('sha256')).digest('hex').slice(0, 8);
export const page = () => readFileSync(at('index.html'), 'utf8');
if (process.argv[1]?.endsWith('version.js')) writeFileSync(at('index.html'), page().replace(/\?v=\w+/g, '?v=' + version()));
