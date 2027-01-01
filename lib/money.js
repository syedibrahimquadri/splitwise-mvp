// All the money maths. The AI never does this part. Used by the page and by the server.
// Amounts are kept in paise (whole numbers), so no rupee is lost in rounding.
// Author: Syed Ibrahim Quadri

export const toPaise = r => Math.round(Number(r) * 100);
export const rupees = p => '₹' + (p / 100).toLocaleString('en-IN', { minimumFractionDigits: p % 100 ? 2 : 0, maximumFractionDigits: 2 });
export const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

// Who shares a bill: "everyone" follows the people list, so a friend added later is counted too.
export const sharers = (bill, people) => bill.everyone ? people.slice() : people.filter(p => (bill.split_between || []).some(n => sameName(n, p)));

// Each person's share of one bill, in paise. The shares always add up to the bill.
export function shares(bill, people) {
  const total = toPaise(bill.amount);
  const exact = bill.exact_shares || [];
  if (exact.length) return Object.fromEntries(exact.map(s => [s.name, toPaise(s.amount)]));
  const who = sharers(bill, people);
  if (!who.length) return {};
  const base = Math.floor(total / who.length);
  const extra = total - base * who.length;
  return Object.fromEntries(who.map((p, i) => [p, base + (i < extra ? 1 : 0)]));
}

// A bill can go in the total only when we know how much, who paid and who shared it.
export const isComplete = (b, people) => b.amount > 0 && people.includes(b.paid_by) && Object.keys(shares(b, people)).length > 0;

// One result for the whole trip: what each person paid, their share, and who pays whom.
export function totals(people, bills, payments = []) {
  const per = Object.fromEntries(people.map(p => [p, { paid: 0, share: 0, sent: 0, got: 0, lines: [] }]));
  let total = 0;
  const waiting = [];
  for (const b of bills) {
    if (b.parked || !isComplete(b, people)) { waiting.push(b); continue; }
    total += toPaise(b.amount);
    per[b.paid_by].paid += toPaise(b.amount);
    const s = shares(b, people);
    for (const [p, v] of Object.entries(s)) {
      if (!per[p]) continue;
      per[p].share += v;
      per[p].lines.push({ what: b.what, share: v, of: toPaise(b.amount), ways: Object.keys(s).length, exact: !!(b.exact_shares || []).length });
    }
  }
  for (const t of payments) {
    if (!per[t.from] || !per[t.to] || t.from === t.to || !(t.amount > 0)) continue;
    per[t.from].sent += toPaise(t.amount);
    per[t.to].got += toPaise(t.amount);
  }
  for (const p of people) per[p].net = per[p].paid - per[p].share + per[p].sent - per[p].got; // more than 0: gets money back
  return { total, per, waiting, transfers: whoPaysWhom(people, per) };
}

// The main idea: one missing bill should not stop everyone.
// A bill that is still open can only LOWER what its payer owes. For everyone else it can only add to what they owe.
// So a friend who did not pay for any open bill can pay today's amount now, and can never pay too much.
// If we know the most an open bill can be (at_most), its payer can also pay a safe part now.
// mayHave: friends who may still have more bills to share. They wait.
export function payNow(people, bills, payments = [], mayHave = []) {
  const r = totals(people, bills, payments);
  const may = (b, p) => people.includes(b.paid_by) ? b.paid_by === p : true; // could p be the one who paid?
  const friends = {};
  for (const p of people) {
    const owed = -r.per[p].net;
    if (owed <= 0) continue;
    const mine = r.waiting.filter(b => may(b, p));
    // The most that the open bills can take off p's amount: the full bill, less p's own share of it.
    let off = mayHave.includes(p) ? Infinity : 0;
    for (const b of mine) off += b.at_most > 0 ? toPaise(b.at_most) - (shares({ ...b, amount: b.at_most, exact_shares: [] }, people)[p] || 0) : Infinity;
    const safe = off === 0 ? owed : Math.max(0, Math.floor((owed - off) / 100) * 100);
    friends[p] = { name: p, owed, safe: Number.isFinite(safe) ? safe : 0, bills: mine, mayHave: mayHave.includes(p) };
  }
  const left = Object.fromEntries(Object.values(friends).map(f => [f.name, f.safe]));
  const now = [];
  for (const t of r.transfers) {
    const v = Math.min(t.paise, left[t.from]);
    left[t.from] -= v;
    if (v > 0) now.push({ ...t, paise: v });
  }
  const wait = Object.values(friends).filter(f => f.safe < f.owed);
  const open = r.waiting.map(b => {
    const known = people.includes(b.paid_by);
    // If the payer is not known: how many friends could pay in full once we know it?
    const free = Object.values(friends).filter(f => !f.mayHave && f.bills.every(x => x === b));
    return { bill: b, known, frees: known ? 0 : Math.max(0, free.length - 1) };
  });
  return { ...r, now, wait, open };
}

// Which bills are fully paid. Money a friend has put in covers their oldest bills first,
// so a new bill never turns an old, paid bill back into an unpaid one.
export function settledBills(people, bills, per) {
  const full = bills.filter(b => !b.parked && isComplete(b, people)).sort((a, b) => String(a.added || '9').localeCompare(String(b.added || '9')));
  const open = new Set();
  for (const p of people) {
    let pool = per[p].paid + per[p].sent - per[p].got - full.filter(b => b.paid_by === p).reduce((a, b) => a + (shares(b, people)[p] || 0), 0);
    let short = false;
    for (const b of full) {
      const s = b.paid_by === p ? 0 : shares(b, people)[p] || 0;
      if (!s) continue;
      if (short || s > pool) { short = true; open.add(b); } else pool -= s;
    }
  }
  return full.filter(b => !open.has(b));
}

// The goal is bills that are FULLY paid. r is the answer of payNow.
// done: fully paid already. today: fully paid once everyone in "pays now" has paid. rest: full bills that still wait for someone.
// all: how many would be fully paid if the friends who wait also pay everything they owe for the bills that are in.
export function closing(people, bills, payments, r) {
  const after = list => settledBills(people, bills, totals(people, bills, [...payments, ...list.map(x => ({ from: x.from, to: x.to, amount: x.paise / 100 }))]).per);
  const today = after(r.now);
  return { count: bills.length, done: after([]), today, all: after(r.transfers).length, rest: bills.filter(b => !today.includes(b) && !b.parked && isComplete(b, people)) };
}
// A bill has 7 days to be fully paid, counted from the day it was added. Less than 0: late.
export const daysLeft = (added, now = Date.now()) => 7 - Math.max(0, Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(added).setHours(0, 0, 0, 0)) / 864e5));

// Few payments: the friend who owes most pays the friend who is owed most, until all are at zero.
function whoPaysWhom(people, per) {
  const owe = people.filter(p => per[p].net < 0).map(p => ({ p, v: -per[p].net })).sort((a, b) => b.v - a.v);
  const get = people.filter(p => per[p].net > 0).map(p => ({ p, v: per[p].net })).sort((a, b) => b.v - a.v);
  const out = [];
  let i = 0, j = 0;
  while (i < owe.length && j < get.length) {
    const v = Math.min(owe[i].v, get[j].v);
    if (v > 0) out.push({ from: owe[i].p, to: get[j].p, paise: v });
    if (!(owe[i].v -= v)) i++;
    if (!(get[j].v -= v)) j++;
  }
  return out;
}

// Clears up what needs no question, so the person is asked as little as possible.
// 1. A bill that is already in the trip, with the same amount and the same payer, is left out (and shown, so it can be put back).
// 2. "1500 each" for 3 people is 4500: the code can check this sum itself.
export function tidy(people, bills, existing) {
  const keep = [], dupes = [];
  for (const b of bills) {
    const old = b.same_as && existing.find(x => x.id === b.same_as);
    if (old && old.amount > 0 && old.amount === b.amount && (!b.paid_by || sameName(b.paid_by, old.paid_by))) { dupes.push(b); continue; }
    const n = sharers(b, people).length, q = String(b.quote || '');
    if (b.sure === 'check' && b.amount > 0 && n && /\b(each|per head|per person|pp)\b/i.test(q) && (q.replace(/(\d),(?=\d)/g, '$1').match(/\d+(\.\d+)?/g) || []).some(v => Number(v) * n === b.amount)) b.sure = 'sure';
    keep.push(b);
  }
  return { bills: keep, dupes };
}

// Turns gaps into short questions. Fixed rules, so the same gap always gives the same question. One card for each bill.
export function questions(people, bills, newNames = []) {
  const q = newNames.map(n => ({ id: 'name:' + n, kind: 'name', name: n, text: `Was ${n} on the trip too?` }));
  for (const b of bills) {
    if (b.parked) continue;
    if (b.same_as) { q.push({ id: b.id + ':same', kind: 'same', bill: b, text: `"${b.what}" looks like a bill you already added. Is it the same one?`, quote: b.quote }); continue; }
    const need = { payer: !b.paid_by, amount: !(b.amount > 0), check: b.amount > 0 && b.sure === 'check', split: !b.everyone && !sharers(b, people).length && !(b.exact_shares || []).length };
    const n = Object.values(need).filter(Boolean).length;
    if (!n) continue;
    const rs = b.currency && b.currency !== 'INR' ? ' in rupees' : '';
    const text = b.missing ? `Did someone pay for "${b.what}"?` : n > 1 ? `Tell us more about "${b.what}"` : need.payer ? `Who paid for "${b.what}"?` : need.split ? `Who shared "${b.what}"?` : need.check ? `Is ${rupees(toPaise(b.amount))} right for "${b.what}"?` : `How much was "${b.what}"${rs}?`;
    q.push({ id: b.id + ':fix', kind: 'fix', bill: b, need, text, why: b.missing ? 'Your chat talks about it, but there is no amount.' : need.amount || need.check ? b.check_why : '', quote: b.quote });
  }
  return q;
}
