// POST /api/read { text, people, me, existing } -> a checked list of bills.
// Nothing is saved on the server. The AI key stays here, as the Vercel setting GEMINI_API_KEY.
// Optional setting: GEMINI_MODEL.
// Author: Syed Ibrahim Quadri
import { SYSTEM, SCHEMA, MAX_TEXT, buildInput, hidePrivate, parseAndCheck, simpleRules } from '../lib/ai.js';

// The free limit is counted for each model, so the second try uses a different model.
const MODELS = process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest'];

class AiError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

async function callModel(model, messages, withSchema, ms) {
  const generationConfig = { responseMimeType: 'application/json', maxOutputTokens: 12000, ...(withSchema && { responseJsonSchema: SCHEMA, thinkingConfig: { thinkingLevel: 'minimal' } }) };
  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents: messages.map(m => ({ role: m.role, parts: [{ text: m.text }] })), generationConfig }),
    signal: AbortSignal.timeout(ms)
  });
}

const sleep = ms => new Promise(ok => setTimeout(ok, ms));

// One call to one model. Gives the text, or throws an AiError.
async function callOnce(model, messages, ms) {
  let r;
  try {
    r = await callModel(model, messages, true, ms);
    if (r.status === 400) r = await callModel(model, messages, false, ms); // some models refuse the schema or the short thinking; our own checks still run
    if (!r.ok) throw new AiError(r.status, 'model error');
    const c = ((await r.json()).candidates || [])[0] || {};
    const text = (c.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
    if (c.finishReason === 'MAX_TOKENS') throw new AiError(413, 'too long');
    if (!text) throw new AiError(502, 'empty answer');
    return { text, model };
  } catch (e) { throw e instanceof AiError ? e : new AiError(504, String(e?.name || e)); }
}

// Most answers take 1 to 4 seconds. If one is slow, the next call starts beside it, and the first good answer wins.
// If one fails, the next starts at once, and after that the wait is shorter. If all fail, it waits a little and goes through the models once more.
async function ask(messages, deadline, calls) {
  const size = messages.reduce((a, m) => a + m.text.length, 0), slow = Number(process.env.SLOW_MS) || 4000 + size * 2;
  const tries = [...MODELS, ...MODELS], running = new Set();
  let last, next = 0;
  while (running.size || next < tries.length) {
    const left = deadline - Date.now();
    if (left < 1000 || (left < 4000 && !running.size)) break;
    if (next < tries.length && left >= 4000) {
      if (last && !running.size) await sleep(next === MODELS.length ? Number(process.env.RETRY_WAIT_MS) || 3000 : 500);
      const note = { model: tries[next++], start: Date.now() };
      calls.push(note); // how long each call took, to find out why an answer was slow
      const done = result => { note.ms = Date.now() - note.start; note.code = result.error?.status || 200; return { ...result, call }; };
      const call = callOnce(note.model, messages, Math.min(25000, deadline - Date.now())).then(answer => done({ answer }), error => done({ error }));
      running.add(call);
    }
    const r = await Promise.race([...running, sleep(next < tries.length ? (last ? Math.min(slow, 2000) : slow) : left)]);
    if (!r) continue; // still slow: start one more
    running.delete(r.call);
    if (r.answer) return r.answer;
    last = r.error;
    if (last.status < 500 && ![404, 408, 429, 499].includes(last.status)) break; // a wrong key, or notes that are too long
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
  const calls = [], times = () => calls.map(c => ({ model: c.model, ms: c.ms ?? null, code: c.code ?? null }));
  const fallback = (why, code) => res.status(200).json({ ...simpleRules(ctx), by: 'rules', why, code, calls: times() });
  if (!process.env.GEMINI_API_KEY) return fallback('The AI is not switched on yet.');
  const deadline = Date.now() + 50000; // Vercel stops the function at 60 seconds
  try {
    const first = [{ role: 'user', text: buildInput(ctx) }];
    const a = await ask(first, deadline, calls);
    let out = parseAndCheck(a.text, ctx);
    let retried = false;
    if (!out.ok || out.issues.length) { // one try to fix it, with the exact problem
      retried = true;
      try {
        const b = await ask([...first, { role: 'model', text: a.text }, { role: 'user', text: 'Please fix these problems and send the full answer again: ' + (out.ok ? out.issues.join(' ') : out.problem) }], deadline, calls);
        const again = parseAndCheck(b.text, ctx);
        if (again.ok && (!out.ok || again.issues.length < out.issues.length)) out = again;
      } catch (e) { if (!out.ok) throw e; }
    }
    if (!out.ok) return fallback('The AI gave an answer we could not use.');
    return res.status(200).json({ ...out.result, dropped: out.issues.length, by: 'ai', model: a.model, retried, calls: times() });
  } catch (e) {
    if (e.status === 413) return res.status(400).json({ error: 'There are too many bills to read at once. Please paste half, then add the rest.' });
    console.error('read failed', e.status, e.message);
    return fallback(e.status === 429 ? 'The free AI limit is used up for now. Try again in a minute.' : 'The AI did not answer this time.', e.status);
  }
}
