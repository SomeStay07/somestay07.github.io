// Примитивы рисовки D2 "Чернила". Чистые функции -> строка SVG. Работают и в node (сборка), и в браузере.
// Цвет только токенами, толщина только тремя весами (W1 герой, W2 предмет, W3 фон и граф).

export const K = {
  ink: 'var(--ink)', ink2: 'var(--ink-2)', paper: 'var(--paper)', fill: 'var(--fill)', mute: 'var(--mute)',
  main: 'var(--main)', mainf: 'var(--main-f)', branch: 'var(--branch)', agent: 'var(--agent)',
  pin: 'var(--pin)', pinf: 'var(--pin-f)', bad: 'var(--bad)', badf: 'var(--bad-f)', site: 'var(--site)', siteInk: 'var(--site-ink)',
  soft: 'var(--line-soft)',
};
export const W1 = 'var(--w-hero)', W2 = 'var(--w-obj)', W3 = 'var(--w-bg)';

export const f1 = (n) => Math.round(n * 10) / 10;
export const pt = (p) => `${f1(p[0])} ${f1(p[1])}`;
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const st = (fill, stroke, w) => `fill:${fill};stroke:${stroke};stroke-width:${w}`;
// контур
export const P = (d, fill = 'none', stroke = K.ink, w = W1, extra = '') =>
  `<path d="${d}" style="${st(fill, stroke, w)}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
// контур с пером: вторая копия со сдвигом даёт толстые вертикали и тонкие горизонтали
export const PN = (d, fill = K.paper) => P(d, fill) + `<path d="${d}" transform="translate(1.3 .3)" style="${st('none', K.ink, W1)}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const H = (d) => `<path d="${d}" style="fill:url(#hatch);stroke:none"/>`;
export const FI = (d, fill = K.ink) => `<path d="${d}" style="fill:${fill};stroke:none"/>`;
export const CI = (x, y, r, fill = K.paper, w = W2, stroke = K.ink) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="${r}" style="${st(fill, stroke, w)}"/>`;
export const EL = (x, y, rx, ry, fill = K.paper, w = W1) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" style="${st(fill, K.ink, w)}"/>`;
// предмет со статичной неровностью
export const SK = (d, fill = K.paper, w = W2, stroke = K.ink, extra = '') =>
  `<path d="${d}" style="${st(fill, stroke, w)}" stroke-linejoin="round" stroke-linecap="round" filter="url(#rough-still)" ${extra}/>`;
// линия фона и графа
export const LN = (d, stroke = K.ink, w = W3, extra = '') =>
  `<path d="${d}" style="${st('none', stroke, w)}" stroke-linejoin="round" stroke-linecap="round" filter="url(#rough-line)" ${extra}/>`;
export const rr = (x, y, w, h, r = 10) =>
  `M${x + r} ${y} H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`;
// текст от руки (Caveat): только короткие подписи, не мельче 24 единиц сцены (на телефоне 20 px)
export const HT = (x, y, s, size = 24, anchor = 'middle', fill = K.ink, cls = '') =>
  `<text class="hw ${cls}" x="${f1(x)}" y="${f1(y)}" font-size="${size}" text-anchor="${anchor}" style="fill:${fill}">${esc(s)}</text>`;
// текст Golos внутри сцены
export const TX = (x, y, s, size = 18, anchor = 'start', fill = K.ink, cls = '') =>
  `<text class="tx ${cls}" x="${f1(x)}" y="${f1(y)}" font-size="${size}" text-anchor="${anchor}" style="fill:${fill}">${esc(s)}</text>`;
// моноширинный: имена файлов, номера
export const MT = (x, y, s, size = 18, anchor = 'start', fill = K.ink, cls = '') =>
  `<text class="mono ${cls}" x="${f1(x)}" y="${f1(y)}" font-size="${size}" text-anchor="${anchor}" style="fill:${fill}">${esc(s)}</text>`;
// знак вопроса рисунком, а не буквой: значок, не текст
export const QM = (x, y, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})">${P('M-8 -14 C-8 -26 10 -27 10 -15 C10 -7 1 -6 1 2', 'none', K.ink, W1)}<circle cx="1" cy="11" r="3" style="fill:${K.ink}"/></g>`;
export const SWEAT = (x, y) => P(`M${x} ${y} q8 12 0 19 q-8 -7 0 -19z`, K.paper, K.ink, W2);

// Общие определения: штриховка, три заготовки кипения (r1-r3, разный seed), статичная неровность.
// Анимированного seed (SMIL) нет: кипение - смена opacity трёх копий, motion.css.
export const DEFS = `<svg class="defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>
<pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><line x1="0" y1="0" x2="0" y2="7" style="stroke:${K.ink};stroke-width:${W3};opacity:.38"/></pattern>
<filter id="r1" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="2.4"/></filter>
<filter id="r2" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="2.4"/></filter>
<filter id="r3" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="11"/><feDisplacementMap in="SourceGraphic" scale="2.4"/></filter>
<filter id="rough-still" x="-10%" y="-20%" width="120%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="5"/><feDisplacementMap in="SourceGraphic" scale="2"/></filter>
<filter id="rough-line" filterUnits="userSpaceOnUse" x="-50" y="-50" width="1100" height="900"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="9"/><feDisplacementMap in="SourceGraphic" scale="2"/></filter>
</defs></svg>`;

// Линия героя: без кипения - одна копия под r1; с кипением - три копии, видна одна (motion.css).
export function lineGroup(content, boil) {
  if (!boil) return `<g filter="url(#r1)">${content}</g>`;
  return `<g class="boil">` + [1, 2, 3].map((i) => `<g class="b b${i}" filter="url(#r${i})">${content}</g>`).join('') + `</g>`;
}
