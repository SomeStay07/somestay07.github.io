// Книжка правил D2 (экраны 01.8 и финал). Две функции, обе -> строка SVG в координатах полосы мира (пол = floor).
//   bookClosed(x, floor, lines, opt) - закрытая, замена scene.book с той же подписью: ширина 76 (WIDTH.book)
//   bookOpen(x, floor, opt)          - открытая: левая страница узкой полосой (книжка видна чуть слева),
//                                      правила рукописным 24 на правой; новая строка пишется от руки за 600 мс
// Жёлтая заливка (--pin-f) у обложки только при opt.primary: на 01.8 книжка - единственное жёлтое.
// Движение - классы .ev (book.css / pieces.css), проигрываются один раз, когда runtime ставит .go на группу или svg.
// Покой = конечный кадр: без .go и при reduced motion строка видна целиком, карандаш спрятан.
import { K, W2, W3, f1, SK, LN, HT, P, esc, rr } from './svg.js';

export const HAND = 24;     // рукописный в полосе мира: 24 единицы = 20 px на телефоне (масштаб .85)
export const LINE_H = 24;   // шаг строки в книжке
export const BOOK_W = { closed: 76, open: 164, wide: 300 }; // open - полоса 01.8: герой 100 + граф 140 (шаг 80) + книжка 164 + зазоры = 420; wide - финал
const CW = 0.43;            // средняя ширина буквы Caveat 700 в долях кегля: замер в Chrome 28.11.2026 дал 0.38-0.45

export const handWidth = (s, size = HAND) => String(s).length * CW * size;
// перенос по словам; " - " приклеивается к предыдущему слову, строка не начинается с дефиса
export function wrapHand(text, maxW, size = HAND) {
  const words = String(text).replace(/ +- +/g, ' - ').split(/ +/).filter(Boolean);
  const out = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (cur && handWidth(next, size) > maxW) { out.push(cur); cur = w; } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

// ---------- закрытая ----------
// lines - сколько правил уже вписано (штрихи на наклейке), как у scene.book
export function bookClosed(x, floor, lines = 0, opt = {}) {
  const w = 56, h = 68, y = floor - h - 6;
  const cover = opt.primary ? K.pinf : K.paper;
  let g = SK(rr(x + 5, y + 4, w, h, 5), K.paper, W2) +                          // блок страниц за обложкой
    LN(`M${x + w + 1} ${y + 14} V${y + h - 2} M${x + w - 3} ${y + h + 1} H${x + 14}`, K.ink, W3) +
    SK(rr(x, y, w, h, 6), cover, W2) +                                          // обложка
    LN(`M${x + 10} ${y + 3} Q${x + 9} ${y + h / 2} ${x + 10} ${y + h - 3}`, K.ink, W3) + // корешок
    SK(rr(x + 17, y + 11, 28, 26, 3), K.paper, W3);                             // наклейка
  for (let i = 0; i < 3; i++) g += LN(`M${x + 22} ${y + 19 + i * 7} H${x + 40 - (i === 2 ? 6 : 0)}`, i < lines ? K.ink : K.soft, W3);
  g += P(`M${x + w - 10} ${y - 2} Q${x + w - 11} ${y + h / 2} ${x + w - 10} ${y + h + 2}`, 'none', K.ink, W2); // резинка
  if (opt.tap) g = `<g class="tap pulse" data-tap="${opt.tap}" role="button" tabindex="0" aria-label="${esc(opt.label || '')}">${g}<rect x="${x - 8}" y="${floor - 86}" width="76" height="86" style="fill:transparent"/></g>`;
  return g;
}

// ---------- открытая ----------
// opt.lines  - правила по порядку (строки из локали, уже готовые)
// opt.write  - индекс правила, которое пишется сейчас (-1 - ничего не пишется)
// opt.open   - книжка только что открылась: страница разворачивается 220 мс, письмо стартует после
// opt.w      - ширина (BOOK_W.open в полосе 01.8, BOOK_W.wide в финале); opt.minLines - пустых линеек минимум
// opt.primary- жёлтая обложка (по умолчанию да: та же книжка, что была закрытой)
export function bookOpen(x, floor, opt = {}) {
  const w = opt.w || BOOK_W.open, rules = opt.lines || [], write = opt.write ?? -1;
  const ls = (w < 200 ? 22 : Math.round(w * 0.15));            // левая страница - узкая полоса
  const sp = x + ls, tx = sp + 8, right = x + w - 4;
  const inner = right - tx - 5;
  const wrapped = rules.map((r) => wrapHand(r, inner));
  const n = Math.max(wrapped.reduce((s, l) => s + l.length, 0), opt.minLines ?? 3);
  const ph = 22 + n * LINE_H, top = floor - 4 - ph;         // высота страницы по числу строк
  const cover = opt.primary === false ? K.fill : K.pinf;
  const midR = sp + (right - sp) / 2, midL = x + 4 + (sp - x - 4) / 2;

  let g = SK(rr(x, top - 2, w, ph + 5, 6), cover, W2);     // обложка выглядывает по краям
  // левая страница: пустые линейки, чуть уходит в перспективу
  g += SK(`M${x + 4} ${top + 3} Q${f1(midL)} ${top - 1} ${sp} ${top + 2} V${floor - 3} Q${f1(midL)} ${floor - 6} ${x + 4} ${floor - 1} Z`, K.paper, W2);
  for (let i = 0; i < n; i++) g += LN(`M${x + 10} ${top + 34 + i * LINE_H} L${sp - 6} ${top + 33 + i * LINE_H}`, K.soft, W3);

  // правая страница с правилами: группа разворачивается от корешка
  let page = SK(`M${sp} ${top + 2} Q${f1(midR)} ${top - 3} ${right} ${top + 3} V${floor - 2} Q${f1(midR)} ${floor - 7} ${sp} ${floor - 3} Z`, K.paper, W2);
  let texts = '', covers = '', pens = '', rulers = '';
  const t0 = (opt.open ? 220 : 0) + (opt.delay || 0);
  const newLines = write >= 0 ? wrapped[write] || [] : [];
  const totalW = newLines.reduce((s, l) => s + handWidth(l), 0) || 1;
  let row = 0, tAcc = 0;
  wrapped.forEach((lines, ri) => {
    lines.forEach((line) => {
      const by = top + 30 + row * LINE_H, lw = handWidth(line);
      texts += HT(tx, by, line, HAND, 'start');
      if (ri === write) {
        const dur = Math.round(600 * lw / totalW), d = t0 + tAcc;
        tAcc += dur;
        covers += `<rect class="ev bw-cover" x="${f1(tx - 2)}" y="${f1(by - 20)}" width="${f1(lw + 8)}" height="26" style="fill:${K.paper};animation-delay:${d}ms;animation-duration:${dur}ms"/>`;
        pens += `<g class="ev bw-pen" style="--len:${f1(lw)}px;animation-delay:${d}ms;animation-duration:${dur}ms"><g transform="translate(${f1(tx)} ${f1(by - 2)})">${pencil()}</g></g>`;
      }
      row++;
    });
  });
  for (let i = 0; i < n; i++) rulers += LN(`M${tx - 3} ${top + 34 + i * LINE_H} L${right - 7} ${top + 35 + i * LINE_H}`, K.soft, W3);
  page += texts + covers + rulers + pens;
  g += `<g class="ev${opt.open ? ' bo-page' : ''}">${page}</g>`;
  g += LN(`M${sp} ${top + 2} Q${sp + 1} ${top + ph / 2} ${sp} ${floor - 3}`, K.ink, W3); // корешок поверх
  return g;
}
export const bookOpenHeight = (rules, w = BOOK_W.open, minLines = 3) => {
  const ls = (w < 200 ? 22 : Math.round(w * 0.15)), inner = (w - 4) - (ls + 8) - 5;
  const n = Math.max(rules.reduce((s, r) => s + wrapHand(r, inner).length, 0), minLines);
  return 22 + n * LINE_H + 7;
};

// карандаш: остриё в (0,0), корпус уходит вверх-вправо; только пока пишется строка
function pencil() {
  return `<g transform="rotate(-52)">` +
    P('M0 0 L9 -3.6 L9 3.6 Z', K.paper, K.ink, W2) + P('M0 0 L3.4 -1.4 L3.4 1.4 Z', K.ink, K.ink, 1) +
    P('M9 -3.6 H32 V3.6 H9 Z', K.paper, K.ink, W2) + P('M27 -3.6 V3.6', 'none', K.ink, W3) +
    P('M32 -3.6 Q37 -3.6 37 0 Q37 3.6 32 3.6', 'none', K.ink, W2) + `</g>`;
}
