// Хаб: плашка "Продолжить" (только при прогрессе), события карточек и "Отправить себе в Telegram".
import { store } from './common.js';
import { track } from './track.js';

const box = document.querySelector('[data-resume]');
if (box) {
  const key = `gt:v1:${box.dataset.chapter}`, P = store.get(key);
  const ids = (box.dataset.ids || '').split(','); // порядок экранов главы - из сборки
  if (P && P.screenId && ids.includes(P.screenId)) {
    box.querySelector('[data-fill="n"]').textContent = String(ids.indexOf(P.screenId) + 1);
    const a = box.querySelector('[data-resume-link]');
    a.href = box.dataset.href + '#s-' + P.screenId;
    a.addEventListener('click', () => track('resume_click', { screen: P.screenId }));
    box.hidden = false;
    track('resume_shown', { screen: P.screenId });
    box.querySelector('[data-resume-close]').addEventListener('click', () => { try { localStorage.removeItem(key); } catch (e) { } box.hidden = true; });
  }
}
document.querySelectorAll('[data-hook]').forEach((a) => a.addEventListener('click', () => track('hook_pick', { card: a.dataset.hook })));
document.querySelectorAll('[data-save-tg]').forEach((a) => a.addEventListener('click', () => track('save_tg', { place: 'hub' })));
