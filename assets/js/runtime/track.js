// Anonymous counter, see analytics/README.md. Drop-in for site/src/runtime/track.js.
export const ENDPOINT = '';
const ORIGIN = 'https://somestay07.github.io'; // site/site.config.json
const W = window, N = navigator, D = document, Q = (W.gtQueue = W.gtQueue || []);
const K = 'option move tile outcome n ok to via answer theme card place'.split(' ');
let buf = [], seen = {}, last = '', opened = 0, left = 0;
const ls = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { } };
export const counting = () => !(ls('gt:no-count') === '1' || N.doNotTrack === '1' || W.doNotTrack === '1' || N.globalPrivacyControl === true);
export const setNoCount = (on) => { ls('gt:no-count', on ? '1' : null); buf = []; };
const off = () => !ENDPOINT || location.origin !== ORIGIN || !counting();
const R = (() => {
  const q = new URLSearchParams(location.search), u = q.get('utm_source'), m = q.get('utm_medium'), r = q.get('ref');
  if (u) return 'u:' + u + (m ? '.' + m : '');
  if (r) return 's:' + r;
  if (q.get('from') === 'saved') return 'saved';
  try { const h = new URL(D.referrer).hostname; return h === location.hostname ? 'internal' : 'h:' + h; } catch { return 'direct'; }
})().slice(0, 80);

function flush() {
  if (off()) { buf = []; return; }
  while (buf.length) {
    const body = JSON.stringify({ v: 1, p: location.pathname, l: (D.documentElement.lang || '').slice(0, 2), r: R, e: buf.splice(0, 50) });
    try { N.sendBeacon(ENDPOINT, body) || fetch(ENDPOINT, { method: 'POST', body, keepalive: true, mode: 'no-cors' }); } catch { }
  }
}
function add(e, s, v) {
  try {
    if (Q.length < 200) Q.push([e, s, v]);
    if (off()) return;
    s = s == null ? '' : String(s);
    if (e === 'bet_pick') { if (seen['b' + s]) return; seen['b' + s] = 1; }
    buf.push([e, s, v == null ? '' : String(v).slice(0, 40)]);
    if (buf.length >= 40) flush();
  } catch { }
}
export const track = (e, p = {}) => { let v; for (const k of K) if (p[k] != null) { v = p[k]; break; } add(e, p.screen, v); };
export const hit = (path) => {
  const s = String(path).split('#s-')[1] || '';
  if (!opened) { opened = 1; add('open', s, W.matchMedia('(pointer: coarse)').matches ? 'phone' : 'desktop'); }
  last = s;
  if (!seen['v' + s]) { seen['v' + s] = 1; add('view', s); }
};
const bye = () => { if (!left) { left = 1; add('leave', last); } flush(); };
W.addEventListener('pagehide', bye);
D.addEventListener('visibilitychange', () => D.visibilityState === 'hidden' && bye());
D.addEventListener('click', (ev) => {
  const a = ev.target.closest && ev.target.closest('a[href]');
  if (!a || a.matches('[data-save-tg]')) return;
  const h = a.hostname, pl = a.closest('[data-place]')?.dataset.place || 'link';
  if (/^(t\.me|telegram\.me)$/.test(h) && !a.pathname.startsWith('/share')) track('tg_click', { place: pl });
  else if (/(^|\.)(youtube\.com|youtu\.be)$/.test(h)) track('video_click', { place: pl });
}, true);
D.querySelectorAll('[data-no-count]').forEach((c) => {
  c.checked = ls('gt:no-count') === '1';
  c.addEventListener('change', () => setNoCount(c.checked));
});
