// Компоненты интерфейса -> строка HTML. Одни и те же функции рисуют страницу на сборке и стайлгайд.
// Тексты приходят готовыми строками (из словаря локали), сюда не вписываются.
import { K, W2, P, LN, esc } from './svg.js';

const attrs = (o = {}) => Object.entries(o).filter(([, v]) => v !== undefined && v !== false && v !== null)
  .map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${esc(v)}"`)).join('');

// кнопка от руки; kind: '' | 'primary' (жёлтая, одна на экран) | 'teaser' | 'svc'
export function btn(label, { kind = '', href, ...rest } = {}) {
  const cls = `btn sk ${kind}`.trim();
  return href ? `<a class="${cls}" href="${esc(href)}"${attrs(rest)}>${esc(label)}</a>` : `<button type="button" class="${cls}"${attrs(rest)}>${esc(label)}</button>`;
}
// кнопка-тизер дописывает фразу и ведёт на следующий экран; до хода скрыта, вместо неё "пропустить"
export function teaser(label, href, { wait = false, skip } = {}) {
  return `<a class="btn sk teaser${wait ? ' wait' : ''}" href="${esc(href)}" data-teaser>${esc(label)}</a>` +
    (skip ? `<a class="skip${wait ? ' on' : ''}" href="${esc(href)}" data-skip>${esc(skip)}</a>` : '');
}
// метка режима: move "Твой ход", watch "Смотри", bet "Как думаешь?"
export function modeLabel(kind, text) { return text ? `<p class="mode m-${kind}">${esc(text)}</p>` : ''; }

// служебные кнопки по шагу: подсказка сразу, "шаг назад" после первого хода, "решение" после второй подсказки или неудачи
export function service(ui, { hint = true, back = true, solve = true } = {}) {
  return `<div class="service">` +
    (hint ? btn(ui.hint.replace('{n}', '1'), { kind: 'svc', 'data-svc': 'hint', class: undefined }) : '') +
    (back ? btn(ui.stepBack, { kind: 'svc', 'data-svc': 'back' }) : '') +
    (solve ? btn(ui.solve, { kind: 'svc', 'data-svc': 'solve' }) : '') +
    `</div><p class="hint" aria-live="polite" data-hint-out></p>`;
}

// ставка: <details> работает и без JS; JS оставляет открытым один вариант
export function bets(options, { name } = {}) {
  return `<div class="bets" data-bets="${esc(name || '')}">` + options.map((o, i) =>
    `<details class="bet" data-opt="${i}"><summary class="sk">${esc(o.label)}</summary><p class="react">${esc(o.react)}</p></details>`).join('') + `</div>`;
}

// слоты и плитки: плиток видно только у активного слота
export function slots(list, { filled = [], next = 0 } = {}) {
  return `<div class="slots" data-slots>` + list.map((s, i) => {
    const f = filled[i];
    return `<div class="slot"><div class="box sk ${f ? '' : 'empty'} ${!f && i === next ? 'next' : ''}" data-slot-box="${i}">${esc(f || s.placeholder)}</div><small>${esc(s.label)}</small></div>`;
  }).join('') + `</div>`;
}
export function tiles(slotIndex, list, { on = false } = {}) {
  return `<div class="tiles${on ? ' on' : ''}" data-slot="${slotIndex}">` + list.map((t) =>
    `<button type="button" class="tile sk" data-tile="${esc(t.id)}">${esc(t.label)}</button>`).join('') + `</div>`;
}

// фишка "что сделал агент": свёрнута по умолчанию
export function chip(ui, cmd, note) {
  return `<details class="chip"><summary><span class="mk" aria-hidden="true" data-mk>+</span> ${esc(ui.agentDid)}</summary><pre class="term"><code>${esc(cmd)}</code></pre>` +
    (note ? `<p class="note">${esc(note)}</p>` : '') + `</details>`;
}
// реплика агента (длинная - всегда Golos, не рукописный)
export function say(who, text, { agent = true } = {}) {
  return `<div class="say sk${agent ? ' agent' : ''}"><b>${esc(who)}</b>${esc(text)}</div>`;
}

// значок темы: солнце и луна от руки
export function themeIcon() {
  const sun = `<g class="sun"><circle cx="15" cy="15" r="6" style="fill:none;stroke:${K.ink};stroke-width:${W2}"/>` + LN('M15 2 v4 M15 24 v4 M2 15 h4 M24 15 h4 M5.8 5.8 l2.8 2.8 M21.4 21.4 l2.8 2.8 M5.8 24.2 l2.8 -2.8 M21.4 8.6 l2.8 -2.8', K.ink, W2) + `</g>`;
  const moon = `<g class="moon">${P('M19 4 C10 5 6 12 8 18 C10 24 18 27 25 22 C17 23 12 17 13 11 C13.6 8 16 5 19 4 Z', 'none', K.ink, W2)}</g>`;
  return `<svg viewBox="0 0 30 30" aria-hidden="true">${sun}${moon}</svg>`;
}
export function themeToggle(ui) {
  return `<button type="button" class="theme" data-theme-toggle aria-label="${esc(ui.themeToggle)}">${themeIcon()}</button>`;
}
// переключатель языка: только существующие переводы этой страницы
export function langSwitch(alts, current, ui) {
  if (alts.length < 2) return '';
  return `<nav class="langs" aria-label="${esc(ui.language)}">` + alts.map((a) =>
    `<a href="${esc(a.href)}" hreflang="${a.locale}" lang="${a.locale}"${a.locale === current ? ' aria-current="true"' : ''}>${a.locale.toUpperCase()}</a>`).join('') + `</nav>`;
}
// рамка главы: назад, название + прогресс, язык, тема. "Чистого прохода" в рамке нет.
export function frame({ ui, title, homeHref, progress = 0, alts = [], locale, menu = '' }) {
  return `<header class="frame"><a class="back" href="#" data-back aria-label="${esc(ui.back)}" aria-disabled="true">&lt;</a>` +
    `<div class="title"><h1 class="chh"><a class="chname" href="${esc(homeHref)}" data-menu-toggle aria-haspopup="true">${esc(title)}</a></h1>` +
    `<div class="bar" role="progressbar" aria-label="${esc(ui.progress)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><i style="--p:${progress}%"></i></div></div>` +
    langSwitch(alts, locale, ui) + themeToggle(ui) + `</header>` +
    (menu ? `<nav class="menu sk" hidden data-menu>${menu}</nav>` : '');
}
