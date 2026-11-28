// Ярлык над героем (01.8): бумажная бирка с дыркой, верёвочка к капюшону. Появляется после поведения (КАНОН, раздел 5).
//   heroTag(hx, hy, text, opt) -> строка SVG в координатах полосы. hx, hy - макушка героя (в полосе: x героя, пол - 120).
//   opt.appear - бирка падает и качается 360 мс по .go; opt.maxX - правый край полосы (420); opt.y - верх бирки (0)
// Высота бирки 26: в полосе 01.8 она проходит над пином графа (верх пина на y=26), не задевая его.
// Цвет не жёлтый: жёлтое на 01.8 одно - книжка.
import { K, W2, W3, f1, SK, LN, HT } from './svg.js';
import { handWidth, HAND } from './book.js';

export const TAG_H = 26;
export const tagWidth = (text) => Math.ceil(handWidth(text) + 32);

export function heroTag(hx, hy, text, opt = {}) {
  const w = tagWidth(text), h = TAG_H, maxX = opt.maxX ?? 420;
  const x = Math.max(2, Math.min(hx - 14, maxX - 2 - w)), y = opt.y ?? 0;
  const d = `M${x + 9} ${y} H${x + w - 5} Q${x + w} ${y} ${x + w} ${y + 5} V${y + h - 5} Q${x + w} ${y + h} ${x + w - 5} ${y + h} H${x + 9} L${x} ${y + h - 8} V${y + 8} Z`;
  const hx0 = x + 8, hy0 = y + h / 2;
  const string = LN(`M${hx0} ${hy0} C${x - 1} ${y + h + 2} ${hx - 6} ${hy - 9} ${hx} ${hy}`, K.ink, W3);
  return `<g class="ev tag${opt.appear ? ' tag-in' : ''}">` + SK(d, K.paper, W2) +
    `<circle cx="${f1(hx0)}" cy="${f1(hy0)}" r="2.6" style="fill:${K.paper};stroke:${K.ink};stroke-width:${W3}"/>` +
    HT(x + 17, y + 19, text, HAND, 'start') + string + `</g>`;
}
