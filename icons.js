// Small line icons, drawn for this tool.
// Author: Syed Ibrahim Quadri
const P = {
  bill: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', bed: 'M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5M7 11.500h.01', car: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v2M17 16v2', food: 'M7 3v7M5 3v4a2 2 0 0 0 4 0V3M7 10v11M17 21v-7h-2V7c0-2 1-4 2-4z',
  fuel: 'M5 21V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16M4 21h11M7.500 7h4M14 11h2a1 1 0 0 1 1 1v4a1.500 1.500 0 0 0 3 0V9l-3-3', ticket: 'M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 7v10', wave: 'M3 9c3 0 3-2 6-2s3 2 6 2 3-2 6-2M3 14c3 0 3-2 6-2s3 2 6 2 3-2 6-2M3 19c3 0 3-2 6-2s3 2 6 2 3-2 6-2',
  plane: 'M3 13l18-8-7 16-3-7zM11 14l10-9', groups: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3 2.500-5 6-5s6 2 6 5M16 5.500a3 3 0 0 1 0 5.500M18 14.500c2 .8 3 2.300 3 4.500', friend: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.500-6.500 8-6.500s8 2.500 8 6.500', activity: 'M4 4h16v16H4zM4 15l4.500-5 4 4L16 9.500l4 4', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
  account: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 18.500c1-2.300 3.300-3.500 6-3.500s5 1.200 6 3.500', addgroup: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3 2.500-5 6-5s6 2 6 5M18 8v6M15 11h6',
  search: 'M10.500 18a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15zM16 16l5 5', addfriend: 'M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2.500 21c0-4 3-6.500 7.500-6.500s7.500 2.500 7.500 6.500M19 7v6M16 10h6', chat: 'M4 4h16v12H10l-5 4v-4H4zM8 8.500h8M8 12h5',
  close: 'M5 5l14 14M19 5L5 19', plus: 'M12 5v14M5 12h14', back: 'M15 4l-8 8 8 8', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3M12 15v2', next: 'M9 5l7 7-7 7', check: 'M5 12.500l4.500 4.500L19 7.500', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', notes: 'M5 3h10l4 4v14H5zM15 3v4h4M8 12h8M8 16h5'
};
export const icon = (n, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n] || P.bill}"/></svg>`;
const KIND = [[/villa|hotel|stay|room|resort|homestay|hostel|bnb/i, 'bed'], [/cab|taxi|auto|scooter|car\b|jeep|bus|rent|parking|toll/i, 'car'], [/petrol|fuel|diesel|gas\b/i, 'fuel'], [/flight|train|plane/i, 'plane'], [/boat|water|beach ride|scuba|swim/i, 'wave'], [/ticket|entry|museum|safari|show/i, 'ticket'], [/food|dinner|lunch|breakfast|snack|drink|tea|chai|cream|meal|restaurant/i, 'food']];
// A cover picture made of triangles, in the greens and the dark grey of the logo.
const COVERS = [['#0f8f78', '#1cc29f', '#0b6b57'], ['#4a5258', '#7b868d', '#373b3f'], ['#0b6b57', '#3fb89c', '#084c3e'], ['#2c6e6a', '#5fb3a8', '#1f504d'], ['#5d666c', '#98a3a9', '#454c51']];
export function cover(seed) {
  const n = [...String(seed)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7), c = COVERS[String(seed).startsWith('sample') ? (seed === 'sample' ? 0 : 1) : n % COVERS.length];
  let out = '', k = n;
  for (let y = 0; y < 3; y++) for (let x = 0; x < 9; x++) for (const t of [`${x * 20} ${y * 20}h20l-20 20z`, `${x * 20 + 20} ${y * 20}v20h-20z`]) { k = (k * 73 + 41) % 9973; out += `<path d="M${t}" fill="${c[k % 3]}" opacity="${(40 + k % 50) / 100}"/>`; }
  return { color: c[0], svg: (w) => `<svg viewBox="0 0 ${w} 60" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M0 0h180v60H0z" fill="${c[0]}"/>${out}</svg>` };
}
export const billIcon = what => icon((KIND.find(([r]) => r.test(what)) || [, 'bill'])[1]);
export const billKind = what => (KIND.find(([r]) => r.test(what)) || [, 'bill'])[1];
