// The screens: trips, one trip, paste notes, answer questions, totals.
// Author: Syed Ibrahim Quadri
import { payNow, settledBills, closing, daysLeft, questions, rupees, toPaise, shares, sharers, isComplete, sameName } from '/lib/money.js';
import { sampleTrip, sampleOld, SAMPLE_NOTES, SAMPLE_ANSWER } from '/sample.js';
import { icon, billIcon, billKind, cover } from '/icons.js';

const KEY = 'trip-bill-maker-1';
const $ = s => document.querySelector(s);
const app = $('#app'), sheet = $('#sheet');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => 'b' + Math.random().toString(36).slice(2, 9);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

let trips;
try { trips = JSON.parse(localStorage.getItem(KEY)) || null; } catch { trips = null; }
if (!Array.isArray(trips)) trips = [sampleTrip(), sampleOld()];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(trips)); } catch { /* private mode: works until the page is closed */ } };
const go = h => { if (location.hash === h) render(); else location.hash = h; };
const say = t => { $('#live').textContent = t; };
let busy = null; // the trip that is being read now

const who = (t, n) => n === t.me ? 'You' : n;
const whom = (t, n) => n === t.me ? 'you' : n;
const draftBills = t => t.draft?.bills || [];
const openQuestions = t => t.draft ? questions(t.people, t.draft.bills, t.draft.missing, t.draft.new_names, t.draft.done) : [];
const allPayments = t => [...t.payments, ...(t.draft?.already_sent || [])];
const ready = b => !b.same_as && b.sure !== 'check';
const mayHave = t => t.draft ? t.draft.more || [] : t.more || [];
const result = t => payNow(t.people, [...t.bills, ...draftBills(t).map(b => ready(b) ? b : { ...b, parked: true })], allPayments(t), mayHave(t));
const saved = t => payNow(t.people, t.bills, t.payments, t.more || []);
const daysSince = iso => Math.max(0, Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5));
const ago = iso => { const d = daysSince(iso); return d === 0 ? 'today' : d === 1 ? '1 day ago' : d + ' days ago'; };

function splitText(t, b) {
  if (b.exact_shares?.length) return 'different amount for each friend';
  const s = sharers(b, t.people);
  if (b.everyone || s.length === t.people.length) return b.split_said === false ? `split by all ${t.people.length} (your notes don't say)` : `split by all ${t.people.length}`;
  return s.length ? 'split by ' + s.map(n => whom(t, n)).join(', ') : 'nobody chosen yet';
}
const initials = n => esc(n.trim().slice(0, 1).toUpperCase());
const face = (t, n, state = '') => `<span class="face f${Math.max(0, t.people.indexOf(n)) % 5}" aria-hidden="true">${initials(n)}${state ? `<i class="${state}">${icon(state === 'ok' ? 'check' : 'clock', 12)}</i>` : ''}</span>`;
const amount = b => b.amount > 0 ? rupees(toPaise(b.amount)) : b.at_most > 0 ? 'Up to ' + rupees(toPaise(b.at_most)) : 'No amount';

// A bill on the question screen: shows the words it came from.
const foundRow = (t, b) => `<li><button class="row" data-act="edit" data-id="${b.id}"><span class="ic ${billKind(b.what)}">${billIcon(b.what)}</span><span class="grow"><b>${esc(b.what)}</b><small>${b.paid_by ? esc(who(t, b.paid_by)) + ' paid' : 'Payer not known'}, ${esc(splitText(t, b))}</small>${b.quote ? `<small class="q">“${esc(b.quote)}”</small>` : ''}</span><span class="amt">${amount(b)}<small>Change</small></span></button></li>`;
// How much is left of a bill's 7 days. Only the person using the tool sees this. Nobody is messaged.
function dueText(b) {
  if (!b.added) return '';
  const d = daysLeft(b.added);
  return `<small class="due ${d < 2 ? 'owe' : ''}">${icon('clock', 13)} ${d > 1 ? `${d} of 7 days left` : d === 1 ? '1 of 7 days left' : d === 0 ? 'Last of its 7 days' : 'Not paid in 7 days'}</small>`;
}
// A bill inside the trip, in the way a bill-split app shows it: date, who paid, and your side of it.
function billRow(t, b, done) {
  const d = b.added ? new Date(b.added) : null, mine = isComplete(b, t.people) ? shares(b, t.people)[t.me] || 0 : 0;
  const side = b.parked || !isComplete(b, t.people) ? ['still open', amount(b), 'wait'] : b.paid_by === t.me ? ['you lent', rupees(toPaise(b.amount) - mine), 'good'] : mine ? ['you borrowed', rupees(mine), 'owe'] : ['not your bill', '', ''];
  return `<li><button class="row" data-act="edit" data-id="${b.id}" aria-label="Change ${esc(b.what)}"><span class="date">${d ? `${d.toLocaleDateString('en-IN', { month: 'short' })}<b>${d.getDate()}</b>` : ''}</span><span class="ic ${billKind(b.what)}">${billIcon(b.what)}</span><span class="grow"><b>${esc(b.what)}</b><small>${b.paid_by ? `${esc(who(t, b.paid_by))} paid${b.amount > 0 ? ' ' + amount(b) : ''}` : 'Payer not known'}</small>${done ? `<small class="good tick">${icon('check', 14)} Fully paid</small>` : dueText(b)}</span><span class="amt ${side[2]}"><small>${side[0]}</small>${side[1]}</span></button></li>`;
}

const bar = (back, backText, title, sub) => `<header class="bar">${back ? `<a class="back" href="${back}" aria-label="Back to ${esc(backText)}">${icon('back')}</a>` : ''}<div><h1>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div></header>`;
// Groups and Friends have only icons on top. Activity and Account also have a title below the line.
const top = (title, show) => `<header class="top">${show ? '' : `<h1 class="sr">${title}</h1>`}${title === 'Groups' || title === 'Friends' ? `<a class="textbtn" href="#/new">Create group</a>` : ''}</header>${show ? `<h1 class="title">${title}</h1>` : ''}`;
const TABS = [['', 'groups', 'Groups'], ['friends', 'friend', 'Friends'], ['activity', 'activity', 'Activity'], ['about', 'account', 'Account']];
// The bottom bar, with the round "Add expense" button above it, where a Splitwise user looks for it.
const tabs = (on, add = true) => `<nav class="tabs" aria-label="Main">${add ? `<button class="fab" data-act="addBill">${icon('bill', 18)} Add expense</button>` : ''}${TABS.map(([h, i, n]) => `<a href="#/${h}" ${h === on ? 'aria-current="page"' : ''}>${i === 'account' ? `<span class="me">${cover('me').svg(60)}</span>` : icon(i, 24)}<span>${n}</span></a>`).join('')}</nav>`;
const thumb = t => `<span class="cover" aria-hidden="true">${cover(t.id).svg(60)}${icon('plane', 26)}</span>`;
const owesLine = (t, x) => `<small>${x.to === t.me ? `${esc(x.from)} owes you <b class="good">${rupees(x.paise)}</b>` : `You owe ${esc(x.to)} <b class="owe">${rupees(x.paise)}</b>`}</small>`;
const mineOnly = (t, r) => r.transfers.filter(x => x.from === t.me || x.to === t.me);
const net = (v, me = true) => v > 0 ? `${me ? 'you are owed' : 'gets back'} <b class="good">${rupees(v)}</b>` : v < 0 ? `${me ? 'you owe' : 'owes'} <b class="owe">${rupees(-v)}</b>` : 'settled up';

// ---------- Screens ----------
function home() {
  const all = trips.map(t => [t, saved(t)]), sum = all.reduce((a, [t, r]) => a + r.per[t.me].net, 0);
  const next = trips.find(t => t.draft) || trips.find(t => t.bills.length && !t.ready);
  app.innerHTML = `${top('Groups')}<main class="withfab"><p class="overall">Overall, ${net(sum)}</p>
  ${next ? `<a class="promo" href="#/t/${next.id}/${next.draft ? 'review' : 'paste'}"><span><b>Back from ${esc(next.name.replace(/ trip$/i, ''))}?</b><span>One missing bill should not stop everyone from paying.</span><em>${next.draft ? 'Go on' : 'See who can pay now'} ${icon('next', 16)}</em></span><span class="pfaces">${next.people.filter(p => p !== next.me).slice(-3).map((p, i) => face(next, p, i < 2 ? 'ok' : 'late')).join('')}</span></a>` : ''}
  <ul class="list groups">${all.map(([t, r]) => { const v = r.per[t.me].net, lines = mineOnly(t, r).slice(0, 2), word = !t.bills.length ? 'no expenses' : t.ready && !r.transfers.length && !r.waiting.length ? 'settled up' : v > 0 ? 'you are owed' : v < 0 ? 'you owe' : 'settled up'; return `<li><a class="row" href="#/t/${t.id}">${thumb(t)}<span class="grow"><b>${esc(t.name)}</b></span><span class="amt ${v > 0 ? 'good' : v < 0 ? 'owe' : 'soft'}"><small>${word}</small>${v ? rupees(Math.abs(v)) : ''}</span>${lines.length ? `<span class="tree">${lines.map(x => owesLine(t, x)).join('')}</span>` : ''}</a></li>`; }).join('')}</ul>
  <p class="center"><a class="btn" href="#/new">${icon('addgroup', 18)} Start a new group</a></p></main>${tabs('')}`;
}

function friends() {
  const sum = {};
  for (const t of trips) for (const x of saved(t).transfers) { const f = x.to === t.me ? x.from : x.from === t.me ? x.to : null; if (f) (sum[f] ||= { t, v: 0 }).v += x.to === t.me ? x.paise : -x.paise; }
  const list = Object.entries(sum).sort((a, b) => b[1].v - a[1].v);
  app.innerHTML = `${top('Friends')}<main class="withfab"><p class="overall">Overall, ${net(list.reduce((a, [, x]) => a + x.v, 0))}</p>${list.length ? `<ul class="list">${list.map(([n, { t, v }]) => `<li><a class="row" href="#/t/${t.id}">${face(t, n)}<span class="grow"><b>${esc(n)}</b><small>${esc(t.name)}</small></span><span class="amt ${v > 0 ? 'good' : 'owe'}"><small>${v > 0 ? 'owes you' : 'you owe'}</small>${rupees(Math.abs(v))}</span></a></li>`).join('')}</ul>` : '<p class="soft">You are settled up with everyone.</p>'}</main>${tabs('friends')}`;
}

function activity() {
  const list = trips.flatMap(t => [...t.bills.filter(b => b.added).map(b => ({ at: b.added, t, ic: billIcon(b.what), kind: billKind(b.what), text: `<b>${esc(who(t, b.paid_by))}</b> paid for <b>${esc(b.what)}</b>`, v: b.amount })), ...t.payments.filter(p => p.marked).map(p => ({ at: p.marked, t, ic: icon('check'), kind: 'paid', text: `<b>${esc(who(t, p.from))}</b> paid <b>${esc(whom(t, p.to))}</b> back`, v: p.amount }))]).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40);
  app.innerHTML = `${top('Activity', true)}<main class="withfab">${list.length ? `<ul class="list">${list.map(a => `<li class="row"><span class="ic ${a.kind}">${a.ic}</span><span class="grow"><span>${a.text}</span><small>${esc(a.t.name)}, ${ago(a.at)}</small></span><span class="amt">${rupees(toPaise(a.v))}</span></li>`).join('')}</ul>` : '<p class="soft">Nothing here yet.</p>'}</main>${tabs('activity')}`;
}

function about() {
  const part = (i, name, body, open) => `<details class="set" ${open ? 'open' : ''}><summary>${icon(i, 24)}<span class="grow">${name}</span></summary><div>${body}</div></details>`;
  app.innerHTML = `${top('Account', true)}<main>
  <div class="row who"><span class="me big-me" aria-hidden="true">${cover('me').svg(60)}</span><span class="grow"><b>Kabir</b><small>Made-up person for the sample trip</small></span></div>
  <p class="concept">This is a student idea for Splitwise by Syed Ibrahim Quadri. It is not made by Splitwise.</p>
  <h2 class="group">About this idea</h2>
  ${part('check', 'How we tested the AI', `<p>We gave the same 22 test notes to the AI and to a simple rule with no AI.</p>
  <table class="score"><thead><tr><th scope="col"></th><th scope="col">AI</th><th scope="col">No AI</th></tr></thead><tbody>
  <tr><th scope="row">Right bills found</th><td><b>44</b> of 44</td><td>32 of 44</td></tr>
  <tr><th scope="row">Notes with no mistake</th><td><b>22</b> of 22</td><td>1 of 22</td></tr></tbody></table>
  <p>Our earlier tests found 4 mistakes. One was that the AI guessed who paid when nobody said. We fixed each one and tested again. These are the new results.</p>
  <p>21 of the 22 notes took less than 5 seconds. One took 11 seconds because the AI was busy.</p>
  <p class="small soft">Tested on 1 January 2027. We wrote these notes ourselves. They are not from real trips. <a href="https://github.com/syedibrahimquadri/splitwise-mvp#what-testing-the-live-ai-showed-1-january-2027" target="_blank" rel="noopener">See every mistake and fix</a></p>`, true)}
  ${part('info', 'What it does', "<p>After a trip, one missing bill often holds up everyone's money. Paste your messy notes. The tool finds which friends can pay a safe amount today, and who should wait.</p>")}
  ${part('groups', 'How it helps a bill get fully paid', `<p>A bill goes through 5 steps. Our goal: more bills fully paid within 7 days of being added.</p><ol class="steps">${[['Add the bill', 'Paste messy notes. The AI finds the bills that are not in the app yet.'], ['See the bill', 'You see every bill and what each friend owes. Friends see it only if you copy the total and share it.'], ['Agree on the amount', 'You are asked about unclear amounts. Each total shows the bills behind it.'], ['Pay', 'You see who can pay now, how much is safe, and what closes the rest. The tool does not move money.'], ['Mark as paid', 'You mark who has paid. Each bill shows its days left out of 7, or that it is fully paid.']].map(([h, x]) => `<li><b>${h}</b><p class="small soft">${x}</p></li>`).join('')}</ol>`)}
  ${part('notes', 'What the AI does', '<p>The AI reads your notes and makes a list of bills. It never does the maths. Every bill must match words in your notes. If something is not clear, you are asked.</p>')}
  ${part('lock', 'What it never does', '<p>It never moves money. It never asks for bank details. It never messages your friends.</p>')}
  ${part('bill', 'Your notes', "<p>Google's AI reads them. We don't save them on our side. Your trips stay only in this browser.</p>")}
  <p class="center"><button data-act="resetSample">Start the sample trip again</button></p></main>${tabs('about', false)}`;
}

function newTrip() {
  app.innerHTML = `${bar('#/', 'Groups', 'Create a group')}<main><form id="newForm" novalidate>
  <label for="tn">Group name</label><input id="tn" type="text" maxlength="40" placeholder="Ooty trip" autocomplete="off">
  <label for="me">Your name</label><p class="hint" id="meh">Write it as it shows in your notes or chat.</p><input id="me" type="text" maxlength="30" aria-describedby="meh" autocomplete="off">
  <label for="fr">Friends in the group</label><p class="hint" id="frh">Put a comma between names. Don't write your own name here. Short names are fine.</p><input id="fr" type="text" maxlength="600" placeholder="Riya, Arjun, Meera" aria-describedby="frh" autocomplete="off">
  <p class="err" id="formErr" role="alert"></p><button class="main">Next</button></form></main>`;
  $('#newForm').onsubmit = e => {
    e.preventDefault();
    const clean = s => s.replace(/[<>\n]/g, ' ').trim().slice(0, 30);
    const me = clean($('#me').value);
    const people = me ? [me] : [];
    for (const n of $('#fr').value.split(/[,\n]| and /).map(clean).filter(Boolean)) if (!people.some(p => sameName(p, n))) people.push(n);
    if (!me) { $('#formErr').textContent = 'Please write your name.'; return $('#me').focus(); }
    if (people.length < 2) { $('#formErr').textContent = 'Please add at least one friend.'; return $('#fr').focus(); }
    if (people.length > 30) { $('#formErr').textContent = 'Please add 30 people or fewer.'; return $('#fr').focus(); }
    const t = { id: uid(), name: clean($('#tn').value) || 'My trip', me, people, bills: [], payments: [] };
    trips.unshift(t); save(); go(`#/t/${t.id}/paste`);
  };
}

function trip(t) {
  const r = saved(t), mine = r.per[t.me].net;
  const marked = t.payments.filter(p => p.marked);
  const settled = t.bills.length > 0 && !r.transfers.length && !t.draft && !r.waiting.length;
  const done = t.ready ? settledBills(t.people, t.bills, r.per) : [];
  const first = t.bills.map(b => b.added).filter(Boolean).sort()[0];
  const lastPaid = marked.map(p => p.marked).sort().pop();
  const soFar = t.ready && !r.waiting.length ? 'overall' : 'so far';
  const sub = !t.bills.length ? 'No expenses yet' : mine > 0 ? `You are owed <b class="good">${rupees(mine)}</b> ${soFar}` : mine < 0 ? `You owe <b class="owe">${rupees(-mine)}</b> ${soFar}` : 'You are settled up';
  const art = cover(t.id), list = t.bills.filter(b => b.added || !t.ready).sort((a, b) => (b.added || '9').localeCompare(a.added || '9'));
  const month = b => b.added ? new Date(b.added).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : 'Still open';
  app.innerHTML = `<header class="hero"><div class="art">${art.svg(180)}<a class="back" href="#/" aria-label="Back to Groups">${icon('back')}</a></div>${thumb(t)}<h1>${esc(t.name)}</h1><p class="lead">${sub}</p>${settled ? '' : mineOnly(t, r).slice(0, 3).map(x => owesLine(t, x)).join('')}</header><main class="withfab">
  <div class="pills">${t.ready && !t.draft ? `<a class="btn fill" href="#/t/${t.id}/total">Balances</a><a class="btn" href="#/t/${t.id}/paste">Paste more notes</a><button data-act="addBill">Add expense</button>` : `<a class="btn fill" href="#/t/${t.id}/${t.draft ? 'review' : 'paste'}">Who can pay now</a><a class="btn" href="#/t/${t.id}/paste">Paste notes</a>`}</div>
  ${t.draft ? `<section class="card go"><h2>You have questions to finish</h2><p>${openQuestions(t).length ? plural(openQuestions(t).length, 'question') + ' left.' : 'All questions are answered.'}</p><a class="btn main" href="#/t/${t.id}/review">Go on</a></section>` : ''}
  ${settled ? `<section class="card go done">${icon('check', 32)}<h2>Everyone has paid</h2><p>${t.bills.length === 1 ? 'The bill is' : `All ${t.bills.length} bills are`} fully paid. ${lastPaid && first ? `Done ${daysSince(first) - daysSince(lastPaid) < 1 ? 'on the same day the first bill was added' : plural(daysSince(first) - daysSince(lastPaid), 'day') + ' after the first bill was added'}.` : 'No money is left to pay.'}</p></section>`
    : t.draft ? '' : t.ready ? payBlock(t, r, true)
    : `<section class="card go"><h2>Is a missing bill holding up your money?</h2><p>Some friends wait to pay until every bill is in. Paste your chat or notes, and see who can pay now.</p><a class="btn main" href="#/t/${t.id}/paste">See who can pay now</a></section>`}
  ${list.map((b, i) => (i && month(b) === month(list[i - 1]) ? '' : `${i ? '</ul>' : ''}<div class="headrow"><h2>${month(b)}</h2>${!i && t.ready && !t.draft ? `<span>${done.length} of ${t.bills.length} fully paid</span>` : ''}</div><ul class="list bills">`) + billRow(t, b, done.includes(b))).join('')}${list.length ? '</ul>' : ''}
  ${marked.length ? `<h2>Marked as paid</h2><ul class="list">${t.payments.map((p, i) => p.marked ? `<li class="row">${face(t, p.from)}<span class="grow"><b>${esc(who(t, p.from))} paid ${esc(whom(t, p.to))}</b><small>${rupees(toPaise(p.amount))}, ${ago(p.marked)}</small></span><button class="link" data-act="undoPaid" data-i="${i}">Undo</button></li>` : '').join('')}</ul>` : ''}
  <p class="gap"><button class="link" data-act="removeTrip">Delete this group</button></p></main>${tabs('', !(t.ready && !t.draft && r.now.length))}`;
}

// The heart of the tool: who can pay now, who should wait, and what they wait for.
const names = (t, l) => l.map(n => whom(t, n)).join(', ').replace(/, ([^,]*)$/, ' and $1');
const cap = x => x[0].toUpperCase() + x.slice(1);
function payTitle(t, r) {
  if (!r.transfers.length) return r.waiting.length ? 'Nobody has to pay yet' : 'Nobody has to pay';
  const n = new Set(r.now.map(x => x.from)).size;
  if (!r.waiting.length && !mayHave(t).length) return 'The total is ready';
  return n ? `${n} ${n === 1 ? 'friend' : 'friends'} can pay ${n === r.now.filter(x => r.wait.some(w => w.name === x.from)).length ? 'a part ' : ''}now` : t.payments.some(p => p.marked) ? 'All the safe money is paid' : 'Nobody can safely pay yet';
}
function waitWhy(t, w) {
  const b = w.bills, known = b.filter(x => x.paid_by === w.name), unknown = b.filter(x => x.paid_by !== w.name), me = w.name === t.me;
  return [known.length ? `${me ? 'You' : esc(w.name)} paid for ${esc(known.map(x => x.what).join(', '))}, but we don't have the amount yet.` : '', unknown.length ? `We don't know who paid for ${esc(unknown.map(x => x.what).join(', '))}.` : '', w.mayHave ? `${me ? 'You' : esc(w.name)} may have more bills to share.` : ''].filter(Boolean).join(' ');
}
const plan = (t, r) => closing(t.people, [...t.bills, ...draftBills(t).map(b => ready(b) ? b : { ...b, parked: true })], allPayments(t), r);
// What is needed to get every other bill fully paid, in order.
function closeSteps(t, r, c, mark) {
  const open = `<ul class="list">${r.open.map(o => `<li class="row"><span class="ic ${billKind(o.bill.what)}">${billIcon(o.bill.what)}</span><span class="grow"><b>${esc(o.bill.what)}</b><small>${o.known ? `${o.bill.at_most > 0 ? amount(o.bill) + '. ' : ''}${esc(who(t, o.bill.paid_by))} paid. We need the amount.` : o.frees ? `Find out who paid, and at least ${o.frees} ${o.frees === 1 ? 'friend' : 'friends'} can pay now.` : 'We need to know who paid.'}</small></span><button data-act="edit" data-id="${o.bill.id}">Fill in</button></li>`).join('')}</ul>`;
  // A friend who waits only for bills they paid for may also pay everything now. The others pay them back later.
  const free = r.wait.length && r.wait.every(w => !w.mayHave && w.bills.every(b => b.paid_by === w.name)) && c.all > c.today.length;
  const held = r.wait.length ? `<section class="card ask"><h2>${icon('clock', 20)} ${esc(cap(names(t, r.wait.map(w => w.name))))} should wait${r.wait.every(w => w.safe) ? ' with the rest' : ''}</h2>${r.wait.map(w => `<p>${r.wait.length > 1 ? `<b>${esc(who(t, w.name))}:</b> ` : ''}${waitWhy(t, w)} That can make today's ${rupees(w.owed)} smaller${w.safe ? `, so only ${rupees(w.safe)} is safe now` : ''}.</p>`).join('')}
    ${c.rest.length ? `<p>${esc(cap(names(t, c.rest.map(b => b.what))))} ${c.rest.length === 1 ? 'waits' : 'wait'} only for this money.</p>` : ''}
    ${free ? `<p><b>Want to close more today?</b> If ${esc(names(t, r.wait.map(w => w.name)))} ${r.wait.length === 1 && r.wait[0].name !== t.me ? 'pays' : 'pay'} the full ${rupees(r.wait.reduce((a, w) => a + w.owed, 0))}, ${c.all} of ${c.count} bills are fully paid. Friends pay ${r.wait.length === 1 ? esc(whom(t, r.wait[0].name)) : 'them'} back for the open bills later.</p>${mark ? `<div class="row2">${r.wait.map(w => `<button data-act="paidAll" data-v="${esc(w.name)}">${esc(who(t, w.name))} paid all ${rupees(w.owed)}</button>`).join('')}</div>` : ''}` : ''}</section>` : '';
  const steps = [r.open.length ? ['Fill in what is missing', open] : null, mayHave(t).length ? ['Ask if there are more bills', ''] : null, ['Everyone pays the last small amount', `<p class="small soft">You will see it here. Then all ${c.count} bills are fully paid.</p>`]].filter(Boolean);
  return `<ol class="steps">${steps.map(([h, b]) => `<li><b>${h}</b>${b}</li>`).join('')}</ol>${held}`;
}
function payBlock(t, r, mark) {
  const open = r.waiting.length || r.wait.length || mayHave(t).length;
  const now = r.now.reduce((a, x) => a + x.paise, 0), all = r.transfers.reduce((a, x) => a + x.paise, 0);
  const part = n => r.wait.some(w => w.name === n);
  const c = plan(t, r), n = c.today.length, full = n === c.count, left = c.count - n;
  const lead = n ? `${n} of ${plural(c.count, 'bill')}` : rupees(now);
  const sub = !n ? `can be paid today${all > now ? `. ${rupees(all - now)} waits.` : '.'}` : `can be fully paid now, with ${rupees(now)} in all.${c.done.length ? ` ${c.done.length} ${c.done.length === 1 ? 'is' : 'are'} fully paid already.` : ''}`;
  const pct = Math.round(n ? n / c.count * 100 : now / all * 100);
  return `<section class="card pay">${r.now.length ? `<p class="big">${lead}</p><p class="bigsub">${sub}</p>
  <div class="meter" role="img" aria-label="${pct} percent"><i style="width:${pct}%"></i></div>
  <h2>${full && c.done.length ? 'Last step: everyone pays what is left' : payTitle(t, r)}</h2><ul class="list">${r.now.map((x, i) => `<li class="row">${face(t, x.from, part(x.from) ? 'late' : 'ok')}<span class="grow"><b>${esc(who(t, x.from))} ${x.from === t.me ? 'pay' : 'pays'} ${esc(whom(t, x.to))}</b><small>${mark ? `<strong>${rupees(x.paise)}</strong> ` : ''}${part(x.from) ? 'A safe part. The rest waits.' : open ? 'All they owe so far' : ''}</small></span>${mark ? `<button data-act="markPaid" data-i="${i}">Mark paid</button>` : `<span class="amt">${rupees(x.paise)}</span>`}</li>`).join('')}</ul>
  <p class="small soft">${open ? 'These amounts are safe for the bills we know about. A late bill can add a little later, but nobody here pays too much today.' : full ? 'Every bill is in. After this, all bills are fully paid.' : 'Every bill is in.'}</p>` : `${c.done.length ? `<p class="big">${c.done.length} of ${plural(c.count, 'bill')}</p><p class="bigsub">${c.done.length === 1 ? 'is' : 'are'} fully paid.</p><div class="meter" role="img" aria-label="${pct} percent"><i style="width:${pct}%"></i></div>` : ''}<h2>${payTitle(t, r)}</h2><p>${r.wait.length || r.waiting.length ? (t.payments.some(p => p.marked) ? 'Now close the bills below.' : 'Clear the open bills below first.') : 'All is even for now.'}</p>`}</section>
  ${left && open ? `<h2>How to close the other ${left === 1 ? 'bill' : left}</h2>${closeSteps(t, r, c, mark)}` : ''}
  ${mayHave(t).length ? `<h2>May have more bills</h2><ul class="list">${mayHave(t).map(n => `<li class="row">${face(t, n, 'late')}<span class="grow">${esc(who(t, n))}</span><button data-act="allIn" data-v="${esc(n)}">No more bills</button></li>`).join('')}</ul>` : ''}`;
}

function paste(t) {
  if (busy === t.id) { app.innerHTML = `${bar('', '', t.name)}<main><div class="load" role="status"><i></i><b>Reading your notes…</b><p class="soft">This takes a few seconds.</p></div></main>`; return; }
  app.innerHTML = `${bar(`#/t/${t.id}`, t.name, 'Paste your notes')}<main><form id="pasteForm">
  <div class="faces">${t.people.map(p => face(t, p)).join('')}</div><p class="small soft">${esc(cap(names(t, t.people)))}</p>
  <label for="notes">Chat messages, phone notes or card bill lines</label><p class="hint" id="nh">Messy is fine. English, Hindi or a mix is fine.<br>Paste only the part about money. Leave out private things.</p>
  <textarea id="notes" maxlength="12000" aria-describedby="nh" placeholder="Arjun: petrol 900 + toll 240 maine diya&#10;Meera: lunch ka 2.4k mere card se gaya, dev wasn't there&#10;Dev: snacks maine liye, 600 or 700, check karna padega">${esc(t.text || '')}</textarea>
  ${t.id === 'sample' ? '<p><button type="button" data-act="sampleNotes">Use sample notes</button></p>' : ''}
  <p class="small soft">Google's AI reads these notes. We don't save them on our side, and we hide phone and card numbers first.</p>
  <p class="err" id="formErr" role="alert">${esc(t.error || '')}</p><button class="main">See who can pay now</button></form></main>`;
  $('#pasteForm').onsubmit = e => { e.preventDefault(); read(t, $('#notes').value); };
}

async function read(t, text) {
  t.text = text; t.error = '';
  if (text.trim().length < 5) { t.error = 'Please paste your trip notes first.'; render(); return $('#notes').focus(); }
  busy = t.id; render(); say('Reading your notes');
  let j, err;
  try {
    const r = await fetch('/api/read', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(58000),
      body: JSON.stringify({ text, people: t.people, me: t.me, existing: [...t.bills, ...draftBills(t)].map(({ id, what, amount, paid_by }) => ({ id, what, amount, paid_by })) }) });
    j = await r.json().catch(() => null);
    if (!r.ok || !j?.bills) err = j?.error || 'Something went wrong. Your notes are still here. Please try again.';
  } catch { err = 'We could not reach the tool. Check your internet and try again. Your notes are still here.'; }
  busy = null;
  if (!err && !j.bills.length && !j.missing.length && !j.already_sent.length) err = 'We found no shared bills in these notes. Try lines like "petrol 900 Arjun".';
  if (err) { t.error = err; save(); return render(); }
  const d = t.draft || { bills: [], missing: [], left_out: [], already_sent: [], new_names: [], done: [], more: [...(t.more || [])] };
  d.bills.push(...j.bills.map(b => ({ ...b, id: uid() })));
  d.missing.push(...j.missing.map(m => ({ ...m, id: uid() })));
  for (const k of ['left_out', 'already_sent']) d[k].push(...j[k]);
  d.new_names = [...new Set([...d.new_names, ...j.new_names])].filter(n => !t.people.some(p => sameName(p, n)));
  d.more = [...new Set([...d.more, ...(j.may_have_more || [])])];
  d.done = d.done.filter(x => x !== 'more'); // new notes: ask again
  d.by = j.by; d.why = j.why || ''; d.dropped = j.dropped || 0;
  t.draft = d; t.text = ''; save();
  say('Your notes are read');
  const back = `#/t/${t.id}/`;
  if (location.hash === back + 'paste') go(back + 'review');
}

function review(t) {
  if (!t.draft) return go(`#/t/${t.id}`);
  const d = t.draft, qs = openQuestions(t), q = qs[0];
  const inTotal = d.bills.filter(b => !b.parked && ready(b) && isComplete(b, t.people));
  const not = d.bills.filter(b => b.parked && !b.same_as);
  app.innerHTML = `${bar(`#/t/${t.id}`, t.name, qs.length ? `${plural(qs.length, 'question')} to go` : 'All questions are done')}<main>
  ${d.by === 'rules' ? `<p class="note"><b>${esc(d.why)}</b> So we made a simple list from the lines with numbers. Please check each one. <button class="link" data-act="again">Throw this away and paste again</button></p>` : ''}
  ${d.dropped ? `<p class="note">We left out ${plural(d.dropped, 'bill')} because we could not find the words in your notes. Please check that nothing is missing.</p>` : ''}
  ${q ? ask(t, q) : `<section class="card go"><h2>${not.length ? `${plural(not.length, 'bill')} still open. That is fine.` : 'Every bill is in'}</h2><p>${not.length ? 'One open bill should not stop everyone.' : 'Now see what each friend pays.'}</p><a class="btn main" href="#/t/${t.id}/total">See who can pay now</a></section>`}
  ${not.length ? `<h2>Still open</h2><ul class="list">${not.map(b => foundRow(t, b)).join('')}</ul>` : ''}
  <h2>Bills from your notes (${inTotal.length})</h2>
  ${inTotal.length ? `<ul class="list">${inTotal.map(b => foundRow(t, b)).join('')}</ul>` : '<p class="soft">None yet. Answer the questions first.</p>'}
  ${d.already_sent.length ? `<h2>Already paid back</h2><ul class="list">${d.already_sent.map((s, i) => `<li class="row">${face(t, s.from)}<span class="grow"><b>${esc(who(t, s.from))} sent ${esc(whom(t, s.to))} ${rupees(toPaise(s.amount))}</b><small>From your notes: <q>${esc(s.quote)}</q></small></span><button data-act="dropSent" data-i="${i}">Remove</button></li>`).join('')}</ul>` : ''}
  ${d.left_out.length ? `<h2>Left out on purpose</h2><ul class="list">${d.left_out.map(l => `<li class="row"><span><q>${esc(l.quote)}</q><small style="display:block">${esc(l.why)}</small></span></li>`).join('')}</ul>` : ''}
  <p class="row2" style="margin-top:20px"><button data-act="addBill">Add a bill by hand</button><a class="btn" href="#/t/${t.id}/paste">Add more notes</a></p>
  <button class="link" data-act="throwDraft">Throw this list away</button></main>`;
}

function ask(t, q) {
  const chips = act => `<div class="chips">${t.people.map(p => `<button data-act="${act}" data-v="${esc(p)}">${face(t, p)}${esc(who(t, p))}</button>`).join('')}</div>`;
  const money = (label, act) => `<form class="money" data-form="${act}"><input type="number" inputmode="decimal" min="1" max="9999999" step="0.01" aria-label="${esc(label)}" placeholder="Amount in ₹"><button>Save</button></form>`;
  const later = '<button class="link" data-act="later">I don\'t know yet</button>';
  const body = {
    name: () => `<div class="row2"><button data-act="nameYes">Yes, add ${esc(q.name)}</button><button data-act="nameNo">No</button></div>`,
    same: () => `<div class="row2"><button data-act="sameYes">Yes, same bill</button><button data-act="sameNo">No, it is another bill</button></div>`,
    amount: () => money('Amount in rupees', 'amount') + later,
    most: () => money('The most it could be, in rupees', 'most') + '<button class="link" data-act="noIdea">No idea</button>',
    check: () => `<div class="row2" style="margin-bottom:12px"><button data-act="checkYes">Yes, it is right</button></div><p class="small soft">Or write the right amount:</p>${money('Right amount in rupees', 'amount')}${later}`,
    payer: () => chips('payer') + later,
    split: () => `<form data-form="split"><div class="chips">${t.people.map(p => `<label><input type="checkbox" value="${esc(p)}">${esc(who(t, p))}</label>`).join('')}</div><button>Save</button></form>${later}`,
    more: () => `<form data-form="more"><div class="chips">${t.people.map(p => `<label><input type="checkbox" value="${esc(p)}" ${(t.draft.more || []).includes(p) ? 'checked' : ''}>${esc(who(t, p))}</label>`).join('')}</div><div class="row2"><button>Save</button><button type="button" data-act="noMore">Nobody</button></div></form>`,
    missing: () => `<div class="row2"><button data-act="missYes">Yes, add the bill</button><button data-act="missNo">No bill to split</button></div>${later}`
  }[q.kind]();
  return `<section class="card ask" id="ask"><h2 tabindex="-1">${esc(q.text)}</h2>${q.why ? `<p>${esc(q.why)}</p>` : ''}${q.quote ? `<p class="small">From your notes: <q>${esc(q.quote)}</q></p>` : ''}${body}</section>`;
}

function total(t) {
  if (openQuestions(t).length) return go(`#/t/${t.id}/review`);
  const r = result(t), waits = r.wait.map(w => w.name);
  const friends = [...t.people].sort((a, b) => r.per[a].net - r.per[b].net);
  app.innerHTML = `${bar(t.draft ? `#/t/${t.id}/review` : `#/t/${t.id}`, t.draft ? 'Bills' : t.name, 'Who can pay now', `${t.people.length} people spent ${rupees(r.total)}${r.waiting.length ? ' so far' : ''}`)}<main>
  ${payBlock(t, r, false)}
  <h2>Why this amount?</h2><p class="soft small">Tap a name to see every bill behind it.</p>
  ${friends.map(p => { const x = r.per[p]; return `<details><summary>${face(t, p)}<span class="grow"><b>${esc(who(t, p))}</b><u>See the bills</u></span><span class="amt ${x.net > 0 ? 'good' : ''}">${rupees(Math.abs(x.net))}<br><small>${x.net > 0 ? (p === t.me ? 'get back' : 'gets back') : x.net < 0 ? waits.includes(p) ? 'not final' : 'to pay' : 'all square'}</small></span></summary>
  <table>${x.lines.map(l => `<tr><td>${esc(l.what)} <small>${l.exact ? 'own amount' : l.ways === 1 ? 'only for ' + esc(whom(t, p)) : `${rupees(l.of)} ÷ ${l.ways}`}</small></td><td>${rupees(l.share)}</td></tr>`).join('')}
  <tr class="sum"><td>${p === t.me ? 'Your' : 'Their'} part of the trip</td><td>${rupees(x.share)}</td></tr>
  ${x.paid ? `<tr><td>Paid for bills</td><td>− ${rupees(x.paid)}</td></tr>` : ''}${x.sent ? `<tr><td>Already sent to friends</td><td>− ${rupees(x.sent)}</td></tr>` : ''}${x.got ? `<tr><td>Already got from friends</td><td>+ ${rupees(x.got)}</td></tr>` : ''}
  <tr class="sum"><td>${x.net > 0 ? 'Gets back' : 'Still to pay'}</td><td>${rupees(Math.abs(x.net))}</td></tr></table></details>`; }).join('')}
  <p style="margin-top:20px">${t.draft ? '<button class="main" data-act="saveDraft">Save, and mark who has paid</button>' : ''}</p>
  <button data-act="copy" style="width:100%">Copy the total as text</button><p class="small soft" style="margin-top:8px">You decide where to paste it. This tool sends nothing.</p></main>`;
}

function totalText(t) {
  const r = result(t);
  return [`${t.name}: ${rupees(r.total)} in all${r.waiting.length ? ' (so far)' : ''}`, '', r.now.length ? 'Can pay now:' : '', ...r.now.map(x => `${x.from} → ${x.to}: ${rupees(x.paise)}`), ...(r.wait.length ? ['', 'Should wait:', ...r.wait.map(w => w.name + (w.safe ? ' (with the rest)' : ''))] : []), ...(r.waiting.length ? ['', 'Still open:', ...r.waiting.map(b => b.what + (b.paid_by ? `, paid by ${b.paid_by}` : ', we need to know who paid'))] : []), '', 'How we got here:',
    ...t.people.map(p => { const x = r.per[p]; return `${p}: part of the trip ${rupees(x.share)}${x.paid ? `, paid for bills ${rupees(x.paid)}` : ''}${x.sent ? `, already sent ${rupees(x.sent)}` : ''}${x.got ? `, already got ${rupees(x.got)}` : ''}`; }), '', 'Bills:',
    ...[...t.bills, ...draftBills(t).filter(ready)].filter(b => !b.parked && isComplete(b, t.people)).map(b => `${b.what} ${rupees(toPaise(b.amount))}, paid by ${b.paid_by}`)].join('\n');
}

// ---------- Change a bill ----------
function openSheet(t, b) {
  const isNew = !b;
  b = b || { what: '', amount: '', paid_by: t.me, everyone: true };
  const on = sharers(b, t.people);
  sheet.innerHTML = `<form id="billForm" novalidate><div class="sheetbar"><button type="button" class="x" id="billNo" aria-label="Close">${icon('close', 24)}</button><h2>${isNew ? 'Add an expense' : 'Change expense'}</h2><button class="main">Save</button></div><p class="soft with">${isNew ? 'With you and: ' : 'In '}<b>${esc(t.name)}</b></p>
  <label for="bw">What was it for?</label><input id="bw" type="text" maxlength="60" value="${esc(b.what)}">
  <label for="ba">Amount in ₹</label><input id="ba" type="number" inputmode="decimal" min="1" max="9999999" step="0.01" value="${b.amount || ''}" placeholder="Leave empty if you don't know yet">
  <label for="bp">Who paid?</label><select id="bp"><option value="">Not known yet</option>${t.people.map(p => `<option value="${esc(p)}" ${p === b.paid_by ? 'selected' : ''}>${esc(who(t, p))}</option>`).join('')}</select>
  <label>Who shared it?</label>${b.exact_shares?.length ? `<p class="hint">Now: ${b.exact_shares.map(s => esc(who(t, s.name)) + ' ' + rupees(toPaise(s.amount))).join(', ')}. If you change the amount or the people, it is split equally.</p>` : ''}<div class="chips">${t.people.map(p => `<label><input type="checkbox" value="${esc(p)}" ${on.includes(p) || b.exact_shares?.some(s => s.name === p) ? 'checked' : ''}>${esc(who(t, p))}</label>`).join('')}</div>
  <p class="err" id="billErr" role="alert"></p>${isNew ? '' : '<button type="button" class="wide" id="billDel">Delete bill</button>'}</form>`;
  const before = [...sheet.querySelectorAll('input:checked')].map(i => i.value).join('|');
  $('#billNo').onclick = () => sheet.close();
  if (!isNew) $('#billDel').onclick = () => {
    t.bills = t.bills.filter(x => x.id !== b.id);
    if (t.draft) t.draft.bills = t.draft.bills.filter(x => x.id !== b.id);
    sheet.close(); save(); render();
  };
  $('#billForm').onsubmit = e => {
    e.preventDefault();
    const what = $('#bw').value.trim(), amount = Number($('#ba').value), people = [...sheet.querySelectorAll('input:checked')].map(i => i.value);
    const bad = m => { $('#billErr').textContent = m; };
    if (!what) return bad('Please write what it was for.');
    if ($('#ba').value && !(amount > 0 && amount < 1e7)) return bad('Please write a right amount, or leave it empty.');
    if (!people.length) return bad('Please choose who shared it.');
    const same = amount === b.amount && people.join('|') === before;
    const open = !amount || !$('#bp').value;
    Object.assign(b, { what, amount: amount || null, at_most: open ? amount || b.at_most || null : null, paid_by: $('#bp').value || null, currency: 'INR', sure: 'sure', parked: open, same_as: null, split_said: true });
    if (!same || !b.exact_shares?.length) Object.assign(b, { exact_shares: [], everyone: people.length === t.people.length, split_between: people.length === t.people.length ? [] : people });
    if (!open && t.bills.includes(b)) b.added ||= new Date().toISOString(); // its 7 days start when the bill is complete
    if (isNew) { b.id = uid(); if (t.draft) t.draft.bills.push(b); else t.bills.push({ ...b, added: open ? null : new Date().toISOString() }); }
    sheet.close(); save();
    if (current() !== t) go(`#/t/${t.id}`); else render();
  };
  place(); sheet.showModal();
}

// Moves the bills from the question screen into the trip.
function keep(t) {
  const now = new Date().toISOString(), d = t.draft;
  for (const b of d.bills) {
    const full = isComplete(b, t.people) && ready(b) && !b.parked;
    t.bills.push({ id: b.id, what: b.what, amount: full ? b.amount : null, at_most: full ? null : b.at_most || null, paid_by: b.paid_by, everyone: b.everyone, split_between: b.split_between || [], exact_shares: full ? b.exact_shares || [] : [], parked: !full, added: full ? now : null });
  }
  t.payments.push(...d.already_sent.map(({ from, to, amount }) => ({ from, to, amount })));
  t.more = d.more || [];
  delete t.draft;
  t.ready = true;
}

// ---------- Actions ----------
const acts = {
  resetSample() { trips = [sampleTrip(), sampleOld(), ...trips.filter(t => !t.sample)]; save(); go('#/t/sample'); },
  removeTrip(t) { if (confirm(`Remove "${t.name}" and its bills from this phone?`)) { trips = trips.filter(x => x !== t); save(); go('#/'); } },
  sampleNotes() { $('#notes').value = SAMPLE_NOTES; $('#notes').focus(); },
  edit(t, el) { openSheet(t, [...t.bills, ...draftBills(t)].find(b => b.id === el.dataset.id)); },
  addBill(t) { openSheet(t || trips.find(x => !x.sample) || trips[0], null); },
  throwDraft(t) { if (confirm('Throw away this list? Bills already saved in the trip will stay.')) { delete t.draft; save(); go(`#/t/${t.id}`); } },
  again(t) { delete t.draft; save(); go(`#/t/${t.id}/paste`); },
  dropSent(t, el) { t.draft.already_sent.splice(+el.dataset.i, 1); save(); render(); },
  saveDraft(t) { keep(t); save(); go(`#/t/${t.id}`); },
  markPaid(t, el) { const x = saved(t).now[+el.dataset.i]; if (x) t.payments.push({ from: x.from, to: x.to, amount: x.paise / 100, marked: new Date().toISOString() }); save(); render(); say('Marked as paid'); },
  paidAll(t, el) { for (const x of saved(t).transfers.filter(x => x.from === el.dataset.v)) t.payments.push({ from: x.from, to: x.to, amount: x.paise / 100, marked: new Date().toISOString() }); save(); render(); say('Marked as paid'); },
  allIn(t, el) { const d = t.draft || t; d.more = (d.more || []).filter(n => n !== el.dataset.v); save(); render(); },
  undoPaid(t, el) { t.payments.splice(+el.dataset.i, 1); save(); render(); },
  async copy(t, el) { try { await navigator.clipboard.writeText(totalText(t)); el.textContent = 'Copied'; say('Copied'); } catch { sheet.innerHTML = `<label for="ct">Copy this text</label><textarea id="ct" readonly>${esc(totalText(t))}</textarea><button class="main" id="cx">Close</button>`; $('#cx').onclick = () => sheet.close(); sheet.showModal(); $('#ct').select(); place(); } }
};
// Answers to the question on top of the list. Each one changes the bill by a fixed rule.
const answers = {
  nameYes(t, q) {
    t.people.push(q.name);
    for (const b of t.draft.bills) {
      if (!b.paid_by && sameName(b.paid_hint, q.name)) b.paid_by = q.name;
      if (b.split_hint?.some(n => sameName(n, q.name))) b.split_between.push(q.name);
    }
  },
  nameNo() {},
  sameYes(t, q) { t.draft.bills = t.draft.bills.filter(b => b !== q.bill); },
  sameNo(t, q) { q.bill.same_as = null; },
  checkYes(t, q) { q.bill.sure = 'sure'; },
  payer(t, q, el) { q.bill.paid_by = el.dataset.v; },
  missYes(t, q) { t.draft.bills.push({ id: uid(), what: q.miss.what, quote: q.miss.quote, amount: null, currency: 'INR', paid_by: null, everyone: true, split_between: [], split_said: false, exact_shares: [], sure: 'sure', same_as: null }); },
  missNo() {},
  noIdea() {},
  noMore(t) { t.draft.more = []; },
  later(t, q) { if (q.bill) { q.bill.parked = true; if (q.kind === 'payer' && q.bill.amount) q.bill.at_most = q.bill.amount; } else { answers.missYes(t, q); t.draft.bills.at(-1).parked = true; } }
};
function answer(t, fn) {
  const q = openQuestions(t)[0];
  if (!q) return;
  fn(q);
  if (q.kind === 'most' || !q.bill?.parked) t.draft.done.push(q.id);
  save(); render();
  const h = $('#ask h2') || $('main .card h2'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); toTop(); }
}

// On a laptop the small window slides up inside the phone, at the phone's own size.
function place() {
  const d = $('.device').getBoundingClientRect(), k = Number(getComputedStyle($('.stage')).getPropertyValue('--k')) || 1, edge = 10 * k;
  sheet.style.cssText = matchMedia('(min-width:900px)').matches ? `zoom:${k};margin:0;left:${(d.left + edge) / k}px;width:${(d.width - 2 * edge) / k}px;top:auto;bottom:${(innerHeight - d.bottom + edge) / k}px;height:${(d.height - 2 * edge) / k - 62}px;max-height:none;border-radius:14px 14px 46px 46px;padding-bottom:34px` : '';
}
addEventListener('resize', () => { if (sheet.open) place(); });
const toTop = () => { $('.screen').scrollTop = 0; window.scrollTo(0, 0); };

// ---------- The steps beside the phone ----------
// Steps 3 to 5 use a saved AI answer for the sample trip, so a visitor can jump there at once.
function jump(step) {
  const t = sampleTrip();
  trips = [t, sampleOld(), ...trips.filter(x => !x.sample)];
  if (step === 2) t.text = SAMPLE_NOTES;
  if (step > 2) {
    t.draft = structuredClone({ ...SAMPLE_ANSWER, done: [], more: [], by: 'ai', dropped: 0 });
    for (const b of [...t.draft.bills, ...t.draft.missing]) b.id = uid();
  }
  if (step > 3) {
    const d = t.draft;
    d.bills = d.bills.filter(b => !b.same_as);
    for (const b of d.bills) if (b.amount) b.sure = 'sure'; else b.parked = true;
    d.bills.push({ id: uid(), what: d.missing[0].what, quote: d.missing[0].quote, amount: null, at_most: 4000, currency: 'INR', paid_by: 'Dev', everyone: true, split_between: [], exact_shares: [], sure: 'sure', same_as: null, parked: true });
    d.done = ['more', ...d.missing.map(m => m.id)];
  }
  if (step > 4) keep(t);
  save(); go(['', '#/', '#/t/sample/paste', '#/t/sample/review', '#/t/sample/total', '#/t/sample'][step]);
}
function markStep() {
  const [, page, , sub] = location.hash.split('/'), t = current();
  const n = page !== 't' ? 1 : sub === 'paste' ? 2 : sub === 'review' ? 3 : sub === 'total' ? 4 : t?.ready ? 5 : 1;
  document.querySelectorAll('[data-step]').forEach(b => +b.dataset.step === n ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
}
document.querySelector('.side').addEventListener('click', e => { const b = e.target.closest('[data-step]'); if (b) jump(+b.dataset.step); });

const current = () => trips.find(t => t.id === location.hash.split('/')[2]);
app.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const t = current(), a = el.dataset.act;
  if (answers[a]) answer(t, q => answers[a](t, q, el)); else acts[a]?.(t, el);
});
app.addEventListener('submit', e => {
  const f = e.target.dataset.form;
  if (!f) return;
  e.preventDefault();
  const t = current();
  if (f === 'amount' || f === 'most') {
    const v = Number(e.target.querySelector('input').value);
    if (!(v > 0 && v < 1e7)) return e.target.querySelector('input').focus();
    answer(t, q => Object.assign(q.bill, f === 'most' ? { at_most: v } : { amount: v, sure: 'sure', currency: 'INR', exact_shares: [] }));
  }
  if (f === 'more') { const p = [...e.target.querySelectorAll('input:checked')].map(i => i.value); answer(t, () => { t.draft.more = p; }); }
  if (f === 'split') {
    const p = [...e.target.querySelectorAll('input:checked')].map(i => i.value);
    if (p.length) answer(t, q => Object.assign(q.bill, { split_between: p, split_said: true }));
  }
});

function render() {
  const [, page, id, sub] = location.hash.split('/');
  const t = page === 't' && trips.find(x => x.id === id);
  if (t) ({ paste, review, total }[sub] || trip)(t); else ({ new: newTrip, friends, activity, about }[page] || home)();
  markStep();
  $('.device').style.setProperty('--top', t && !sub ? cover(t.id).color : '#212224');
}
addEventListener('hashchange', () => { if (sheet.open) sheet.close(); render(); toTop(); });
render();
