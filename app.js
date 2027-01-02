// The screens: trips, one trip, paste notes, answer questions, totals.
// Author: Syed Ibrahim Quadri
import { payNow, settledBills, closing, daysLeft, questions, tidy, rupees, toPaise, shares, sharers, isComplete, sameName } from '/lib/money.js';
import { groupMessage } from '/lib/message.js';
import { sampleTrip, sampleOld, SAMPLE_NOTES, SAMPLE_ANSWER, SAMPLE_HINTS } from '/sample.js';
import { icon, billIcon, billKind, cover } from '/icons.js';

// A page kept by the browser from before versions asks for this file without one. Get the new page, once.
if (!new URL(import.meta.url).searchParams.get('v')) { try { if (!sessionStorage.getItem('fresh')) { sessionStorage.setItem('fresh', '1'); fetch('/', { cache: 'reload' }).then(() => location.reload()); } } catch { /* private mode */ } }

const KEY = 'trip-bill-maker-2';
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
let seen = location.hash.length > 2; // the intro shows each time the site is opened, but not when a page inside a trip is refreshed
const markSeen = () => { seen = true; };
const begun = t => !t.sample || (t.id === 'sample' && !!(t.draft || t.ready || t.text)); // a trip the person has started

const who = (t, n) => n === t.me ? 'You' : n;
const whom = (t, n) => n === t.me ? 'you' : n;
const draftBills = t => t.draft?.bills || [];
const openQuestions = t => t.draft ? questions(t.people, t.draft.bills, t.draft.new_names) : [];
const allPayments = t => [...t.payments, ...(t.draft?.already_sent || [])];
const ready = b => !b.same_as && b.sure !== 'check';
const mayHave = t => t.draft ? t.draft.more || [] : t.more || [];
const result = t => payNow(t.people, [...t.bills, ...draftBills(t).map(b => ready(b) ? b : { ...b, parked: true })], allPayments(t), mayHave(t));
const saved = t => payNow(t.people, t.bills, t.payments, t.more || []);
const groupText = (t, r) => groupMessage(t.name, t.me, r, mayHave(t));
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
const top = (title, show) => `<header class="top">${show ? '' : `<h1 class="sr">${title}</h1>`}${title === 'Groups' || title === 'Friends' ? `<a class="tool" href="#/search" aria-label="Search">${icon('search', 24)}</a>${title === 'Groups' ? `<a class="tool" href="#/new" aria-label="Start a new group">${icon('addgroup', 24)}</a>` : `<button class="tool" data-act="addFriend" aria-label="Add a friend">${icon('addfriend', 25)}</button>`}` : ''}</header>${show ? `<h1 class="title">${title}</h1>` : ''}`;
const TABS = [['', 'groups', 'Groups'], ['friends', 'friend', 'Friends'], ['activity', 'activity', 'Activity'], ['about', 'account', 'Account']];
// The bottom bar, with the round "Add expense" button above it, where a Splitwise user looks for it.
const tabs = (on, add = true) => `<nav class="tabs" aria-label="Main">${add ? `<button class="fab" data-act="addBill">${icon('bill', 18)} Add expense</button>` : ''}${TABS.map(([h, i, n]) => `<a href="#/${h}" ${h === on ? 'aria-current="page"' : ''}>${i === 'account' ? `<span class="me">${cover('me').svg()}</span>` : icon(i, 24)}<span>${n}</span></a>`).join('')}</nav>`;
// A short guide on top of each screen: which step this is, and the one thing to do now.
const coach = (n, text) => `<div class="coach"><div class="dots" role="img" aria-label="Step ${n} of 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i < n ? 'past' : i === n ? 'on' : ''}"></i>`).join('')}<b>Step ${n} of 5</b></div><p>${text}</p></div>`;
const foot = body => `<div class="foot">${body}</div>`; // the main button, always in the same place at the bottom
const thumb = t => `<span class="cover" aria-hidden="true">${cover(t.id).svg()}${icon('plane', 34)}</span>`;
const owesLine = (t, x) => `<small>${x.to === t.me ? `${esc(x.from)} owes you <b class="good">${rupees(x.paise)}</b>` : `You owe ${esc(x.to)} <b class="owe">${rupees(x.paise)}</b>`}</small>`;
const mineOnly = (t, r) => r.transfers.filter(x => x.from === t.me || x.to === t.me);
const net = (v, me = true) => v > 0 ? `${me ? 'you are owed' : 'gets back'} <b class="good">${rupees(v)}</b>` : v < 0 ? `${me ? 'you owe' : 'owes'} <b class="owe">${rupees(-v)}</b>` : 'settled up';

// ---------- Screens ----------
function welcome() {
  const line = (i, h, x) => `<li><span class="ic">${icon(i, 24)}</span><span class="grow"><b>${h}</b><small>${x}</small></span></li>`;
  app.innerHTML = `<main class="welcome"><h1>Back from a trip? See who can pay you now.</h1><p>You paid first. Now everyone waits, because one or two bills are missing.</p>
  <ul>${line('chat', 'Paste your trip chat', 'Messy is fine. The AI finds the bills in it.')}${line('info', 'Answer a question or two', 'Only about what is not clear.')}${line('check', 'See who can pay you now', 'And what is needed for the other bills.')}</ul>
  <p class="you"><b>In the sample, you are Kabir.</b> You went to Goa with Riya, Arjun, Meera and Dev. You paid for the villa.</p></main>
  ${foot(`${trips.some(begun) ? '<button class="main" data-act="goOn">Go on with my trip</button><button class="wide" data-act="startSample">Start the sample trip again</button>' : '<button class="main" data-act="startSample">Try the sample trip</button>'}<button class="wide" data-act="startOwn">Use my own trip</button><p class="tiny">Student concept. Not made by Splitwise.</p>`)}`;
}

function search() {
  app.innerHTML = `${bar('#/', 'Groups', 'Search')}<main><label class="sr" for="find">Search groups, friends and bills</label><input id="find" type="text" maxlength="40" autocomplete="off" placeholder="Search groups, friends or bills"><div id="found"></div></main>`;
  const show = () => {
    const q = $('#find').value.trim().toLowerCase(), hit = x => x.toLowerCase().includes(q), out = [];
    if (q) for (const t of trips) {
      if (hit(t.name)) out.push(`<li><a class="row" href="#/t/${t.id}">${thumb(t)}<span class="grow"><b>${esc(t.name)}</b><small>Group</small></span></a></li>`);
      for (const n of t.people) if (n !== t.me && hit(n)) out.push(`<li><a class="row" href="#/t/${t.id}">${face(t, n)}<span class="grow"><b>${esc(n)}</b><small>Friend in ${esc(t.name)}</small></span></a></li>`);
      for (const b of t.bills) if (hit(b.what)) out.push(`<li><a class="row" href="#/t/${t.id}"><span class="ic">${billIcon(b.what)}</span><span class="grow"><b>${esc(b.what)}</b><small>Bill in ${esc(t.name)}</small></span><span class="amt">${amount(b)}</span></a></li>`);
    }
    $('#found').innerHTML = !q ? '<p class="soft">Type a name, like "Riya" or "Dinner".</p>' : out.length ? `<ul class="list">${out.join('')}</ul>` : `<p class="soft">Nothing found for "${esc($('#find').value.trim())}".</p>`;
  };
  $('#find').oninput = show; show(); $('#find').focus();
}

const FILTERS = { all: 'all groups', open: 'groups with money left to pay', done: 'groups that are settled up' };
let show = 'all';
function home() {
  const all = trips.map(t => [t, saved(t)]), some = all.filter(([, r]) => show === 'all' || (show === 'open') === !!(r.transfers.length || r.waiting.length)), sum = all.reduce((a, [t, r]) => a + r.per[t.me].net, 0);
  const next = trips.find(t => t.draft) || trips.find(t => t.bills.length && !t.ready);
  app.innerHTML = `${top('Groups')}<main class="withfab"><div class="overrow"><p class="overall">Overall, ${net(sum)}</p>${trips.length ? `<button class="tool" data-act="filter" aria-label="Choose which groups to show">${icon('filter', 24)}</button>` : ''}</div>
  ${next ? `${next.sample ? coach(next.draft ? 3 : 1, next.draft ? 'You have started the Goa trip. Press the button to go on.' : 'You are Kabir. You paid first in Goa, and some bills are not in the app yet.') : ''}<a class="promo" href="#/t/${next.id}/${next.draft ? 'review' : 'paste'}"><span><b>Back from ${esc(next.name.replace(/ trip$/i, ''))}?</b><span>Find the missing bills in your trip chat, and see who can pay you now.</span><em>${next.draft ? 'Go on' : 'Start'} ${icon('next', 16)}</em></span><span class="pfaces">${next.people.filter(p => p !== next.me).slice(-3).map(p => face(next, p)).join('')}</span></a>` : ''}
  ${trips.length ? '' : '<p class="soft">You have no groups yet.</p>'}
  ${trips.length && show !== 'all' ? `<p class="soft">Showing: ${FILTERS[show]}. <button class="link" data-act="showAll">Show all</button></p>${some.length ? '' : '<p>No group here.</p>'}` : ''}
  <ul class="list groups">${some.map(([t, r]) => { const v = r.per[t.me].net, lines = mineOnly(t, r).slice(0, 2), word = !t.bills.length ? 'no expenses' : t.ready && !r.transfers.length && !r.waiting.length ? 'settled up' : v > 0 ? 'you are owed' : v < 0 ? 'you owe' : 'settled up'; return `<li><a class="row" href="#/t/${t.id}">${thumb(t)}<span class="grow"><b>${esc(t.name)}</b>${lines.length ? lines.map(x => owesLine(t, x)).join('') : `<small>${word}</small>`}</span>${v ? `<span class="amt ${v > 0 ? 'good' : 'owe'}"><small>${word}</small>${rupees(Math.abs(v))}</span>` : ''}</a></li>`; }).join('')}</ul>
  <p class="center"><a class="btn" href="#/new">${icon('addgroup', 20)} Start a new group</a></p><p class="center"><button class="link" data-act="intro">How this works</button></p><p class="tiny">Student concept. Not made by Splitwise.</p></main>${tabs('')}`;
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
  <div class="row who"><span class="me big-me" aria-hidden="true">${cover('me').svg()}</span><span class="grow"><b>Kabir</b><small>Made-up person for the sample trip</small></span></div>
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
  ${part('groups', 'How it helps a bill get fully paid', `<p>A bill goes through 5 steps. Our goal: more bills fully paid within 7 days of being added.</p><ol class="steps">${[['Add the bill', 'Paste messy notes. The AI finds the bills that are not in the app yet.'], ['See the bill', 'You see every bill and what each friend owes. You get a ready message for the group. Friends see it when you copy it and post it.'], ['Agree on the amount', 'You are asked about unclear amounts. Each total shows the bills behind it.'], ['Pay', 'You see who can pay now, how much is safe, and what closes the rest. The tool does not move money.'], ['Mark as paid', 'You mark who has paid. Each bill shows its days left out of 7, or that it is fully paid.']].map(([h, x]) => `<li><b>${h}</b><p class="small soft">${x}</p></li>`).join('')}</ol>`)}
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
    const friends = $('#fr').value.split(/[,\n]| and /).map(clean).filter(Boolean), twice = friends.find((n, i) => friends.findIndex(x => sameName(x, n)) < i);
    if (me && twice) { $('#formErr').textContent = `Two friends are called ${twice}. Add a letter, like ${twice} S.`; return $('#fr').focus(); }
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
  const old = t.id === 'sample2'; // the finished sample trip needs no guide
  const settled = t.bills.length > 0 && !r.transfers.length && !t.draft && !r.waiting.length;
  const done = t.ready ? settledBills(t.people, t.bills, r.per) : [];
  const first = t.bills.map(b => b.added).filter(Boolean).sort()[0];
  const lastPaid = marked.map(p => p.marked).sort().pop();
  const soFar = t.ready && !r.waiting.length ? 'overall' : 'so far';
  const sub = !t.bills.length ? 'No expenses yet' : mine > 0 ? `You are owed <b class="good">${rupees(mine)}</b> ${soFar}` : mine < 0 ? `You owe <b class="owe">${rupees(-mine)}</b> ${soFar}` : 'You are settled up';
  const art = cover(t.id), list = t.bills.filter(b => b.added || !t.ready).sort((a, b) => (b.added || '9').localeCompare(a.added || '9'));
  const month = b => b.added ? new Date(b.added).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : 'Still open';
  const all = t.bills.length, gaps = r.waiting.length;
  const guide = t.draft ? [3, 'Finish the questions first. Then you will see who can pay now.'] : !t.ready ? [1, t.sample ? 'These 3 bills are in the app. The others are still in the trip chat.' : 'Paste your trip chat, and the tool finds the bills in it.'] : settled ? [5, `<b>Finished!</b> All ${all} bills are fully paid.`] : r.now.length ? [5, gaps ? 'When a friend pays you, press <b>Mark paid</b>.' : 'The last small amounts. Press <b>Mark paid</b> when a friend pays.'] : gaps ? [5, `Good. Now fill in ${gaps === 1 ? 'the missing amount' : `the ${gaps} missing amounts`} below.`] : [5, 'See what is left below.'];
  const debts = settled || (t.ready && !t.draft && r.now.length) ? [] : mineOnly(t, r), few = debts.length > 4 ? 3 : 4;
  app.innerHTML = `<header class="hero"><div class="art">${art.banner()}<a class="round" href="#/" aria-label="Back to Groups">${icon('back')}</a><button class="round" data-act="settings" aria-label="Group settings">${icon('gear')}</button><h1>${esc(t.name)}</h1></div><p class="lead">${sub}</p>${debts.slice(0, few).map(x => owesLine(t, x)).join('')}${debts.length > few ? `<small>and ${debts.length - few} more</small>` : ''}</header><main class="withfab">
  ${t.ready && !t.draft ? `<div class="pills"><a class="btn" href="#/t/${t.id}/total">Balances</a>${groupText(t, r) ? '<button data-act="groupMsg">Group message</button>' : ''}<a class="btn" href="#/t/${t.id}/paste">More notes</a></div>` : ''}
  ${old ? '' : coach(...guide)}
  ${t.draft ? `<section class="card go"><h2>${openQuestions(t).length ? plural(openQuestions(t).length, 'question') + ' left' : 'All questions are answered'}</h2><a class="btn main" href="#/t/${t.id}/review">Go on</a></section>` : ''}
  ${settled ? `<section class="card go done">${icon('check', 32)}<h2>Everyone has paid</h2><p>${t.bills.length === 1 ? 'The bill is' : `All ${t.bills.length} bills are`} fully paid. ${lastPaid && first ? `Done ${daysSince(first) - daysSince(lastPaid) < 1 ? 'on the same day the first bill was added' : plural(daysSince(first) - daysSince(lastPaid), 'day') + ' after the first bill was added'}.` : 'No money is left to pay.'}</p>${t.id === 'sample' ? '<p class="row2"><a class="btn main" href="#/new">Use my own trip</a><button data-act="resetSample">Start the sample again</button></p>' : ''}</section>`
    : t.draft ? '' : t.ready ? payBlock(t, r, true)
    : `<section class="card go"><h2>Some bills are missing?</h2><p>They are often in your trip chat. Paste it, and see who can pay you now.</p><a class="btn main" href="#/t/${t.id}/paste">Paste the trip chat</a></section>`}
  ${list.map((b, i) => (i && month(b) === month(list[i - 1]) ? '' : `${i ? '</ul>' : ''}<div class="headrow"><h2>${month(b)}</h2>${!i && t.ready && !t.draft ? `<span>${done.length} of ${t.bills.length} fully paid</span>` : ''}</div><ul class="list bills">`) + billRow(t, b, done.includes(b))).join('')}${list.length ? '</ul>' : ''}
  ${marked.length ? `<h2>Marked as paid</h2><ul class="list">${t.payments.map((p, i) => p.marked ? `<li class="row">${face(t, p.from)}<span class="grow"><b>${esc(who(t, p.from))} paid ${esc(whom(t, p.to))}</b><small>${rupees(toPaise(p.amount))}, ${ago(p.marked)}</small></span><button class="link" data-act="undoPaid" data-i="${i}">Undo</button></li>` : '').join('')}</ul>` : ''}
  ${t.ready && !t.draft && r.transfers.length ? '<p class="gap"><button class="link" data-act="otherPaid">Someone paid a different amount</button></p>' : ''}</main>${tabs('', !(t.ready && !t.draft && r.now.length))}`;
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
    ${free ? `<details class="more"><summary>Can more bills be finished today?</summary><p>Yes. If ${esc(names(t, r.wait.map(w => w.name)))} ${r.wait.length === 1 && r.wait[0].name !== t.me ? 'pays' : 'pay'} the full ${rupees(r.wait.reduce((a, w) => a + w.owed, 0))}, ${c.all} of ${c.count} bills are fully paid. Friends pay ${r.wait.length === 1 ? esc(whom(t, r.wait[0].name)) : 'them'} back for the missing bills later.</p>${mark ? `<div class="row2">${r.wait.map(w => `<button data-act="paidAll" data-v="${esc(w.name)}">${esc(who(t, w.name))} paid all ${rupees(w.owed)}</button>`).join('')}</div>` : ''}</details>` : ''}</section>` : '';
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
  ${mark && r.now.length > 1 ? '<button class="wide" data-act="markAll">Mark all of these as paid</button>' : ''}<p class="small soft">${open ? 'These amounts are safe for the bills we know about.' : full ? 'Every bill is in. After this, all bills are fully paid.' : 'Every bill is in.'}</p>` : `${c.done.length ? `<p class="big">${c.done.length} of ${plural(c.count, 'bill')}</p><p class="bigsub">${c.done.length === 1 ? 'is' : 'are'} fully paid.</p><div class="meter" role="img" aria-label="${pct} percent"><i style="width:${pct}%"></i></div>` : ''}<h2>${payTitle(t, r)}</h2><p>${r.wait.length || r.waiting.length ? (t.payments.some(p => p.marked) ? 'Now fill in what is missing below.' : 'Fill in what is missing below first.') : 'All is even for now.'}</p>`}</section>
  ${left && open ? `<h2>What the other ${left === 1 ? 'bill needs' : `${left} bills need`}</h2>${closeSteps(t, r, c, mark)}` : ''}
  ${mayHave(t).length ? `<h2>May have more bills</h2><ul class="list">${mayHave(t).map(n => `<li class="row">${face(t, n, 'late')}<span class="grow">${esc(who(t, n))}</span><button data-act="allIn" data-v="${esc(n)}">No more bills</button></li>`).join('')}</ul>` : ''}`;
}

function paste(t) {
  if (busy === t.id) { app.innerHTML = `${bar('', '', t.name)}<main><div class="load" role="status"><i></i><b>Reading your notes…</b><p class="soft" id="wait">This takes a few seconds.</p></div></main>`; setTimeout(() => { const w = $('#wait'); if (w) w.textContent = 'The AI is a bit busy. Your notes are safe. Please wait a little more.'; }, 7000); return; }
  if (t.id === 'sample' && !t.text && !t.ready && !t.draft) t.text = SAMPLE_NOTES;
  app.innerHTML = `${bar(`#/t/${t.id}`, t.name, 'Paste your trip chat')}<form id="pasteForm"><main>${coach(2, t.text === SAMPLE_NOTES ? 'We put the Goa trip chat here for you. Press the green button.' : 'Copy your trip chat or notes and paste them here.')}
  <label for="notes">Trip chat, phone notes or card bill lines</label><p class="hint" id="nh">Messy is fine. English, Hindi or a mix is fine.<br>Paste only the part about money. Leave out private things.</p>
  <textarea id="notes" maxlength="12000" aria-describedby="nh" placeholder="Arjun: petrol 900 + toll 240 maine diya&#10;Meera: lunch ka 2.4k mere card se gaya, dev wasn't there&#10;Dev: snacks maine liye, 600 or 700, check karna padega">${esc(t.text || '')}</textarea>
  <p class="err" id="formErr" role="alert">${esc(t.error || '')}</p>
  ${t.id === 'sample' && t.text !== SAMPLE_NOTES ? '<p><button type="button" data-act="sampleNotes">Use the sample chat</button></p>' : ''}
  <p class="small soft">Google's AI reads this. We don't save it on our side, and we hide phone and card numbers first.</p></main>
  ${foot('<button class="main">Find the bills</button>')}</form>`;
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
  // If the AI is busy, the sample still works with the answer the same AI gave before. The screen says so.
  const savedAnswer = t.id === 'sample' && text.trim() === SAMPLE_NOTES.trim() && (err || j.by === 'rules');
  if (savedAnswer) { err = ''; j = { ...structuredClone(SAMPLE_ANSWER), by: 'saved' }; }
  if (!err && !j.bills.length && !j.missing.length && !j.already_sent.length) err = 'We found no shared bills in these notes. Try lines like "petrol 900 Arjun".';
  if (err) { t.error = err; save(); return render(); }
  const d = putIn(t, j);
  d.by = j.by; d.why = j.why || ''; d.dropped = j.dropped || 0;
  t.draft = d; t.text = ''; save();
  say('Your chat is read');
  const back = `#/t/${t.id}/`;
  if (location.hash === back + 'paste') go(back + 'review');
}

// Puts an AI answer into the list of this trip. Things the notes mention without a bill become open bills.
function putIn(t, j) {
  const d = t.draft ||= { bills: [], dupes: [], left_out: [], already_sent: [], new_names: [], more: [...(t.more || [])] };
  const found = [...j.bills, ...j.missing.map(m => ({ what: m.what, quote: m.quote, amount: null, currency: 'INR', paid_by: null, everyone: true, split_between: [], split_said: false, exact_shares: [], sure: 'sure', same_as: null, missing: true }))].map(b => ({ ...b, id: uid() }));
  const x = tidy(t.people, found, [...t.bills, ...d.bills]);
  d.bills.push(...x.bills); d.dupes.push(...x.dupes);
  for (const k of ['left_out', 'already_sent']) for (const y of j[k]) if (![...d[k], ...(k === 'already_sent' ? t.payments : [])].some(z => k === 'left_out' ? z.quote === y.quote : z.from === y.from && z.to === y.to && z.amount === y.amount)) d[k].push(y);
  d.new_names = [...new Set([...d.new_names, ...j.new_names])].filter(n => !t.people.some(p => sameName(p, n)));
  d.more = [...new Set([...d.more, ...(j.may_have_more || [])])];
  d.total = questions(t.people, d.bills, d.new_names).length;
  return d;
}

function review(t) {
  if (!t.draft) return go(`#/t/${t.id}`);
  const d = t.draft, qs = openQuestions(t), q = qs[0];
  const clear = d.bills.filter(b => !b.parked && ready(b) && isComplete(b, t.people)), not = d.bills.filter(b => b.parked && !b.same_as);
  const at = Math.max(1, (d.total || qs.length) - qs.length + 1), of = Math.max(d.total || 0, qs.length);
  const more = (n, name, body) => n ? `<details class="more"><summary>${name} (${n})</summary>${body}</details>` : '';
  app.innerHTML = `${bar(`#/t/${t.id}`, t.name, q ? `Question ${at} of ${of}` : 'Your bills')}<main>
  ${coach(3, q ? `${d.by === 'rules' ? 'We' : 'The AI'} found ${plural(clear.length, 'clear bill')}. ${qs.length === 1 ? 'One thing needs' : `${qs.length} things need`} your help.` : 'No more questions. Press the green button.')}
  ${d.by === 'saved' ? '<p class="note">The AI is busy now. So this is the answer the same AI gave earlier for this sample chat.</p>' : ''}
  ${d.by === 'rules' ? `<p class="note"><b>${esc(d.why)}</b> So we made a simple list from the lines with numbers. Please check each one. <button class="link" data-act="again">Throw this away and paste again</button></p>` : ''}
  ${d.dropped ? `<p class="note">We left out ${plural(d.dropped, 'bill')} because we could not find the words in your notes. Please check that nothing is missing.</p>` : ''}
  ${q ? ask(t, q) : `<section class="card go"><h2>${!d.bills.length ? 'No new bills in this chat' : not.length ? `${plural(not.length, 'bill')} still missing something. That is fine.` : 'Every bill is clear'}</h2><p>${!d.bills.length ? 'Your trip stays as it was.' : not.length ? 'The other bills do not have to wait for it.' : 'Now see what each friend pays.'}</p></section>`}
  ${more(clear.length, 'Clear bills', `<ul class="list">${clear.map(b => foundRow(t, b)).join('')}</ul>`)}
  ${more(not.length, 'Missing something', `<ul class="list">${not.map(b => foundRow(t, b)).join('')}</ul>`)}
  ${more(d.dupes.length, 'Already in your trip', `<ul class="list">${d.dupes.map(b => `<li class="row"><span class="ic">${billIcon(b.what)}</span><span class="grow"><b>${esc(b.what)} ${amount(b)}</b><small>“${esc(b.quote)}”</small></span><button data-act="notDupe" data-id="${b.id}">Add anyway</button></li>`).join('')}</ul>`)}
  ${more(d.already_sent.length, 'Already paid back', `<ul class="list">${d.already_sent.map((s, i) => `<li class="row">${face(t, s.from)}<span class="grow"><b>${esc(who(t, s.from))} sent ${esc(whom(t, s.to))} ${rupees(toPaise(s.amount))}</b><small>“${esc(s.quote)}”</small></span><button data-act="dropSent" data-i="${i}">Remove</button></li>`).join('')}</ul>`)}
  ${more(d.left_out.length, 'Left out, not a trip bill', `<ul class="list">${d.left_out.map(l => `<li class="row"><span><q>${esc(l.quote)}</q><small>${esc(l.why)}</small></span></li>`).join('')}</ul>`)}
  <p class="row2 gap"><button data-act="addBill">Add a bill</button><a class="btn" href="#/t/${t.id}/paste">Paste more</a></p>
  <button class="link" data-act="throwDraft">Throw this list away</button></main>
  ${foot(q ? '<button class="wide" data-act="skip">Skip the questions</button>' : `<a class="btn main" href="#/t/${t.id}/total">See who can pay now</a>`)}`;
}

const hintFor = (t, b) => t.id === 'sample' && b ? SAMPLE_HINTS.find(h => h.match.test(b.what)) : null;
// One card for one thing. A bill asks only for what is missing.
function ask(t, q) {
  const head = `<h2 tabindex="-1">${esc(q.text)}</h2>${q.why ? `<p>${esc(q.why)}</p>` : ''}${q.quote ? `<p class="quote"><small>From your chat</small>“${esc(q.quote)}”</p>` : ''}`;
  const card = body => `<section class="card ask" id="ask">${head}${body}</section>`;
  if (q.kind === 'name') return card(`<div class="row2"><button class="main" data-act="nameYes">Yes, add ${esc(q.name)}</button><button data-act="nameNo">No</button></div>`);
  if (q.kind === 'same') return card(`<div class="row2"><button class="main" data-act="sameYes">Yes, same bill</button><button data-act="sameNo">No, another bill</button></div>`);
  const b = q.bill, n = q.need, h = hintFor(t, b);
  const pick = (type, on) => `<div class="chips">${t.people.map(p => `<label><input type="${type}" name="${type === 'radio' ? 'payer' : 'split'}" value="${esc(p)}" ${on ? 'checked' : ''}>${esc(who(t, p))}</label>`).join('')}</div>`;
  return card(`${h ? `<div class="hintbox"><p><b>Sample answer:</b> ${h.text}</p><button class="main" data-act="useHint">Use this answer</button></div>` : ''}
  <form data-form="fix" novalidate>
  ${n.payer ? `<fieldset><legend>Who paid?</legend>${pick('radio')}</fieldset>` : ''}
  ${n.amount || n.check ? `<label for="qa">How much, in rupees?</label><input id="qa" type="number" inputmode="decimal" min="1" max="9999999" step="0.01" value="${n.check ? b.amount : ''}" placeholder="${b.at_most > 0 ? 'Up to ' + b.at_most : 'For example 1200'}"><label class="tickline"><input type="checkbox" id="qm"> Not sure. This is the most it could be.</label>` : ''}
  ${n.split ? `<fieldset><legend>Who shared it?</legend>${pick('checkbox', true)}</fieldset>` : ''}
  <p class="err" id="askErr" role="alert"></p><button class="${h ? 'wide' : 'main'}">Save</button></form>
  <div class="row2 quiet"><button class="link" data-act="later">I don't know yet</button>${b.missing ? '<button class="link" data-act="notBill">Nobody paid for it</button>' : ''}</div>`);
}

function total(t) {
  if (openQuestions(t).length) return go(`#/t/${t.id}/review`);
  const r = result(t), waits = r.wait.map(w => w.name);
  const friends = [...t.people].sort((a, b) => r.per[a].net - r.per[b].net);
  app.innerHTML = `${bar(t.draft ? `#/t/${t.id}/review` : `#/t/${t.id}`, t.draft ? 'Bills' : t.name, 'Who can pay now', `${t.people.length} people spent ${rupees(r.total)}${r.waiting.length ? ' so far' : ''}`)}<main>
  ${coach(4, r.now.length ? 'This is the answer: who can pay you today, and what the other bills need.' : 'Nobody can safely pay yet. See below what is missing.')}
  ${payBlock(t, r, false)}
  <details class="more"><summary>Does anyone have more bills to share?</summary><p class="small soft">Tick them. They should wait, because their bills can change what they owe.</p><div class="chips">${t.people.map(p => `<label><input type="checkbox" data-more="${esc(p)}" ${mayHave(t).includes(p) ? 'checked' : ''}>${esc(who(t, p))}</label>`).join('')}</div></details>
  <h2>Why this amount?</h2><p class="soft small">Tap a name to see every bill behind it.</p>
  ${friends.map(p => { const x = r.per[p]; return `<details><summary>${face(t, p)}<span class="grow"><b>${esc(who(t, p))}</b><u>See the bills</u></span><span class="amt ${x.net > 0 ? 'good' : ''}">${rupees(Math.abs(x.net))}<br><small>${x.net > 0 ? (p === t.me ? 'get back' : 'gets back') : x.net < 0 ? waits.includes(p) ? 'not final' : 'to pay' : 'all square'}</small></span></summary>
  <table>${x.lines.map(l => `<tr><td>${esc(l.what)} <small>${l.exact ? 'own amount' : l.ways === 1 ? 'only for ' + esc(whom(t, p)) : `${rupees(l.of)} ÷ ${l.ways}`}</small></td><td>${rupees(l.share)}</td></tr>`).join('')}
  <tr class="sum"><td>${p === t.me ? 'Your' : 'Their'} part of the trip</td><td>${rupees(x.share)}</td></tr>
  ${x.paid ? `<tr><td>Paid for bills</td><td>− ${rupees(x.paid)}</td></tr>` : ''}${x.sent ? `<tr><td>Already sent to friends</td><td>− ${rupees(x.sent)}</td></tr>` : ''}${x.got ? `<tr><td>Already got from friends</td><td>+ ${rupees(x.got)}</td></tr>` : ''}
  <tr class="sum"><td>${x.net > 0 ? 'Gets back' : 'Still to pay'}</td><td>${rupees(Math.abs(x.net))}</td></tr></table></details>`; }).join('')}
  <p class="gap"><button class="wide" data-act="copy">Copy the total as text</button></p><p class="small soft">You decide where to paste it. This tool sends nothing.</p></main>
  ${foot((groupText(t, r) ? `<button class="wide" data-act="groupMsg">${icon('chat', 20)} Get a message for your group</button>` : '') + (t.draft ? '<button class="main" data-act="saveDraft">Next: mark who has paid</button>' : `<a class="btn main" href="#/t/${t.id}">Mark who has paid</a>`))}`;
}

function totalText(t) {
  const r = result(t);
  return [`${t.name}: ${rupees(r.total)} in all${r.waiting.length ? ' (so far)' : ''}`, '', r.now.length ? 'Can pay now:' : '', ...r.now.map(x => `${x.from} → ${x.to}: ${rupees(x.paise)}`), ...(r.wait.length ? ['', 'Should wait:', ...r.wait.map(w => w.name + (w.safe ? ' (with the rest)' : ''))] : []), ...(r.waiting.length ? ['', 'Still open:', ...r.waiting.map(b => b.what + (b.paid_by ? `, paid by ${b.paid_by}` : ', we need to know who paid'))] : []), '', 'How we got here:',
    ...t.people.map(p => { const x = r.per[p]; return `${p}: part of the trip ${rupees(x.share)}${x.paid ? `, paid for bills ${rupees(x.paid)}` : ''}${x.sent ? `, already sent ${rupees(x.sent)}` : ''}${x.got ? `, already got ${rupees(x.got)}` : ''}`; }), '', 'Bills:',
    ...[...t.bills, ...draftBills(t).filter(ready)].filter(b => !b.parked && isComplete(b, t.people)).map(b => `${b.what} ${rupees(toPaise(b.amount))}, paid by ${b.paid_by}`)].join('\n');
}

// ---------- Change a bill ----------
function openSheet(t, b) {
  const isNew = !b, h = isNew ? null : hintFor(t, b);
  b = b || { what: '', amount: '', paid_by: t.me, everyone: true };
  const on = sharers(b, t.people);
  sheet.innerHTML = `<form id="billForm" novalidate><div class="sheetbar"><button type="button" class="x" id="billNo" aria-label="Close">${icon('close', 24)}</button><h2>${isNew ? 'Add an expense' : 'Change expense'}</h2><button class="main">Save</button></div>${isNew && trips.length > 1 && !current() ? `<label for="bg">Group</label><select id="bg">${trips.map(x => `<option value="${x.id}" ${x === t ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : `<p class="soft with">In <b>${esc(t.name)}</b></p>`}
  <label for="bw">What was it for?</label><input id="bw" type="text" maxlength="60" value="${esc(b.what)}">
  <label for="ba">Amount in ₹</label><input id="ba" type="number" inputmode="decimal" min="1" max="9999999" step="0.01" value="${b.amount || ''}" placeholder="Leave empty if you don't know yet">${h?.later && !b.amount ? `<div class="hintbox"><p><b>Sample answer:</b> ${rupees(h.later * 100)}</p><button type="button" id="bh">Use this</button></div>` : ''}
  <label for="bp">Who paid?</label><select id="bp"><option value="">Not known yet</option>${t.people.map(p => `<option value="${esc(p)}" ${p === b.paid_by ? 'selected' : ''}>${esc(who(t, p))}</option>`).join('')}</select>
  <label>Who shared it?</label>${b.exact_shares?.length ? `<p class="hint">Now: ${b.exact_shares.map(s => esc(who(t, s.name)) + ' ' + rupees(toPaise(s.amount))).join(', ')}. If you change the amount or the people, it is split equally.</p>` : ''}<div class="chips">${t.people.map(p => `<label><input type="checkbox" value="${esc(p)}" ${on.includes(p) || b.exact_shares?.some(s => s.name === p) ? 'checked' : ''}>${esc(who(t, p))}</label>`).join('')}</div>
  <p class="err" id="billErr" role="alert"></p>${isNew ? '' : '<button type="button" class="wide" id="billDel">Delete bill</button>'}</form>`;
  const before = [...sheet.querySelectorAll('input:checked')].map(i => i.value).join('|');
  $('#billNo').onclick = () => sheet.close();
  if ($('#bh')) $('#bh').onclick = () => { $('#ba').value = h.later; $('#billForm').requestSubmit(); };
  if ($('#bg')) $('#bg').onchange = e => openSheet(trips.find(x => x.id === e.target.value), null);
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
  place(); if (!sheet.open) sheet.showModal();
}

// A small form in the same window: a friend to add, or a payment of a different amount.
function smallSheet(title, body, onSave) {
  sheet.innerHTML = `<form id="sf" novalidate><div class="sheetbar"><button type="button" class="x" id="sx" aria-label="Close">${icon('close', 24)}</button><h2>${title}</h2><button class="main">Save</button></div>${body}<p class="err" id="se" role="alert"></p></form>`;
  $('#sx').onclick = () => sheet.close();
  $('#sf').onsubmit = e => { e.preventDefault(); const bad = onSave(); if (bad) $('#se').textContent = bad; else { sheet.close(); save(); render(); } };
  place(); sheet.showModal();
}
// The ready message. The user can change the words, then copies it and posts it.
function groupSheet(t) {
  sheet.innerHTML = `<div class="sheetbar"><button type="button" class="x" id="sx" aria-label="Close">${icon('close', 24)}</button><h2>Message for your group</h2><span class="x"></span></div>
  <label for="gm">You can change the words</label><textarea id="gm" class="bubble">${esc(groupText(t, result(t)))}</textarea>
  <button class="main" id="gc">Copy the message</button><p class="small soft gap" id="gs" role="status">Then paste it in your WhatsApp group. This tool sends nothing.</p>`;
  $('#sx').onclick = () => sheet.close();
  $('#gm').oninput = () => { $('#gc').textContent = 'Copy the message'; };
  $('#gc').onclick = async () => {
    const box = $('#gm'); let ok = true;
    try { await navigator.clipboard.writeText(box.value); } catch { box.focus(); box.select(); ok = document.execCommand('copy'); }
    $('#gc').textContent = ok ? 'Copied' : 'Copy the message';
    $('#gs').textContent = ok ? 'Now open your WhatsApp group and paste it. This tool sends nothing.' : 'Your browser did not allow copying. The words are selected, so press and hold to copy them.';
  };
  place(); sheet.showModal(); $('#gc').focus();
  $('#gm').style.height = Math.min($('#gm').scrollHeight + 4, 380) + 'px';
}
function listSheet(title, rows) {
  sheet.innerHTML = `<div class="sheetbar"><button type="button" class="x" id="sx" aria-label="Close">${icon('close', 24)}</button><h2>${title}</h2><span class="x"></span></div><ul class="list">${rows.map(([h, x, i], n) => `<li><button class="row" data-n="${n}"><span class="ic">${icon(i, 20)}</span><span class="grow"><b>${h}</b>${x ? `<small>${x}</small>` : ''}</span></button></li>`).join('')}</ul>`;
  $('#sx').onclick = () => sheet.close();
  sheet.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => { sheet.close(); rows[b.dataset.n][3](); }; });
  place(); sheet.showModal();
}
const settings = t => listSheet('Group settings', [
  ['Add a friend', 'To this group', 'addfriend', () => { addFriend(); $('#fg').value = t.id; }],
  ['Delete this group', 'It is removed only from this phone', 'close', () => acts.removeTrip(t)]]);
const filter = () => listSheet('Show groups', Object.entries(FILTERS).map(([k, v]) => [cap(v), k === show ? 'Showing now' : '', k === show ? 'check' : 'groups', () => { show = k; render(); }]));
function addFriend() {
  if (!trips.length) return go('#/new');
  smallSheet('Add a friend', `<label for="fn">Friend's name</label><input id="fn" type="text" maxlength="30" autocomplete="off"><label for="fg">Group</label><select id="fg">${trips.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select><label class="tickline"><input type="checkbox" id="fo"> They also shared the bills already added</label><p class="small soft">Nobody gets a message. The friend is only added to your list.</p>`, () => {
    const t = trips.find(x => x.id === $('#fg').value), n = $('#fn').value.replace(/[<>\n]/g, ' ').trim();
    if (!n) return 'Please write a name.';
    if (t.people.some(p => sameName(p, n))) return `${n} is already in ${t.name}.`;
    if (t.people.length >= 30) return 'A group can have 30 people or fewer.';
    if (!$('#fo').checked) for (const b of t.bills) if (b.everyone) Object.assign(b, { everyone: false, split_between: [...t.people] }); // old bills stay as they were
    t.people.push(n); say(`${n} is added to ${t.name}`);
  });
}
function otherPaid(t) {
  const list = id => `<select id="${id}">${t.people.map(p => `<option value="${esc(p)}" ${id === 'pt' && p === t.me ? 'selected' : ''}>${esc(who(t, p))}</option>`).join('')}</select>`;
  smallSheet('Add a payment', `<label for="pf">Who paid?</label>${list('pf')}<label for="pt">Who got the money?</label>${list('pt')}<label for="pa">Amount in ₹</label><input id="pa" type="number" inputmode="decimal" min="1" max="9999999" step="0.01"><p class="small soft">This only writes it down. No money moves.</p>`, () => {
    const v = Number($('#pa').value), from = $('#pf').value, to = $('#pt').value;
    if (from === to) return 'Choose two different people.';
    if (!(v > 0 && v < 1e7)) return 'Please write the amount.';
    t.payments.push({ from, to, amount: Math.round(v * 100) / 100, marked: new Date().toISOString() });
  });
  $('#pf').value = t.people.find(p => p !== t.me);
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
  resetSample() { markSeen(); show = 'all'; trips = [sampleTrip(), sampleOld(), ...trips.filter(t => !t.sample)]; save(); go('#/'); },
  removeTrip(t) { if (confirm(`Remove "${t.name}" and its bills from this phone?`)) { trips = trips.filter(x => x !== t); save(); go('#/'); } },
  sampleNotes(t) { t.text = SAMPLE_NOTES; t.error = ''; render(); },
  edit(t, el) { openSheet(t, [...t.bills, ...draftBills(t)].find(b => b.id === el.dataset.id)); },
  addBill(t) { if (!trips.length) return go('#/new'); openSheet(t || trips.find(x => !x.sample) || trips[0], null); },
  settings, filter, showAll() { show = 'all'; render(); },
  addFriend, otherPaid, groupMsg: groupSheet,
  startSample() { markSeen(); show = 'all'; trips = [sampleTrip(), sampleOld(), ...trips.filter(t => !t.sample)]; save(); location.hash === '#/' ? render() : go('#/'); },
  intro() { seen = false; location.hash === '#/' ? render() : go('#/'); toTop(); },
  goOn() { markSeen(); render(); },
  startOwn() { markSeen(); go('#/new'); },
  skip(t) { for (const q of openQuestions(t)) skipOne(t, q); save(); go(`#/t/${t.id}/total`); },
  notDupe(t, el) { const d = t.draft, b = d.dupes.find(x => x.id === el.dataset.id); d.dupes = d.dupes.filter(x => x !== b); b.same_as = null; d.bills.push(b); save(); render(); },
  markAll(t) { for (const x of saved(t).now) t.payments.push({ from: x.from, to: x.to, amount: x.paise / 100, marked: new Date().toISOString() }); save(); render(); say('All marked as paid'); },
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
// Answers to the question on the card. Each one changes the bill by a fixed rule.
const park = (b, most) => Object.assign(b, { parked: true, at_most: most || b.at_most || (b.amount > 0 ? b.amount : null), amount: null });
const answers = {
  nameYes(t, q) {
    t.people.push(q.name); answers.nameNo(t, q);
    for (const b of t.draft.bills) {
      if (!b.paid_by && sameName(b.paid_hint, q.name)) b.paid_by = q.name;
      if (b.split_hint?.some(n => sameName(n, q.name))) b.split_between.push(q.name);
    }
  },
  nameNo(t, q) { t.draft.new_names = t.draft.new_names.filter(n => n !== q.name); },
  sameYes(t, q) { t.draft.bills = t.draft.bills.filter(b => b !== q.bill); t.draft.dupes.push(q.bill); },
  sameNo(t, q) { q.bill.same_as = null; },
  notBill(t, q) { t.draft.bills = t.draft.bills.filter(b => b !== q.bill); },
  later(t, q) { park(q.bill); },
  useHint(t, q) { const h = hintFor(t, q.bill); if (h.payer && !q.bill.paid_by) q.bill.paid_by = h.payer; park(q.bill, h.most); }
};
// Skipping never loses a bill. It stays on the list as "missing something".
const skipOne = (t, q) => q.kind === 'name' ? answers.nameNo(t, q) : q.kind === 'same' ? answers.sameYes(t, q) : hintFor(t, q.bill) ? answers.useHint(t, q) : answers.later(t, q);
function answer(t, fn) {
  const q = openQuestions(t)[0];
  if (!q) return;
  fn(q); save();
  if (!openQuestions(t).length) return go(`#/t/${t.id}/total`); // the last answer leads straight to the result
  render(); toTop();
  const h = $('#ask h2'); if (h) h.focus({ preventScroll: true });
}
// The form on the card. Any part that is filled in helps, so nobody gets stuck on one field.
function saveFix(t, f) {
  const q = openQuestions(t)[0], n = q.need, b = q.bill, bad = m => { $('#askErr').textContent = m; };
  const payer = f.querySelector('[name=payer]:checked')?.value, raw = $('#qa')?.value, v = Number(raw), people = [...f.querySelectorAll('[name=split]:checked')].map(i => i.value);
  if ($('#qa') && raw !== '' && !(v > 0 && v < 1e7)) return bad('Please write a right amount.');
  if (n.split && !people.length) return bad('Please choose who shared it.');
  if (!payer && !raw && !n.split) return bad(n.payer ? 'Choose who paid or write the amount. Or press "I don\'t know yet".' : 'Write the amount. Or press "I don\'t know yet".');
  answer(t, () => {
    if (payer) b.paid_by = payer;
    if (n.split) Object.assign(b, { split_between: people, everyone: people.length === t.people.length, split_said: true });
    if (raw) { if (v !== b.amount) b.exact_shares = []; Object.assign(b, { amount: v, sure: 'sure', currency: 'INR' }); }
    if ($('#qm')?.checked && raw) park(b, v); else if (!b.paid_by || !(b.amount > 0)) park(b);
  });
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
  markSeen(); show = 'all';
  const t = sampleTrip();
  trips = [t, sampleOld(), ...trips.filter(x => !x.sample)];
  if (step === 2) t.text = SAMPLE_NOTES;
  if (step > 2) Object.assign(putIn(t, structuredClone(SAMPLE_ANSWER)), { by: 'ai', dropped: 0 });
  if (step > 3) for (const q of openQuestions(t)) skipOne(t, q);
  if (step > 4) keep(t);
  save(); go(['', '#/', '#/t/sample/paste', '#/t/sample/review', '#/t/sample/total', '#/t/sample'][step]); toTop();
}
// The Next button beside the phone does what the green button in the phone does.
function nextStep() {
  const t = current(), sub = location.hash.split('/')[3];
  if (!t || !seen) { const s = trips.find(x => x.id === 'sample'); return s && !s.ready && seen ? go(`#/t/sample/${s.draft ? 'review' : 'paste'}`) : jump(seen ? 2 : 1); }
  if (sub === 'paste') return busy ? undefined : $('#pasteForm')?.requestSubmit();
  if (sub === 'review') return acts.skip(t);
  if (sub === 'total') return t.draft ? acts.saveDraft(t) : go(`#/t/${t.id}`);
  if (!t.ready || t.draft) return go(`#/t/${t.id}/${t.draft ? 'review' : 'paste'}`);
  const x = lastStep(t);
  if (x === 'pay') return acts.markAll(t);
  if (x === 'fill') { for (const b of t.bills) { const h = b.parked && hintFor(t, b); if (h?.later) Object.assign(b, { amount: h.later, at_most: null, parked: false, added: new Date().toISOString() }); } save(); return render(); }
  jump(1);
}
// Step 5 has small steps of its own in the sample trip: friends pay, the amounts come in, friends pay the rest.
function lastStep(t) {
  if (t?.id !== 'sample' || !t.ready || t.draft) return '';
  const r = saved(t);
  return r.now.length ? 'pay' : t.bills.some(b => b.parked && hintFor(t, b)?.later) ? 'fill' : '';
}
function markStep() {
  const [, page, , sub] = location.hash.split('/'), t = current();
  const n = page !== 't' ? 1 : sub === 'paste' ? 2 : sub === 'review' ? 3 : sub === 'total' ? 4 : t?.ready ? 5 : 1;
  document.querySelectorAll('[data-step]').forEach(b => +b.dataset.step === n && seen ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
  $('#next').textContent = !seen ? 'Start the sample trip' : n === 5 ? { pay: 'Mark all as paid', fill: 'Fill in the amounts' }[lastStep(t)] || 'Start the sample again' : 'Next step';
}
document.querySelector('.side').addEventListener('click', e => { const b = e.target.closest('[data-step]'); if (b) jump(+b.dataset.step); else if (e.target.id === 'next') nextStep(); });

app.addEventListener('change', e => { const n = e.target.dataset?.more, t = current(); if (!n) return; const d = t.draft || t; d.more = e.target.checked ? [...(d.more || []), n] : (d.more || []).filter(x => x !== n); save(); const open = $('.screen').scrollTop; render(); $('.screen').scrollTop = open; });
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
  if (f === 'fix') saveFix(t, e.target);
});

function render() {
  const [, page, id, sub] = location.hash.split('/');
  const t = page === 't' && trips.find(x => x.id === id);
  const first = !seen && !page;
  if (page === 't' && !t) return go('#/'); // an old link to a group that is gone
  if (first) welcome(); else if (t) ({ paste, review, total }[sub] || trip)(t); else ({ new: newTrip, friends, activity, about, search }[page] || home)();
  markStep();
  $('.device').style.setProperty('--top', t && !sub ? cover(t.id).color : '#ffffff');
  $('.device').classList.toggle('light', !(t && !sub));
}
addEventListener('hashchange', () => { if (sheet.open) sheet.close(); render(); toTop(); });
render();
