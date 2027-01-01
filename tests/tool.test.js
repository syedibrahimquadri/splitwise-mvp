import test from 'node:test';
import assert from 'node:assert/strict';
import { totals, shares, questions, toPaise } from '../lib/money.js';
import { parseAndCheck, hidePrivate, numbersIn, simpleRules } from '../lib/ai.js';
import { SAMPLE_NOTES, sampleTrip } from '../sample.js';
import { canned } from './canned.js';
import handler from '../api/read.js';

const trip = sampleTrip();
const ctx = { text: SAMPLE_NOTES, people: trip.people, me: 'Kabir', existing: trip.bills };
const check = (x, c = ctx) => parseAndCheck(JSON.stringify(x), c);
const one = (o, text, people = ['A', 'B']) => check({ bills: [{ what: 'X', amount: 100, currency: 'INR', paid_by: 'A', everyone: true, sure: 'sure', quote: text, ...o }] }, { text, people, existing: [] }).result;

test('shares always add up to the bill', () => {
  for (const amount of [100, 0.05, 1000.01, 99999.99]) for (const n of [1, 3, 7, 13]) {
    const people = Array.from({ length: n }, (_, i) => 'p' + i);
    assert.equal(Object.values(shares({ amount, everyone: true }, people)).reduce((a, b) => a + b, 0), toPaise(amount));
  }
});
test('payments bring everyone to zero, on 200 random trips', () => {
  let seed = 7; const rnd = n => (seed = seed * 16807 % 2147483647) % n;
  for (let k = 0; k < 200; k++) {
    const people = ['a', 'b', 'c', 'd', 'e', 'f'].slice(0, 2 + rnd(5));
    const bills = Array.from({ length: 1 + rnd(9) }, () => { const s = people.filter(() => rnd(2)); return { amount: (1 + rnd(900000)) / 100, paid_by: people[rnd(people.length)], everyone: !s.length, split_between: s }; });
    const r = totals(people, bills);
    const left = Object.fromEntries(people.map(p => [p, r.per[p].net]));
    for (const t of r.transfers) { left[t.from] += t.paise; left[t.to] -= t.paise; }
    assert.ok(Object.values(left).every(v => v === 0));
    assert.ok(r.transfers.length < people.length);
    const paid = totals(people, bills, r.transfers.map(t => ({ from: t.from, to: t.to, amount: t.paise / 100 })));
    assert.equal(paid.transfers.length, 0);
  }
});
test('sample notes give four questions', () => {
  const r = check(canned); assert.ok(r.ok); assert.deepEqual(r.issues, []);
  const bills = r.result.bills.map((b, i) => ({ ...b, id: 'x' + i }));
  const q = questions(ctx.people, bills, r.result.missing.map(m => ({ ...m, id: 'm' })), []);
  assert.deepEqual(q.map(x => x.kind), ['same', 'check', 'amount', 'missing']);
});
test('a made-up quote is dropped', () => {
  const r = check({ bills: [{ ...canned.bills[0], quote: 'hotel 9000 paid by Dev' }] });
  assert.equal(r.result.bills.length, 0); assert.equal(r.issues.length, 1);
});
test('an amount that is not in the notes becomes a question', () => {
  assert.equal(one({ amount: 950 }, 'petrol 900').bills[0].sure, 'check');
  assert.equal(one({ amount: 2400 }, 'lunch 2.4k').bills[0].sure, 'sure');
  assert.equal(one({ amount: 150000 }, 'stay 1.5 lakh').bills[0].sure, 'sure');
});
test('foreign money has no rupee amount', () => assert.equal(one({ currency: 'AED' }, 'dinner 100 dirham').bills[0].amount, null));
test('a payer outside the group is asked about', () => {
  const r = one({ paid_by: 'Zoya' }, 'dinner 100 Zoya paid');
  assert.equal(r.bills[0].paid_by, null); assert.equal(r.bills[0].paid_hint, 'Zoya'); assert.deepEqual(r.new_names, ['Zoya']);
});
test('different shares are used only when they add up', () => {
  const s = a => [{ name: 'A', amount: 60 }, { name: 'B', amount: a }];
  assert.equal(one({ exact_shares: s(40) }, 'x 100').bills[0].exact_shares.length, 2);
  assert.equal(one({ exact_shares: s(50) }, 'x 100').bills[0].exact_shares.length, 0);
});
test('broken answers do not crash', () => {
  for (const x of ['', 'hello', '[]', 'null', '{"bills":5}']) assert.equal(parseAndCheck(x, ctx).ok, false);
  assert.ok(check({ bills: [null, 5, {}], missing: 'x', left_out: null }).ok);
});
test('private numbers are hidden, amounts are kept', () => {
  assert.equal(hidePrivate('call 98765 43210 or 9876543210 a@okaxis 4111 1111 1111 1111').match(/\[hidden\]/g).length, 4);
  for (const s of ['18000 2400 900 350', '500@5 people', '12/12/2026 9:14', '1,50,000']) assert.equal(hidePrivate(s), s);
});
test('numbers are read with k, lakh and commas', () => assert.deepEqual(numbersIn('2.4k 1,50,000 2 lakh 18000/-'), [2400, 150000, 200000, 18000]));
test('simple rules find lines with numbers', () => assert.equal(simpleRules({ text: 'petrol 900\nhello\nlunch 2.4k' }).bills.length, 2));

const call = async body => { let out = {}; const res = { status(s) { out.status = s; return this; }, json(j) { out.body = j; return this; } }; await handler({ method: 'POST', body }, res); return out; };
const gemini = text => new Response(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }] }));
test('server: good answer, repaired answer, AI down, bad input', async t => {
  const body = { text: SAMPLE_NOTES, people: trip.people, me: 'Kabir', existing: trip.bills };
  assert.equal((await call(body)).body.by, 'rules');
  process.env.GEMINI_API_KEY = 'test';
  const f = t.mock.method(globalThis, 'fetch', async () => gemini(JSON.stringify(canned)));
  const good = await call(body); assert.equal(good.body.by, 'ai'); assert.equal(good.body.bills.length, 7); assert.equal(good.body.retried, false);
  let n = 0; f.mock.mockImplementation(async () => gemini(n++ ? JSON.stringify(canned) : 'oops'));
  assert.equal((await call(body)).body.retried, true);
  f.mock.mockImplementation(async () => new Response('{}', { status: 403 }));
  assert.equal((await call(body)).body.by, 'rules');
  assert.equal((await call({ text: 'petrol 900', people: ['A'], me: 'A' })).status, 400);
  assert.equal((await call({ text: '', people: ['A', 'B'], me: 'A' })).status, 400);
  assert.equal((await call(null)).status, 400);
  delete process.env.GEMINI_API_KEY;
});
