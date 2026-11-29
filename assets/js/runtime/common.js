// Общее для всех страниц: тема, меню рамки, плашка языка. Все обработчики - addEventListener.
import { track } from './track.js';

export const store = {
  get(k) { try { const v = localStorage.getItem(k); return v === null ? null : JSON.parse(v); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* приватный режим: работаем без памяти */ } },
};

export function initTheme() {
  document.querySelectorAll('[data-theme-toggle]').forEach((b) => b.addEventListener('click', () => {
    const d = document.documentElement, next = d.dataset.theme === 'dark' ? 'light' : 'dark';
    d.dataset.theme = next;
    try { localStorage.setItem('gt:theme', next); } catch (e) { }
    track('theme', { theme: next });
  }));
}

export function initMenu() {
  const toggle = document.querySelector('[data-menu-toggle]'), menu = document.querySelector('[data-menu]');
  if (!toggle || !menu) return;
  toggle.addEventListener('click', (e) => {
    e.preventDefault();
    const open = menu.hidden;
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { menu.hidden = true; toggle.focus(); } });
  document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target) && e.target !== toggle && !toggle.contains(e.target)) menu.hidden = true; });
}

// "This page is available in English": только по языку браузера, без редиректа, закрывается навсегда
export function initBanner() {
  const b = document.querySelector('[data-banner]');
  if (!b || store.get('gt:banner-closed')) return;
  let alts = [];
  try { alts = JSON.parse(b.dataset.banner); } catch (e) { return; }
  const langs = (navigator.languages || [navigator.language || '']).map((l) => String(l).slice(0, 2).toLowerCase());
  const pick = alts.find((a) => langs[0] === a.locale);
  if (!pick) return;
  const link = b.querySelector('[data-banner-link]');
  link.textContent = pick.text; link.href = pick.href; link.hreflang = pick.locale; link.lang = pick.locale;
  b.hidden = false;
  b.querySelector('[data-banner-close]').addEventListener('click', () => { b.hidden = true; store.set('gt:banner-closed', true); });
}

export async function copyText(text, el) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {
    // отказ clipboard (нет жеста, WebView): выделяем текст, человек копирует сам
    if (el) { const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); el.focus?.(); }
    return false;
  }
}

// знак раскрытия у <summary>: "+" закрыто, "-" открыто (разметка ставит "+", без JS знак остаётся "+")
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (!(d instanceof HTMLDetailsElement)) return;
  const mk = d.querySelector(':scope > summary [data-mk]');
  if (mk) mk.textContent = d.open ? '-' : '+';
}, true);
