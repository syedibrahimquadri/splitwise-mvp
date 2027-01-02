import test from 'node:test';
import assert from 'node:assert/strict';
import { totals, payNow, settledBills, closing, daysLeft, tidy, shares, questions, toPaise } from '../lib/money.js';
import { groupMessage } from '../lib/message.js';
import { parseAndCheck, hidePrivate, numbersIn, simpleRules } from '../lib/ai.js';
import { SAMPLE_NOTES, sampleTrip } from '../sample.js';
import { canned } from './canned.js';
import { FILES, version, page } from './version.js';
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
test('a friend who can pay now never pays too much, on 2000 random trips', () => {
  let seed = 11; const rnd = n => (seed = seed * 16807 % 2147483647) % n;
  let checked = 0;
  for (let k = 0; k < 2000; k++) {
    const people = ['a', 'b', 'c', 'd', 'e', 'f'].slice(0, 3 + rnd(4));
    const make = () => { const s = people.filter(() => rnd(2)); return { amount: 1 + rnd(9000), paid_by: people[rnd(people.length)], everyone: !s.length, split_between: s }; };
    const sure = Array.from({ length: 1 + rnd(6) }, make), late = Array.from({ length: rnd(4) }, make), more = people.filter(() => !rnd(6));
    // While open, only the payer is known, and sometimes not even that.
    const open = late.map(b => ({ ...b, amount: null, parked: true, paid_by: rnd(4) ? b.paid_by : null, at_most: rnd(2) ? b.amount + rnd(500) : null }));
    const today = payNow(people, [...sure, ...open], [], more);
    // Later the open bills become clear, and the friends marked "may have more" add more bills.
    const extra = more.map(p => ({ ...make(), paid_by: p }));
    const end = totals(people, [...sure, ...late, ...extra]);
    const pays = {};
    for (const t of today.now) pays[t.from] = (pays[t.from] || 0) + t.paise;
    for (const [p, v] of Object.entries(pays)) { checked++; assert.ok(-end.per[p].net >= v - late.length - extra.length, `${p} paid too much`); }
  }
  assert.ok(checked > 1000);
});
test('sample: knowing the most a bill can be lets Dev pay a part, and closes the old bills', () => {
  const bills = [...trip.bills, ...canned.bills.filter(b => !b.same_as).map(b => b.amount ? b : { ...b, parked: true }), { what: 'Jeep', amount: null, at_most: 4000, paid_by: 'Dev', everyone: true, parked: true }];
  const r = payNow(trip.people, bills, canned.already_sent);
  assert.equal(r.now.find(x => x.from === 'Dev').paise, 155800); // 5,318 less 4/5 of (700 + 4,000)
  const paid = [...canned.already_sent, ...r.now.map(x => ({ from: x.from, to: x.to, amount: x.paise / 100 }))];
  const done = bs => settledBills(trip.people, bs, totals(trip.people, bs, paid).per).map(b => b.what);
  assert.ok(['Airport cab', 'Dinner at the beach', 'Scooter rent', 'Lunch', 'Water sports'].every(w => done(bills).includes(w)));
  const later = bills.map(b => b.parked ? { ...b, parked: false, amount: b.at_most, added: '9' } : b);
  assert.ok(['Airport cab', 'Dinner at the beach', 'Scooter rent'].every(w => done(later).includes(w)));
});
test('sample: two open bills from Dev hold up only Dev', () => {
  const bills = [...trip.bills, ...canned.bills.filter(b => !b.same_as).map(b => b.amount ? b : { ...b, parked: true }), { what: 'Jeep', amount: null, paid_by: 'Dev', everyone: true, parked: true }];
  const r = payNow(trip.people, bills, canned.already_sent);
  assert.deepEqual(r.now.map(x => [x.from, x.paise / 100]), [['Arjun', 3878], ['Meera', 3518], ['Riya', 3218]]);
  assert.deepEqual(r.wait.map(w => w.name), ['Dev']);
  const lost = payNow(trip.people, bills.map(b => b.what === 'Jeep' ? { ...b, paid_by: null } : b), canned.already_sent);
  assert.equal(lost.now.length, 0); assert.equal(lost.open.at(-1).frees, 2);
});
test('sample notes give five questions', () => {
  const r = check(canned); assert.ok(r.ok); assert.deepEqual(r.issues, []);
  const bills = r.result.bills.map((b, i) => ({ ...b, id: 'x' + i }));
  const x = tidy(ctx.people, bills, ctx.existing); // the cab is already in the trip, and 1500 x 3 = 4500 needs no question
  assert.deepEqual(x.dupes.map(b => b.quote), ['cab from airport 1200 i paid']);
  const q = questions(ctx.people, x.bills, ['Zoya']);
  assert.deepEqual(q.map(y => [y.kind, y.bill?.what]), [['name', undefined], ['fix', 'Snacks']]);
  assert.equal(r.result.missing.length, 1); // becomes one more card on the screen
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
test('who paid is asked when no words in the notes show it', () => {
  assert.equal(one({ payer_words: '' }, 'boat ride was 100').bills[0].paid_by, null);
  assert.equal(one({ payer_words: 'i paid' }, 'boat ride was 100').bills[0].paid_by, null);
  assert.equal(one({ payer_words: 'i paid' }, 'boat ride was 100 i paid').bills[0].paid_by, 'A');
});
test('when every model is busy, it tries them once more before the simple rule', async t => {
  Object.assign(process.env, { GEMINI_API_KEY: 'k', RETRY_WAIT_MS: '5' });
  let n = 0;
  t.mock.method(globalThis, 'fetch', async () => ++n <= 4 ? new Response('', { status: 503 }) : gemini(JSON.stringify(canned)));
  let out;
  const res = { status() { return this; }, json(x) { out = x; } };
  await handler({ method: 'POST', body: { text: SAMPLE_NOTES, people: trip.people, me: 'Kabir', existing: trip.bills } }, res);
  assert.equal(out.by, 'ai'); assert.equal(n, 5);
});
test('a slow AI call gets a second one beside it, and a wrong key is not tried again', async t => {
  Object.assign(process.env, { GEMINI_API_KEY: 'k', RETRY_WAIT_MS: '5', SLOW_MS: '30' });
  const run = async () => { let out; await handler({ method: 'POST', body: { text: 'petrol 900 Sam', people: ['Sam', 'Tara'], me: 'Sam' } }, { status() { return this; }, json(x) { out = x; } }); return out; };
  let n = 0;
  const f = t.mock.method(globalThis, 'fetch', () => n++ ? Promise.resolve(gemini(JSON.stringify({ bills: [] }))) : new Promise(() => {}));
  assert.equal((await run()).by, 'ai'); assert.equal(n, 2);
  n = 0; f.mock.mockImplementation(async () => { n++; return new Response('', { status: 403 }); });
  const out = await run();
  assert.equal(out.by, 'rules'); assert.equal(out.code, 403); assert.equal(n, 1);
  delete process.env.SLOW_MS;
});

test('the sample goes from 0 to all 10 bills fully paid', () => {
  const people = trip.people, now = new Date().toISOString();
  const open = (what, at_most) => ({ id: what, what, amount: null, at_most, paid_by: 'Dev', everyone: true, parked: true });
  const bills = [...trip.bills, ...canned.bills.filter(b => b.amount && !b.same_as).map(b => ({ ...b, added: now })), open('Snacks', 700), open('Jeep', 4000)];
  const payments = [{ from: 'Riya', to: 'Kabir', amount: 3000 }], names = l => l.map(b => b.what).sort();
  const state = () => { const r = payNow(people, bills, payments); return { r, c: closing(people, bills, payments, r) }; };
  const pay = list => payments.push(...list.map(x => ({ from: x.from, to: x.to, amount: x.paise / 100 })));
  let { r, c } = state();
  assert.equal(c.count, 10); assert.equal(c.done.length, 0);
  assert.deepEqual(names(c.today), ['Airport cab', 'Dinner at the beach', 'Lunch', 'Scooter rent', 'Water sports']);
  assert.deepEqual(names(c.rest), ['Petrol', 'Toll', 'Villa']);
  assert.equal(c.all, 8); // if Dev pays everything for the bills that are in
  for (const full of [false, true]) { // Dev pays a safe part, or everything: both ways end with every bill closed
    const before = payments.length;
    pay(full ? r.transfers : r.now);
    assert.equal(state().c.done.length, full ? 8 : 5);
    Object.assign(bills.at(-2), { amount: 650, parked: false, added: now }); Object.assign(bills.at(-1), { amount: 3000, parked: false, added: now });
    const end = state(); assert.equal(end.c.today.length, 10);
    pay(end.r.now); const last = state();
    assert.equal(last.c.done.length, 10); assert.equal(last.r.transfers.length, 0);
    payments.length = before; for (const b of bills.slice(-2)) Object.assign(b, { amount: null, parked: true });
  }
});

test('a bill has 7 days, counted from the day it was added', () => {
  const now = new Date(2027, 0, 10, 9).getTime(), day = d => new Date(2027, 0, d, 22).toISOString();
  assert.deepEqual([10, 8, 3, 1].map(d => daysLeft(day(d), now)), [7, 5, 0, -2]);
});

test('only a sure match is left out without asking', () => {
  const old = [{ id: 'e', what: 'Cab', amount: 1200, paid_by: 'A' }], b = o => ({ what: 'Cab', amount: 1200, paid_by: 'A', same_as: 'e', everyone: true, sure: 'sure', quote: '', ...o });
  const left = o => tidy(['A', 'B'], [b(o)], old).dupes.length;
  assert.deepEqual([left({}), left({ paid_by: null }), left({ amount: 1300 }), left({ paid_by: 'B' }), left({ same_as: 'gone' })], [1, 1, 0, 0, 0]);
  const sum = (amount, quote) => tidy(['A', 'B', 'C'], [b({ same_as: null, amount, quote, sure: 'check' })], []).bills[0].sure;
  assert.deepEqual([sum(4500, '1,500 each, i paid'), sum(4000, '1500 each'), sum(4500, '1500 for boats')], ['sure', 'check', 'check']);
});

test('the group message has the real amounts, says what is open, and is empty when all is paid', () => {
  const ppl = ['Me', 'Asha', 'Dev'], b = (what, amount, paid_by, o = {}) => ({ id: what, what, amount, paid_by, everyone: true, split_between: [], exact_shares: [], ...o });
  const msg = (bills, pay = [], more = []) => groupMessage('Ooty', 'Me', payNow(ppl, bills, pay, more), more);
  const room = b('Room', 3000, 'Me');
  const part = msg([room, b('Jeep', null, 'Dev', { parked: true, at_most: 600 })]);
  assert.match(part, /can be paid to me now:\nAsha \u20b91,000\n/);
  assert.match(part, /Dev, you can pay a part now: \u20b9600\. The rest can wait until we have the amount for your bill: Jeep\./);
  assert.match(msg([room, b('Jeep', null, 'Dev', { parked: true })]), /Dev, you can wait until we have the amount for your bill: Jeep\./);
  assert.match(msg([room, b('Jeep', null, 'Me', { parked: true })]), /I still have to share the amount for my bill: Jeep\./);
  const lost = msg([room, b('Boat', null, null, { parked: true })]);
  assert.match(lost, /who paid for Boat\?/); assert.doesNotMatch(lost, /can be paid/);
  assert.match(msg([b('Room', 3000, 'Asha')]), /I pay Asha \u20b91,000\nDev to Asha \u20b91,000/);
  assert.match(msg([room], [], ['Asha']), /Dev \u20b91,000\n\nAsha, do you have any more bills/);
  assert.equal(msg([room], [{ from: 'Asha', to: 'Me', amount: 1000 }, { from: 'Dev', to: 'Me', amount: 1000 }]), '');
});

test('every page file has the version of this release in its address', () => {
  const html = page(), v = version();
  for (const f of FILES) assert.ok(html.includes(`"/${f}?v=${v}"`), `${f}: run node tests/version.js`);
});
