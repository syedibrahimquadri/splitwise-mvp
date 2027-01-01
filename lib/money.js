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

// Turns gaps in the bills into short questions. Fixed rules, so the same gap always gives the same question.
export function questions(people, bills, missing = [], newNames = [], done = []) {
  const q = [];
  const add = x => { if (!done.includes(x.id)) q.push(x); };
  for (const n of newNames) add({ id: 'name:' + n, kind: 'name', name: n, text: `Was ${n} on the trip too?`, quote: '' });
  for (const b of bills) {
    if (b.parked) continue;
    if (b.same_as) { add({ id: b.id + ':same', kind: 'same', bill: b, text: `"${b.what}" looks like a bill you already added. Is it the same one?`, quote: b.quote }); if (!done.includes(b.id + ':same')) continue; }
    if (!(b.amount > 0)) add({ id: b.id + ':amount', kind: 'amount', bill: b, text: `How much was "${b.what}"${b.currency && b.currency !== 'INR' ? ' in rupees' : ''}?`, why: b.check_why, quote: b.quote });
    else if (b.sure === 'check') add({ id: b.id + ':check', kind: 'check', bill: b, text: `Is ${rupees(toPaise(b.amount))} right for "${b.what}"?`, why: b.check_why, quote: b.quote });
    if (!b.paid_by) add({ id: b.id + ':payer', kind: 'payer', bill: b, text: `Who paid for "${b.what}"?`, quote: b.quote });
    if (!b.everyone && !sharers(b, people).length && !(b.exact_shares || []).length) add({ id: b.id + ':split', kind: 'split', bill: b, text: `Who shared "${b.what}"?`, quote: b.quote });
  }
  for (const m of missing) add({ id: m.id, kind: 'missing', miss: m, text: `I don't see a bill for "${m.what}". Did someone pay for it?`, why: m.why, quote: m.quote });
  return q;
}
