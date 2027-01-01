// Runs the tool on your computer: node tests/local.js  then open http://localhost:3000
// Without GEMINI_API_KEY it uses the simple list. With CANNED=1 it uses the hand-written sample answer.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import handler from '../api/read.js';
import { canned } from './canned.js';
if (process.env.CANNED) { process.env.GEMINI_API_KEY = 'x'; globalThis.fetch = async () => new Response(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(canned) }] } }] })); }
const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', png: 'image/png' };
http.createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path === '/api/read') {
    let body = ''; for await (const c of req) body += c;
    res.status = s => { res.statusCode = s; return res; };
    res.json = j => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(j)); };
    return handler({ method: req.method, body }, res);
  }
  const file = path === '/' ? 'index.html' : path.slice(1);
  try { if (file.includes('..')) throw 0; const f = await readFile(new URL('../' + file, import.meta.url)); res.setHeader('content-type', types[file.split('.').pop()] || 'text/plain'); res.end(f); } catch { res.statusCode = 404; res.end('Not found'); }
}).listen(process.env.PORT || 3000);
