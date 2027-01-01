// POST /api/read { text, people, me, existing } -> a checked list of bills.
// Nothing is saved on the server. The AI key stays here, as the Vercel setting GEMINI_API_KEY.
// Optional setting: GEMINI_MODEL.
// Author: Syed Ibrahim Quadri
import { SYSTEM, SCHEMA, MAX_TEXT, buildInput, hidePrivate, parseAndCheck, simpleRules } from '../lib/ai.js';

const MODELS = process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : ['gemini-3.5-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-flash-latest'];

class AiError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

async function callModel(model, messages, withSchema, ms) {
  const generationConfig = { responseMimeType: 'application/json', maxOutputTokens: 12000, ...(withSchema && { responseJsonSchema: SCHEMA }) };
  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents: messages.map(m => ({ role: m.role, parts: [{ text: m.text }] })), generationConfig }),
    signal: AbortSignal.timeout(ms)
  });
}

// Tries the next model if one is busy, slow or missing. If all are busy, it waits a little and goes through them once more.
async function ask(messages, deadline) {
  let last;
  const tries = [...MODELS, ...MODELS];
  for (const [i, model] of tries.entries()) {
    if (i === MODELS.length) await new Promise(ok => setTimeout(ok, Number(process.env.RETRY_WAIT_MS) || 3000));
    else if (i && model === tries[i - 1]) await new Promise(ok => setTimeout(ok, 800));
    const left = deadline - Date.now();
    if (left < 4000) break;
    // Most answers take 1 to 4 seconds. A stuck call is dropped early, so there is time for the next try. Long notes get more time.
    const size = messages.reduce((a, m) => a + m.text.length, 0);
    const ms = Math.min(8000 + size * 3, 25000, left);
    let r;
    try {
      r = await callModel(model, messages, true, ms);
      if (r.status === 400) r = await callModel(model, messages, false, ms); // some models refuse the schema; our own checks still run
      if (r.ok) {
        const c = ((await r.json()).candidates || [])[0] || {};
        const text = (c.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
        if (c.finishReason === 'MAX_TOKENS') throw new AiError(413, 'too long');
        if (!text) throw new AiError(502, 'empty answer');
        return { text, model };
      }
    } catch (e) {
      if (e instanceof AiError && e.status === 413) throw e;
      last = e instanceof AiError ? e : new AiError(504, String(e?.name || e));
      continue;
    }
    if (!(last && r.status === 404)) last = new AiError(r.status, 'model error');
    if (r.status < 500 && ![404, 408, 429, 499].includes(r.status)) break; // a wrong key or request will not get better
  }
  throw last || new AiError(504, 'out of time');
}

const cleanName = n => typeof n === 'string' ? n.replace(/[\n\r<>]/g, ' ').trim().slice(0, 30) : '';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body && typeof body === 'object' ? body : {};
  const text = typeof body.text === 'string' ? hidePrivate(body.text.replace(/<\/?notes>/gi, ' ').trim()) : '';
  const people = [...new Set((Array.isArray(body.people) ? body.people : []).map(cleanName).filter(Boolean))].slice(0, 30);
  const me = people.find(p => p === cleanName(body.me));
  const existing = (Array.isArray(body.existing) ? body.existing : []).slice(0, 100)
    .filter(b => b && typeof b.id === 'string' && typeof b.what === 'string')
    .map(b => ({ id: b.id.slice(0, 20), what: b.what.slice(0, 60), amount: Number(b.amount) || null, paid_by: people.includes(b.paid_by) ? b.paid_by : null }));
  if (text.length < 5) return res.status(400).json({ error: 'Please paste your trip notes first.' });
  if (text.length > MAX_TEXT) return res.status(400).json({ error: 'This is too long. Please paste only the part about the trip.' });
  if (people.length < 2 || !me) return res.status(400).json({ error: 'Please add your name and at least one friend.' });

  const ctx = { text, people, me, existing };
  const fallback = (why, code) => res.status(200).json({ ...simpleRules(ctx), by: 'rules', why, code });
  if (!process.env.GEMINI_API_KEY) return fallback('The AI is not switched on yet.');
  const deadline = Date.now() + 50000; // Vercel stops the function at 60 seconds
  try {
    const first = [{ role: 'user', text: buildInput(ctx) }];
    const a = await ask(first, deadline);
    let out = parseAndCheck(a.text, ctx);
    let retried = false;
    if (!out.ok || out.issues.length) { // one try to fix it, with the exact problem
      retried = true;
      try {
        const b = await ask([...first, { role: 'model', text: a.text }, { role: 'user', text: 'Please fix these problems and send the full answer again: ' + (out.ok ? out.issues.join(' ') : out.problem) }], deadline);
        const again = parseAndCheck(b.text, ctx);
        if (again.ok && (!out.ok || again.issues.length < out.issues.length)) out = again;
      } catch (e) { if (!out.ok) throw e; }
    }
    if (!out.ok) return fallback('The AI gave an answer we could not use.');
    return res.status(200).json({ ...out.result, dropped: out.issues.length, by: 'ai', model: a.model, retried });
  } catch (e) {
    if (e.status === 413) return res.status(400).json({ error: 'There are too many bills to read at once. Please paste half, then add the rest.' });
    console.error('read failed', e.status, e.message);
    return fallback(e.status === 429 ? 'The free AI limit is used up for now. Try again in a minute.' : 'The AI did not answer this time.', e.status);
  }
}
