// 404 одна на весь сайт: язык текста - по префиксу пути (/en/..., /fr/..., /es/...), без префикса - RU.
const all = JSON.parse(document.getElementById('gt-404').textContent);
const m = /^\/(en|fr|es)(\/|$)/.exec(location.pathname);
const L = m && all[m[1]] ? m[1] : null;
if (L) {
  const s = all[L];
  document.documentElement.lang = L;
  document.title = s.title;
  document.querySelector('[data-404="title"]').textContent = s.title;
  document.querySelector('[data-404="p"]').textContent = s.p;
  const a = document.querySelector('[data-404="home"]');
  a.textContent = s.home; a.href = s.href;
}
