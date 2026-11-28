// Герои D2 "Чернила" (порт концепт/стили/D2-герои.html v3, без Славы, Рустама и клиентов).
// Поза = набор параметров, не новый рисунок. Начало координат - стопы, рост ~200 единиц.
//   coder(поза, {type, boil, turn})  - вайбкодер и типажи привычек (type: base | nosave | every | copier | checkpoint)
//   agent(состояние, {boil, turn})   - агент: окно терминала с оранжевой шапкой, ручки, ножки, провод
// Реакция (класс r-*) проигрывается один раз, когда на группу ставят .go (motion.css). Покой - только моргание.
import { K, W1, W2, W3, f1, pt, P, PN, H, FI, CI, EL, lineGroup, QM, SWEAT, SK, rr } from './svg.js';

// ---------- рука-капсула по 2 или 3 точкам и варежка ----------
function nrm(a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; }
const off = (p, n, r) => [p[0] + n[0] * r, p[1] + n[1] * r];
function limbD(pts, r) {
  if (pts.length === 2) {
    const [a, b] = pts, n = nrm(a, b);
    return `M${pt(off(a, n, r))} L${pt(off(b, n, r))} A${r} ${r} 0 0 0 ${pt(off(b, n, -r))} L${pt(off(a, n, -r))} A${r} ${r} 0 0 0 ${pt(off(a, n, r))} Z`;
  }
  const [a, c, b] = pts, na = nrm(a, c), nb = nrm(c, b);
  let nc = [na[0] + nb[0], na[1] + nb[1]]; const l = Math.hypot(nc[0], nc[1]) || 1; nc = [nc[0] / l, nc[1] / l];
  return `M${pt(off(a, na, r))} Q${pt(off(c, nc, r))} ${pt(off(b, nb, r))} A${r} ${r} 0 0 0 ${pt(off(b, nb, -r))} Q${pt(off(c, nc, -r))} ${pt(off(a, na, -r))} A${r} ${r} 0 0 0 ${pt(off(a, na, r))} Z`;
}
function mitten(p, prev, thumb = 1) {
  const ang = Math.atan2(p[1] - prev[1], p[0] - prev[0]) * 180 / Math.PI;
  return `<g transform="translate(${pt(p)}) rotate(${f1(ang)})">` +
    P('M-3 -6 C5 -8 11 -4 11 0 C11 5 5 8 -3 6 Z', K.paper, K.ink, W2) +
    P(thumb > 0 ? 'M1 -6 C2 -12 7 -13 9 -9' : 'M1 6 C2 12 7 13 9 9', K.paper, K.ink, W2) + `</g>`;
}
const arm = (pts, r = 5, fill = K.fill, thumb = 1) => P(limbD(pts, r), fill, K.ink, W2) + mitten(pts[pts.length - 1], pts[pts.length - 2], thumb);

// ---------- лица ----------
function brows(type, x1, x2, y) {
  switch (type) {
    case undefined: case '': return '';
    case 'worried': return P(`M${x1 - 7} ${y + 2} L${x1 + 5} ${y - 4} M${x2 + 7} ${y + 3} L${x2 - 5} ${y - 4}`, 'none', K.ink, W2);
    case 'focus': return P(`M${x1 - 6} ${y - 1} L${x1 + 6} ${y + 1} M${x2 - 6} ${y + 1} L${x2 + 6} ${y - 1}`, 'none', K.ink, W2);
    case 'up': return P(`M${x1 - 6} ${y - 4} Q${x1} ${y - 10} ${x1 + 6} ${y - 4} M${x2 - 6} ${y - 5} Q${x2} ${y - 11} ${x2 + 6} ${y - 3}`, 'none', K.ink, W2);
    case 'raise': return P(`M${x1 - 6} ${y + 1} Q${x1} ${y - 3} ${x1 + 6} ${y + 1} M${x2 - 6} ${y - 5} Q${x2} ${y - 12} ${x2 + 6} ${y - 5}`, 'none', K.ink, W2);
    default: return P(`M${x1 - 6} ${y + 1} Q${x1} ${y - 3} ${x1 + 6} ${y} M${x2 - 6} ${y} Q${x2} ${y - 4} ${x2 + 6} ${y + 2}`, 'none', K.ink, W2);
  }
}
function mouth(type, x, y) {
  switch (type) {
    case 'grin': return P(`M${x - 13} ${y - 3} Q${x + 1} ${y + 18} ${x + 12} ${y - 1} Q${x} ${y + 2} ${x - 13} ${y - 3} Z`, K.ink, K.ink, W2);
    case 'scream': return P(`M${x - 6} ${y - 4} Q${x + 1} ${y - 7} ${x + 7} ${y - 3} Q${x + 9} ${y + 10} ${x + 1} ${y + 13} Q${x - 8} ${y + 10} ${x - 6} ${y - 4} Z`, K.ink, K.ink, W2);
    case 'o': return `<ellipse cx="${x + 1}" cy="${y + 2}" rx="3.6" ry="4.8" style="fill:none;stroke:${K.ink};stroke-width:${W2}"/>`;
    case 'flat': return P(`M${x - 7} ${y + 2} L${x + 6} ${y + 1}`, 'none', K.ink, W2);
    case 'side': return P(`M${x - 3} ${y + 2} Q${x + 4} ${y + 3} ${x + 9} ${y - 1}`, 'none', K.ink, W2);
    case 'wavy': return P(`M${x - 10} ${y + 2} q5 -4 10 0 q5 4 10 -1`, 'none', K.ink, W2);
    case 'frown': return P(`M${x - 8} ${y + 5} Q${x} ${y - 2} ${x + 7} ${y + 4}`, 'none', K.ink, W2);
    case 'tiny': return P(`M${x - 5} ${y + 1} Q${x} ${y + 5} ${x + 6} ${y}`, 'none', K.ink, W2);
    case 'wide': return P(`M${x - 12} ${y} Q${x} ${y + 11} ${x + 13} ${y - 2}`, 'none', K.ink, W2);
    default: return P(`M${x - 8} ${y} Q${x + 1} ${y + 8} ${x + 9} ${y - 1}`, 'none', K.ink, W2);
  }
}
// глаза вайбкодера: точка с бликом, правый чуть выше и крупнее
function coderEyes(type, x1, x2, y) {
  const dot = (x, yy, k) => `<ellipse cx="${x}" cy="${yy}" rx="${f1(3.8 * k)}" ry="${f1(5 * k)}" style="fill:${K.ink}"/><circle cx="${x + 1.3}" cy="${yy - 1.8}" r="1.3" style="fill:${K.paper}"/>`;
  switch (type) {
    case 'wide': return CI(x1, y, 7.5, K.paper, W2) + CI(x2, y - 1, 8.5, K.paper, W2) + `<circle cx="${x1 - 1}" cy="${y + 1}" r="2.4" style="fill:${K.ink}"/><circle cx="${x2 + 1}" cy="${y}" r="2.6" style="fill:${K.ink}"/>`;
    case 'closed': return P(`M${x1 - 6} ${y + 1} Q${x1} ${y - 6} ${x1 + 6} ${y + 1} M${x2 - 6} ${y} Q${x2} ${y - 7} ${x2 + 6} ${y}`, 'none', K.ink, W2);
    case 'calm': return P(`M${x1 - 6} ${y - 1} Q${x1} ${y + 4} ${x1 + 6} ${y - 1} M${x2 - 6} ${y - 2} Q${x2} ${y + 3} ${x2 + 6} ${y - 2}`, 'none', K.ink, W2);
    default: return dot(x1, y, 1) + dot(x2, y - 1, 1.08);
  }
}

// ---------- вайбкодер ----------
// Поза: наклон корпуса (линия действия), наклон головы, руки, стопы, лицо, не больше одного значка.
// Румянца и искр нет ни у одной позы (РЕФЕРЕНСЫ-АНТИ-СЛОП.md, п.1-2; решение оркестратора 28.11).
export const CODER_POSES = {
  calm: { lean: 2, head: -5, feet: [[-14, 0], [17, -1]], face: { eyes: 'dot', mouth: 'smile', brows: 'soft' },
    arms: [[[-28, -88], [-44, -66], [-38, -50]]], armsFront: [[[28, -88], [50, -76], [40, -64]]], mug: [46, -70] },
  panic: { lean: -7, head: 4, feet: [[-22, 0], [16, 0]], face: { eyes: 'wide', mouth: 'scream', brows: 'worried' }, react: 'r-fright',
    armsTop: [[[-28, -88], [-72, -112], [-48, -160]], [[28, -88], [64, -118], [42, -164]]], icon: 'sweat' },
  think: { lean: 4, head: 9, feet: [[-12, 0], [10, 0]], face: { eyes: 'dot', mouth: 'side', brows: 'raise', look: [4, -3] },
    arms: [[[-28, -88], [-56, -74], [-32, -58]]], armsTop: [[[28, -88], [52, -100], [16, -116]]], icon: 'q' },
  happy: { lean: -4, head: -6, feet: [[-16, -6], [15, 0]], face: { eyes: 'closed', mouth: 'grin', brows: 'up' }, react: 'r-jump',
    armsTop: [[[-28, -88], [-56, -122], [-62, -162]], [[28, -88], [62, -126], [50, -170]]] },
  press: { lean: 8, head: 5, feet: [[-4, 0], [26, 0]], face: { eyes: 'dot', mouth: 'tiny', brows: 'focus', look: [4, 1] },
    arms: [[[-28, -88], [-46, -72], [-54, -58]]], armsFront: [[[28, -88], [58, -92], [84, -98]]], react: 'r-press' },
  relief: { lean: -6, head: -8, feet: [[-15, 0], [12, 0]], face: { eyes: 'calm', mouth: 'wavy', brows: 'soft' },
    arms: [[[-28, -88], [-42, -64], [-36, -46]]], armsTop: [[[28, -88], [60, -118], [22, -164]]] },
  // глава 01 v2 (концепт/рисунки-ch01-v2/poses.js): squash - вечер пропал (01.6 шаг 3, 01.9 исходы 5-8);
  // straight - выпрямился (01.9 победа, финал); stamped - нажал Commit, штемпель ударил (01.3), подскок в такт stampHit
  squash: { lean: -3, head: 7, feet: [[-11, 0], [13, -1]], face: { eyes: 'wide', mouth: 'frown', brows: 'worried' }, react: 'r-squash',
    armsTop: [[[-28, -88], [-54, -100], [-35, -122]], [[28, -88], [52, -108], [34, -130]]] },
  straight: { lean: -3, head: -5, feet: [[-19, 0], [18, -1]], face: { eyes: 'dot', mouth: 'wide', brows: 'up' }, react: 'r-straighten',
    arms: [[[-28, -88], [-64, -72], [-38, -52]]], armsFront: [[[28, -88], [56, -66], [52, -44]]] },
  stamped: { lean: -2, head: -4, feet: [[-14, -4], [16, 0]], face: { eyes: 'dot', mouth: 'smile', brows: 'up' }, react: 'r-hop',
    arms: [[[-28, -88], [-50, -74], [-46, -56]]], armsFront: [[[28, -88], [56, -96], [78, -104]]] },
  tea: { lean: -2, head: -7, feet: [[-14, 0], [15, 0]], face: { eyes: 'calm', mouth: 'tiny', brows: 'soft' },
    arms: [[[-28, -88], [-44, -66], [-38, -50]]], armsFront: [[[28, -88], [48, -96], [34, -116]]], mug: [36, -122] },
};
export const CODER_TYPES = {
  base: 'вайбкодер: капюшон, вихор, шнурки, кеды',
  nosave: 'типаж "Без сохранений": тот же вайбкодер',
  every: 'типаж "Перед каждым заданием": рука на галочке',
  copier: 'типаж "Копировщик": стопка папок в руках',
  checkpoint: 'типаж "Чекпоинт": без капюшона, шире',
};

function folders() { // стопка папок финал_2: держит у груди
  let g = '';
  [[-30, -78, -4], [-28, -70, 3], [-31, -62, -2]].forEach(([x, y, r]) => {
    g += `<g transform="rotate(${r} ${x + 30} ${y + 8})">` + P(`M${x} ${y} h18 l4 -5 h14 l2 5 h22 v18 h-60 Z`, K.paper, K.ink, W2) + `</g>`;
  });
  return g;
}
function checkBox(x, y) { // галочка Source Control под рукой
  return SK(rr(x - 14, y - 14, 28, 28, 6), K.paper, W2) + P(`M${x - 8} ${y} l6 6 l11 -13`, 'none', K.main, W1);
}

export function coder(pose = 'calm', opt = {}) {
  const type = opt.type || 'base';
  const p0 = CODER_POSES[pose] || CODER_POSES.calm;
  const p = { ...p0 };
  if (type === 'copier') { p.armsFront = [[[28, -88], [44, -70], [26, -66]]]; p.arms = [[[-28, -88], [-44, -72], [-28, -66]]]; p.armsTop = p0.armsTop && pose === 'panic' ? p0.armsTop : undefined; p.mug = null; }
  if (type === 'every' && (pose === 'calm' || pose === 'tea')) { p.armsFront = [[[28, -88], [54, -84], [70, -78]]]; p.mug = null; }
  const t = opt.turn || 0, fc = p.face, wide = type === 'checkpoint';
  const bw = wide ? 42 : 32; // полуширина корпуса: "Чекпоинт" шире
  const legs = p.feet.map(([fx, fy], i) => {
    const hip = [i ? 11 : -11, -38];
    return P(limbD([hip, [fx * .55 + hip[0] * .45, -24], [fx, fy - 10]], 6), K.ink, K.ink, W2);
  }).join('');
  const shoes = p.feet.map(([fx, fy], i) => {
    const s = i ? 1 : -1;
    return P(`M${fx - 5 * s} ${fy - 12} L${fx + 4 * s} ${fy - 12} C${fx + 15 * s} ${fy - 11} ${fx + 16 * s} ${fy} ${fx + 12 * s} ${fy} L${fx - 8 * s} ${fy} C${fx - 10 * s} ${fy} ${fx - 10 * s} ${fy - 12} ${fx - 5 * s} ${fy - 12} Z`, K.paper, K.ink, W2) +
      P(`M${fx - 9 * s} ${fy - 3} L${fx + 14 * s} ${fy - 3}`, 'none', K.ink, W2);
  }).join('');
  const body = PN(`M${-bw} -96 C${-bw - 10} -72 ${-bw - 8} -48 ${-bw - 1} -36 L${bw + 1} -36 C${bw + 8} -48 ${bw + 10} -72 ${bw} -96 C14 -102 -14 -102 ${-bw} -96 Z`, K.fill) +
    H(`M${bw - 16} -96 C${bw - 4} -72 ${bw - 2} -52 ${bw - 6} -38 L${bw + 1} -36 C${bw + 8} -48 ${bw + 10} -72 ${bw} -96 Z`) +
    P('M-15 -62 Q0 -56 15 -62 M-15 -62 L-17 -47 M15 -62 L17 -47', 'none', K.ink, W2);
  const strings = wide ? '' : `<g class="ft">${P('M-8 -92 Q-9 -84 -7 -76 M8 -92 Q9 -84 7 -76', 'none', K.ink, W2)}<circle cx="-7" cy="-74" r="2.2" style="fill:${K.ink}"/><circle cx="7" cy="-74" r="2.2" style="fill:${K.ink}"/></g>`;
  const hoodX = t * .4;
  const hood = PN(`M${-38 + hoodX} -94 C${-62 + hoodX} -130 ${-50 + hoodX} -200 ${hoodX + 1} -200 C${52 + hoodX} -200 ${62 + hoodX} -128 ${38 + hoodX} -94 C24 -86 -24 -86 ${-38 + hoodX} -94 Z`, K.fill) +
    H(`M${16 + t} -192 C${44 + hoodX} -186 ${52 + hoodX} -130 ${34 + hoodX} -98 L${24 + t} -101 C${40 + t} -130 ${34 + t} -176 ${16 + t} -192 Z`);
  const face = EL(t, -140, 31, 32, K.paper, wide ? W1 : W2);
  const hair = wide
    ? FI(`M${-31 + t} -146 C${-34 + t} -178 ${-10 + t} -184 ${4 + t} -180 C${22 + t} -184 ${36 + t} -168 ${31 + t} -146 Q${22 + t} -162 ${6 + t} -160 Q${-14 + t} -166 ${-31 + t} -146 Z`)
    : FI(`M${-27 + t} -158 Q${-22 + t} -176 ${-8 + t} -168 Q${t} -180 ${10 + t} -169 Q${20 + t} -177 ${28 + t} -156 Q${14 + t} -164 ${2 + t} -159 Q${-12 + t} -165 ${-27 + t} -158 Z`) +
      P(`M${6 + t} -174 C${6 + t} -186 ${16 + t} -192 ${24 + t} -186`, 'none', K.ink, W1);
  const collar = wide ? P('M-20 -98 Q0 -88 20 -98', 'none', K.ink, W2) : P('M-26 -96 Q0 -78 26 -96', 'none', K.ink, W1) + EL(-27, -97, 6.5, 9, K.paper, W2) + EL(27, -97, 6.5, 9, K.paper, W2);
  const head = (wide ? '' : hood) + face + hair + collar;
  const lx = (fc.look || [0, 0])[0], ly = (fc.look || [0, 0])[1];
  const x1 = t - 12 + lx, x2 = t + 12 + lx, ey = -142 + ly;
  const faceSvg = `<g class="eyes">${coderEyes(fc.eyes, x1, x2, ey)}</g>` + brows(fc.brows, x1, x2, ey - 14) + mouth(fc.mouth, t + 2 + lx * .5, -124) +
    (fc.blush ? P(`M${t - 26} -128 l4 -7 M${t - 21} -128 l4 -7 M${t + 18} -129 l4 -7 M${t + 23} -129 l4 -7`, 'none', K.mute, W3) : '');
  const icon = p.icon === 'sweat' ? SWEAT(62, -138) : p.icon === 'q' ? QM(56, -206, 1.1) : '';
  const mug = p.mug ? `<g>${P(`M${p.mug[0] - 9} ${p.mug[1] - 12} H${p.mug[0] + 9} L${p.mug[0] + 8} ${p.mug[1] + 7} Q${p.mug[0]} ${p.mug[1] + 10} ${p.mug[0] - 8} ${p.mug[1] + 7} Z`, K.paper, K.ink, W2)}${P(`M${p.mug[0] + 9} ${p.mug[1] - 7} q8 0 8 6 q0 6 -8 6`, 'none', K.ink, W2)}${P(`M${p.mug[0] - 3} ${p.mug[1] - 18} q-4 -6 0 -11 M${p.mug[0] + 4} ${p.mug[1] - 18} q-4 -6 0 -11`, 'none', K.mute, W3)}</g>` : '';
  const sx = wide ? (bw + 2) / 30 : 1; // плечи шире у "Чекпоинта"
  const shoulder = (a) => a.map(([x, y], i) => (i === 0 ? [x * sx, y] : [x + Math.sign(x) * (sx - 1) * 30, y]));
  const armsBack = (p.arms || []).map((a) => arm(shoulder(a))).join('');
  const armsFront = (p.armsFront || []).map((a) => arm(shoulder(a))).join('');
  const armsTop = (p.armsTop || []).map((a) => arm(shoulder(a))).join('');
  // галочка "Перед каждым заданием" - под правой рукой, где бы рука ни была
  const hands = [...(p.armsFront || []), ...(p.armsTop || []), ...(p.arms || [])].map((a) => shoulder(a)[a.length - 1]);
  const rh = hands.sort((a, b) => b[0] - a[0])[0] || [70, -78];
  const prop = type === 'copier' ? folders() : type === 'every' ? checkBox(rh[0] + 12, rh[1] + 4) : '';
  const line = `<ellipse cx="0" cy="1" rx="${bw + 8}" ry="6" style="fill:url(#hatch)"/>` + legs + shoes + body + strings + armsBack +
    `<g transform="rotate(${p.head} 0 -96)">${head}</g>` + mug + (type === 'copier' ? prop : '') + armsFront + (type === 'every' ? prop : '') + armsTop;
  return `<g class="hero coder t-${type} p-${pose} ${p.react || ''}" data-react="${p.react || ''}"><g transform="rotate(${p.lean})">
    ${lineGroup(line, opt.boil)}
    <g transform="rotate(${p.head} 0 -96)">${faceSvg}</g>
    ${icon}</g></g>`;
}

// ---------- агент ----------
// Вежливый, старательный, буквальный. Не злодей и не клоун: "уверен, а зря" из D2 убрано (канон, раздел 7).
export const AGENT_STATES = {
  typing: { lean: 9, cursor: 1, face: { eyes: 'pix', mouth: 'flat', brows: 'focus', look: [6, 5] },
    arms: [[[-68, -72], [-84, -58], [-76, -44]], [[68, -72], [78, -54], [64, -44]]] },
  done: { lean: -2, face: { eyes: 'arc', mouth: 'smile' }, react: 'r-jump',
    arms: [[[-68, -70], [-80, -56], [-76, -44]], [[68, -76], [88, -100], [84, -128]]] },
  asking: { lean: -8, face: { eyes: 'odd', mouth: 'o', brows: 'raise' }, icon: 'q',
    arms: [[[-68, -70], [-80, -56], [-76, -44]], [[68, -76], [96, -96], [76, -122]]] },
  shrug: { lean: 0, face: { eyes: 'pix', mouth: 'wavy', brows: 'worried' }, react: 'r-sink',
    arms: [[[-68, -76], [-98, -84], [-112, -104]], [[68, -76], [98, -84], [112, -104]]] },
  waiting: { lean: 0, cursor: 1, face: { eyes: 'pix', mouth: 'side', brows: 'focus' }, wide: 1,
    arms: [[[-68, -70], [-86, -60], [-68, -50]], [[68, -70], [84, -56], [76, -42]]] },
  back: { lean: 3, face: null, back: 1, // спиной: курсор не мигает (экран 01.0)
    arms: [[[-68, -70], [-80, -56], [-76, -44]], [[68, -70], [80, -56], [76, -44]]] },
};
function agentEyes(type, x1, x2, y) {
  switch (type) {
    case 'arc': return P(`M${x1 - 7} ${y + 2} Q${x1} ${y - 7} ${x1 + 7} ${y + 2} M${x2 - 7} ${y + 1} Q${x2} ${y - 8} ${x2 + 7} ${y + 1}`, 'none', K.ink, W1);
    case 'odd': return `<rect x="${x1 - 4}" y="${y - 4}" width="8" height="9" rx="3" style="fill:${K.ink}"/>` + CI(x2, y - 1, 7.5, K.paper, W2) + `<circle cx="${x2}" cy="${y}" r="2.8" style="fill:${K.ink}"/>`;
    default: return `<rect x="${x1 - 5}" y="${y - 7}" width="10" height="13" rx="3" style="fill:${K.ink}"/><rect x="${x2 - 5}" y="${y - 8}" width="10" height="14" rx="3" style="fill:${K.ink}"/><rect x="${x1 - 1}" y="${y - 5}" width="3" height="3" style="fill:${K.paper}"/><rect x="${x2 - 1}" y="${y - 6}" width="3" height="3" style="fill:${K.paper}"/>`;
  }
}
export function agent(state = 'waiting', opt = {}) {
  const s = AGENT_STATES[state] || AGENT_STATES.waiting, t = opt.turn || 0, fc = s.face;
  let faceSvg = '';
  if (fc) {
    const lx = (fc.look || [0, 0])[0], ly = (fc.look || [0, 0])[1];
    const x1 = t - 17 + lx, x2 = t + 16 + lx, ey = -96 + ly;
    faceSvg = `<g class="eyes">${agentEyes(fc.eyes, x1, x2, ey)}</g>` + brows(fc.brows, x1, x2, ey - 15) + mouth(fc.mouth, t + lx * .5, -76);
  }
  const footR = s.wide ? 40 : 24;
  const legs = P(`M-22 -38 L-24 -10 M22 -38 L${footR - 2} -10`, 'none', K.ink, W1) +
    P(`M-36 0 Q-36 -12 -24 -12 Q-12 -12 -12 0 Z`, K.ink, K.ink, W2) + `<g class="foot-r">${P(`M${footR - 12} 0 Q${footR - 12} -12 ${footR} -12 Q${footR + 12} -12 ${footR + 12} 0 Z`, K.ink, K.ink, W2)}</g>`;
  const cable = `<g class="ft-cable">${P('M64 -46 C100 -40 90 -4 116 -8', 'none', K.ink, W2)}${P('M116 -15 h11 v13 h-11 Z', K.paper, K.ink, W2)}${P('M127 -12 h6 M127 -5 h6', 'none', K.ink, W2)}</g>`;
  const side = t ? PN('M68 -132 L82 -122 V-46 L68 -36 Z', K.fill) : '';
  const arms = s.arms.map((a, i) => arm(a, 4.5, K.paper, i ? 1 : -1)).join('');
  const box = s.back
    ? PN('M-56 -136 H56 Q68 -136 68 -124 V-48 Q68 -36 56 -36 H-56 Q-68 -36 -68 -48 V-124 Q-68 -136 -56 -136 Z', K.fill) + H('M-68 -100 H68 V-48 Q68 -36 56 -36 H-56 Q-68 -36 -68 -48 Z')
    : PN('M-56 -136 H56 Q68 -136 68 -124 V-48 Q68 -36 56 -36 H-56 Q-68 -36 -68 -48 V-124 Q-68 -136 -56 -136 Z', K.paper) +
      H('M68 -78 V-48 Q68 -36 56 -36 H24 Z') +
      P('M-68 -114 V-124 Q-68 -136 -56 -136 H56 Q68 -136 68 -124 V-114 Z', K.agent, K.ink, W2);
  const line = `<ellipse cx="0" cy="1" rx="42" ry="6" style="fill:url(#hatch)"/>` + cable + legs + arms + side + box;
  const cursor = s.cursor ? `<rect class="cursor" x="-52" y="-62" width="9" height="17" style="fill:${K.ink}"/>` : '';
  const prompt = s.back ? '' : P('M-58 -54 l8 -5 l-8 -5', 'none', K.ink, W2);
  const icon = s.icon === 'q' ? QM(92, -160, 1.1) : s.icon === 'sweat' ? SWEAT(72, -160) : '';
  const dots = s.back ? '' : P('M-60 -125 h4 M-51 -125 h4 M-42 -125 h4', 'none', K.paper, W1);
  return `<g class="hero agent p-${state} ${s.react || ''}" data-react="${s.react || ''}"><g transform="rotate(${s.lean})">
    ${lineGroup(line, opt.boil)}
    ${dots}${faceSvg}${prompt}${cursor}${icon}</g></g>`;
}

// spec-строка из контента: "coder:panic", "coder:calm:checkpoint", "agent:done:boil"
export function heroSvg(spec) {
  const [kind, pose, ...rest] = spec.split(':');
  const opt = {};
  for (const r of rest) {
    if (r === 'boil') opt.boil = 1;
    else if (r === '34') opt.turn = 8;
    else if (r === '34a') opt.turn = -7;
    else if (CODER_TYPES[r]) opt.type = r;
  }
  if (kind === 'coder') return coder(pose, opt);
  if (kind === 'agent') return agent(pose, opt);
  throw new Error('неизвестный герой: ' + spec);
}
