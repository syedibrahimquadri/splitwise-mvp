// Small line icons, drawn for this tool.
// Author: Syed Ibrahim Quadri
const P = {
  bill: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', bed: 'M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5M7 11.500h.01', car: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v2M17 16v2', food: 'M7 3v7M5 3v4a2 2 0 0 0 4 0V3M7 10v11M17 21v-7h-2V7c0-2 1-4 2-4z',
  fuel: 'M5 21V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16M4 21h11M7.500 7h4M14 11h2a1 1 0 0 1 1 1v4a1.500 1.500 0 0 0 3 0V9l-3-3', ticket: 'M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 7v10', wave: 'M3 9c3 0 3-2 6-2s3 2 6 2 3-2 6-2M3 14c3 0 3-2 6-2s3 2 6 2 3-2 6-2M3 19c3 0 3-2 6-2s3 2 6 2 3-2 6-2',
  plane: 'M3 13l18-8-7 16-3-7zM11 14l10-9', groups: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3 2.500-5 6-5s6 2 6 5M16 5.500a3 3 0 0 1 0 5.500M18 14.500c2 .8 3 2.300 3 4.500', friend: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.500-6.500 8-6.500s8 2.500 8 6.500', activity: 'M4 4h16v16H4zM4 15l4.500-5 4 4L16 9.500l4 4', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
  account: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 18.500c1-2.300 3.300-3.500 6-3.500s5 1.200 6 3.500', addgroup: 'M5 7v6M2 10h6M14 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8 19c0-3 2.500-5 6-5s6 2 6 5M18 5.300a3 3 0 0 1 0 5.400M20 14.300c1.500.8 2.500 2.500 2.500 4.700', gear: 'M12 15.200a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400zM10.300 3h3.400l.5 2.600 1.700 1 2.500-.9 1.700 3-2 1.700v2l2 1.700-1.700 3-2.500-.9-1.700 1-.5 2.800h-3.400l-.5-2.800-1.700-1-2.500.9-1.700-3 2-1.700v-2l-2-1.700 1.700-3 2.500.9 1.700-1z', filter: 'M3 6h10M19 6h2M16 3.500v5M3 12h3M12 12h9M9 9.500v5M3 18h10M19 18h2M16 15.500v5',
  search: 'M10.500 18a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15zM16 16l5 5', addfriend: 'M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2.500 21c0-4 3-6.500 7.500-6.500s7.500 2.500 7.500 6.500M19 7v6M16 10h6', chat: 'M4 4h16v12H10l-5 4v-4H4zM8 8.500h8M8 12h5',
  close: 'M5 5l14 14M19 5L5 19', plus: 'M12 5v14M5 12h14', back: 'M15 4l-8 8 8 8', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3M12 15v2', next: 'M9 5l7 7-7 7', check: 'M5 12.500l4.500 4.500L19 7.500', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', notes: 'M5 3h10l4 4v14H5zM15 3v4h4M8 12h8M8 16h5'
};
export const icon = (n, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n] || P.bill}"/></svg>`;
const KIND = [[/villa|hotel|stay|room|resort|homestay|hostel|bnb/i, 'bed'], [/cab|taxi|auto|scooter|car\b|jeep|bus|rent|parking|toll/i, 'car'], [/petrol|fuel|diesel|gas\b/i, 'fuel'], [/flight|train|plane/i, 'plane'], [/boat|water|beach ride|scuba|swim/i, 'wave'], [/ticket|entry|museum|safari|show/i, 'ticket'], [/food|dinner|lunch|breakfast|snack|drink|tea|chai|cream|meal|restaurant/i, 'food']];
// Group pictures: a few big, calm shapes in the greens and the dark grey of the logo. From dark to light.
const COVERS = [['#0b6b57', '#0f8068', '#1aa98a'], ['#373b3f', '#4a5258', '#697379'], ['#084c3e', '#0b6b57', '#23957b'], ['#1f504d', '#2c6e6a', '#4b9690'], ['#454c51', '#5d666c', '#7b868d']];
export function cover(seed) {
  const id = String(seed), n = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7), c = COVERS[id.startsWith('sample') ? (id === 'sample' ? 0 : 1) : n % COVERS.length];
  const art = (w, h, shapes) => `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M0 0h${w}v${h}H0z" fill="${c[0]}"/>${shapes}</svg>`;
  return {
    color: c[0],
    svg: () => art(84, 70, `<path d="M0 0h84L0 46z" fill="${c[2]}"/><path d="M84 18v52H18z" fill="${c[1]}"/>`),
    // The wide banner. No shape touches the top edge, so it joins the bar above it without a line.
    banner: () => art(375, 132, `<path d="M90 132L232 14l118 118z" fill="${c[1]}"/><path d="M232 14l118 118H232z" fill="${c[2]}" opacity=".3"/><path d="M250 132L375 40v92z" fill="${c[2]}" opacity=".4"/><path d="M0 132V74l88 58z" fill="${c[1]}"/>`)
  };
}
export const billIcon = what => icon((KIND.find(([r]) => r.test(what)) || [, 'bill'])[1]);
export const billKind = what => (KIND.find(([r]) => r.test(what)) || [, 'bill'])[1];
