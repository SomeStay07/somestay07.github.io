// Стайлгайд: тема, повтор реакции героя, hex каждого токена в каждой теме.
import { initTheme, initMenu } from './common.js';
initTheme(); initMenu();
document.querySelectorAll('[data-replay]').forEach((b) => b.addEventListener('click', () => {
  b.classList.add('live');
  b.querySelectorAll('.hero').forEach((h) => { h.classList.remove('go'); void h.getBoundingClientRect(); h.classList.add('go'); });
}));
document.querySelectorAll('[data-hex]').forEach((s) => {
  const pane = s.closest('[data-theme]');
  s.textContent = getComputedStyle(pane).getPropertyValue('--' + s.dataset.hex).trim();
});
