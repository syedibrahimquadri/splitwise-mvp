// Small line icons, drawn for this tool.
// Author: Syed Ibrahim Quadri
const P = {
  bill: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', bed: 'M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5M7 11.500h.01', car: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v2M17 16v2', food: 'M7 3v7M5 3v4a2 2 0 0 0 4 0V3M7 10v11M17 21v-7h-2V7c0-2 1-4 2-4z',
  fuel: 'M5 21V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16M4 21h11M7.500 7h4M14 11h2a1 1 0 0 1 1 1v4a1.500 1.500 0 0 0 3 0V9l-3-3', ticket: 'M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 7v10', wave: 'M3 9c3 0 3-2 6-2s3 2 6 2 3-2 6-2M3 14c3 0 3-2 6-2s3 2 6 2 3-2 6-2M3 19c3 0 3-2 6-2s3 2 6 2 3-2 6-2',
  plane: 'M3 13l18-8-7 16-3-7zM11 14l10-9', groups: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-3 2.500-5 6-5s6 2 6 5M16 5.500a3 3 0 0 1 0 5.500M18 14.500c2 .8 3 2.300 3 4.500', friend: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.500-6.500 8-6.500s8 2.500 8 6.500', activity: 'M4 4h16v16H4zM4 15l4.500-5 4 4L16 9.500l4 4', info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
  account: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 18.500c1-2.300 3.300-3.500 6-3.500s5 1.200 6 3.500', addgroup: 'M5 5.500v7M1.500 9h7M16.500 11.500a3.800 3.800 0 1 0 0-7.600 3.800 3.800 0 0 0 0 7.600zM9.500 20.200c0-3.300 2.900-5.200 7-5.200s7 1.900 7 5.200M23 4.300a3.800 3.800 0 0 1 0 6.800M26.800 15.600c1.700.9 2.700 2.500 2.700 4.600', gear: 'M12 15.200a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400zM10.300 3h3.400l.5 2.600 1.700 1 2.500-.9 1.700 3-2 1.700v2l2 1.700-1.700 3-2.500-.9-1.700 1-.5 2.800h-3.400l-.5-2.800-1.700-1-2.500.9-1.700-3 2-1.700v-2l-2-1.700 1.700-3 2.500.9 1.700-1z', filter: 'M3 6h10M19 6h2M16 3.500v5M3 12h3M12 12h9M9 9.500v5M3 18h10M19 18h2M16 15.500v5',
  search: 'M10.500 18a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15zM16 16l5 5', addfriend: 'M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2.500 21c0-4 3-6.500 7.500-6.500s7.500 2.500 7.500 6.500M19 7v6M16 10h6', chat: 'M4 4h16v12H10l-5 4v-4H4zM8 8.500h8M8 12h5',
  close: 'M5 5l14 14M19 5L5 19', plus: 'M12 5v14M5 12h14', back: 'M15 4l-8 8 8 8', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3M12 15v2', next: 'M9 5l7 7-7 7', check: 'M5 12.500l4.500 4.500L19 7.500', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', notes: 'M5 3h10l4 4v14H5zM15 3v4h4M8 12h8M8 16h5'
};
const WIDE = { addgroup: 31 }; // wider than high, so the plus and the people have room
export const icon = (n, s = 22) => `<svg width="${s * (WIDE[n] || 24) / 24}" height="${s}" viewBox="0 0 ${WIDE[n] || 24} 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n] || P.bill}"/></svg>`;
const KIND = [[/villa|hotel|stay|room|resort|homestay|hostel|bnb/i, 'bed'], [/cab|taxi|auto|scooter|car\b|jeep|bus|rent|parking|toll/i, 'car'], [/petrol|fuel|diesel|gas\b/i, 'fuel'], [/flight|train|plane/i, 'plane'], [/boat|water|beach ride|scuba|swim/i, 'wave'], [/ticket|entry|museum|safari|show/i, 'ticket'], [/food|dinner|lunch|breakfast|snack|drink|tea|chai|cream|meal|restaurant/i, 'food']];
// A group picture made of triangles, in the greens and the dark grey of the logo.
const COVERS = [['#12a587', '#1cc29f', '#0b7a63'], ['#4a5258', '#7b868d', '#373b3f'], ['#0f8f78', '#3fb89c', '#0b6b57'], ['#2c6e6a', '#5fb3a8', '#1f504d'], ['#5d666c', '#98a3a9', '#454c51']];
export function cover(seed) {
  const id = String(seed), n = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7), c = COVERS[id.startsWith('sample') ? (id === 'sample' ? 0 : 1) : n % COVERS.length];
  const art = (w, h, d) => {
    let out = '', k = n;
    for (let y = 0; y < h; y += d) for (let x = 0; x < w; x += d) {
      const flip = (x + y) / d % 2;
      for (const t of flip ? [`${x} ${y}h${d}l-${d} ${d}z`, `${x + d} ${y}v${d}h-${d}z`] : [`${x} ${y}h${d}v${d}z`, `${x} ${y}v${d}h${d}z`]) { k = (k * 73 + 41) % 9973; out += `<path d="M${t}" fill="${c[k % 3]}" opacity="${(35 + k % 50) / 100}"/>`; }
    }
    return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M0 0h${w}v${h}H0z" fill="${c[0]}"/>${out}</svg>`;
  };
  return { color: c[2], svg: () => art(60, 60, 20), banner: () => art(384, 144, 48) };
}
export const billIcon = what => icon((KIND.find(([r]) => r.test(what)) || [, 'bill'])[1]);
export const billKind = what => (KIND.find(([r]) => r.test(what)) || [, 'bill'])[1];
