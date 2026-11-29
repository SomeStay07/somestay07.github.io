// Рост коммита на графе и листы, которые в него уходят (01.3, 01.9). Всё -> строка SVG в абсолютных координатах полосы,
// как scene.graph (без transform на родителе). Движение - классы .ev в pieces.css, один раз по .go.
//   branchGrow(baseX, baseY, bx, by, name, opt) - от точки-родителя вырастает линия, появляется точка, подпись ветки;
//                                                 opt.sheets>0 и opt.from - листы съезжают в новую точку за 500 мс
//   sheetsPending(x, y, n)  - незакоммиченные листы рядом с графом (старт 01.9: "листы на столе")
//   sheetsInto(from, to, n) - только полёт листов в точку (если точку рисует scene.graph)
//   sheetsFade(x, y, n)     - откат стёр вечер: листы бледнеют на месте, без "сока" (01.9 исходы 5-8, 01.6)
//   stampHit(x, y)          - штемпель бьёт по новой точке (01.3): удар на 634 мс, под него r-hop у героя
// Таймлайн branchGrow: линия 0-300 мс, точка 250-570, листы 450-950 (стаггер 60), точка "глотает" в момент прихода листов.
// opt.sheetsDelay сдвигает листы: 01.3 берёт 134, чтобы листы пришли в 634 мс - ровно под удар штемпеля и подскок r-hop.
import { K, W2, W3, f1, SK, LN, MT, rr } from './svg.js';

const SH = { w: 22, h: 28 };
// подпись ветки от центра точки: r 11 + обводка, точка при "глотке" растягивается до 1.24 по x (~15 px) и лист в ней -
// между ними и первой буквой остаётся ~11 px воздуха в любом кадре (01.9: лист прижимался к "backup" при +16)
export const NAME_DX = 26;
// один лист: три строки текста серым, как scene.sheets, только мельче
function sheet(x, y, r = 0) {
  return `<g transform="rotate(${r} ${f1(x + SH.w / 2)} ${f1(y + SH.h / 2)})">${SK(rr(x, y, SH.w, SH.h, 2), K.paper, W2)}` +
    LN(`M${x + 5} ${y + 8} H${x + 16} M${x + 5} ${y + 14} H${x + 17} M${x + 5} ${y + 20} H${x + 13}`, K.mute, W3) + `</g>`;
}
const pos = (x, y, i) => [x + i * 12, y - i * 4, i % 2 ? 5 : -5];

export function sheetsPending(x, y, n = 2) {
  let g = '';
  for (let i = 0; i < n; i++) { const [sx, sy, r] = pos(x, y, i); g += sheet(sx, sy, r); }
  return g;
}

// лист со стола: размер и раскладка как у scene.sheets (40x48), чтобы летел тот же лист, что лежал
function deskSheet(sx, sy, r) {
  return `<g transform="rotate(${r} ${sx + 20} ${sy + 24})">${SK(rr(sx, sy, 40, 48, 3), K.paper, W2)}${LN(`M${sx + 8} ${sy + 14} H${sx + 30} M${sx + 8} ${sy + 24} H${sx + 33} M${sx + 8} ${sy + 34} H${sx + 26}`, K.mute, W3)}</g>`;
}
// листы летят в to=[x,y] (центр точки). from=[x,y] - левый верх мелкой стопки sheetsPending;
// opt.desk - from это [x, floor] стола из scene.sheets, летят листы стола
export function sheetsInto(from, to, n = 2, opt = {}) {
  const d0 = opt.delay ?? 450;
  let g = '';
  for (let i = 0; i < n; i++) {
    let sx, sy, r, w, h;
    if (opt.desk) { sx = from[0] + 6 + i * 16; sy = from[1] - 46 - i * 6; r = i % 2 ? 5 : -4; w = 40; h = 48; }
    else { [sx, sy, r] = pos(from[0], from[1], i); w = SH.w; h = SH.h; }
    const dx = to[0] - (sx + w / 2), dy = to[1] - (sy + h / 2);
    const body = opt.desk ? deskSheet(sx, sy, r) : sheet(sx, sy, r);
    g += `<g class="ev sh-fly" style="--dx:${f1(dx)}px;--dy:${f1(dy)}px;animation-delay:${d0 + i * 60}ms">${body}</g>`;
  }
  return g;
}

export function sheetsFade(x, y, n = 2) {
  return `<g class="ev sh-fade">${sheetsPending(x, y, n)}</g>`;
}

// opt.kind: 'branch' (фиолетовая ветка вверх) | 'main' (новая точка на той же линии main)
export function branchGrow(baseX, baseY, bx, by, name = '', opt = {}) {
  const main = opt.kind === 'main' || by === baseY;
  const col = main ? K.main : K.branch;
  // линия начинается от края точки-родителя, а не из центра: не перечёркивает её
  const s0 = [baseX + 9.8, baseY - 4.9];
  const d = main ? `M${baseX + 11} ${baseY} H${bx - 11}` : `M${f1(s0[0])} ${f1(s0[1])} C${baseX + 24} ${baseY - 12} ${bx - 26} ${by} ${bx - 11} ${by}`;
  let g = `<g class="ev bg-line${main ? ' flat' : ''}">${LN(d, col, W3)}</g>`;
  const n = opt.sheets && opt.from ? opt.sheets : 0, sd = opt.sheetsDelay ?? 450, arrive = sd + (n - 1) * 60 + 440;
  g += `<g class="ev bg-dot${n ? '' : ' no-gulp'}"${n ? ` style="animation-delay:250ms,${arrive}ms"` : ''}><circle cx="${f1(bx)}" cy="${f1(by)}" r="11" style="fill:${opt.fill || K.paper};stroke:${col};stroke-width:${W2}"/></g>`;
  if (name) g += `<g class="ev bg-name">${MT(bx + NAME_DX, by + 6, name, 18, 'start', col)}</g>`;
  if (opt.label) g += `<g class="ev bg-name">${opt.label}</g>`; // готовая подпись под точкой (HT из scene), появляется с именем
  if (n) g += sheetsInto(opt.from, [bx, by], n, { delay: sd, desk: opt.desk });
  return g;
}

// штемпель: ручка-груша, шейка, колодка; бьёт сверху в точку и уходит
export function stampHit(x, y) {
  const b = y - 13; // низ колодки чуть над точкой: удар закрывает её верх
  return `<g class="ev stamp">` +
    SK(`M${x - 13} ${b - 10} H${x + 13} V${b} H${x - 13} Z`, K.ink, W2) +
    SK(`M${x - 4} ${b - 10} V${b - 20} H${x + 4} V${b - 10} Z`, K.paper, W2) +
    `<ellipse cx="${x}" cy="${b - 27}" rx="9" ry="8" style="fill:${K.paper};stroke:${K.ink};stroke-width:${W2}"/>` +
    `</g>`;
}
