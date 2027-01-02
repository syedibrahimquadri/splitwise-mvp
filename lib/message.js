// The ready message for the group. The user copies it and posts it. The tool never sends it.
// Author: Syed Ibrahim Quadri
import { rupees } from './money.js';

const list = l => l.join(', ').replace(/, ([^,]*)$/, ' and $1');

// r is the answer of payNow. more: friends who may still have bills to share.
export function groupMessage(name, me, r, more = []) {
  if (!r.now.length && !r.waiting.length && !more.length) return ''; // nothing to say: all is paid
  const to = n => n === me ? 'me' : n, part = n => r.wait.some(w => w.name === n);
  const full = r.now.filter(x => !part(x.from)), onlyMe = r.now.every(x => x.to === me);
  const out = [`Hi all, here are our ${name} amounts so far.`];
  if (full.length) out.push([`These amounts are clear and can be paid${onlyMe ? ' to me' : ''} now:`, ...full.map(x => x.from === me ? `I pay ${x.to} ${rupees(x.paise)}` : `${x.from}${onlyMe ? '' : ` to ${to(x.to)}`} ${rupees(x.paise)}`)].join('\n'));

  const known = r.open.filter(o => o.known), payers = [...new Set(known.map(o => o.bill.paid_by))];
  const paying = n => list(r.now.filter(x => x.from === n).map(x => rupees(x.paise) + (onlyMe ? '' : ` to ${to(x.to)}`)));
  for (const p of payers) {
    const bills = list(known.filter(o => o.bill.paid_by === p).map(o => o.bill.what)), many = known.filter(o => o.bill.paid_by === p).length > 1;
    const mine = p === me, need = `the ${many ? 'amounts' : 'amount'} for ${mine ? 'my' : 'your'} ${many ? 'bills' : 'bill'}: ${bills}`;
    if (part(p)) out.push(`${mine ? 'I' : `${p}, you`} can ${paying(p) ? `pay a part now: ${paying(p)}. The rest can wait` : 'wait'} until we have ${need}.`);
    else out.push(mine ? `I still have to share ${need}.` : `${p}, please share ${need}.`);
  }
  const lost = r.open.filter(o => !o.known).map(o => o.bill.what);
  if (lost.length) out.push(`Does anyone remember who paid for ${list(lost)}?`);
  for (const n of more) out.push(n === me ? 'I may have more bills to add.' : `${n}, do you have any more bills to add?`);
  for (const w of r.wait) if (!payers.includes(w.name) && paying(w.name)) out.push(`${w.name === me ? 'I' : w.name} can pay a part now: ${paying(w.name)}. The rest can wait.`);
  out.push('If something looks wrong, please tell me.');
  return out.join('\n\n');
}
