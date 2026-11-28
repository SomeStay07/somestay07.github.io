// Хук аналитики. Сейчас ничего не отправляет: счётчик будет анонимный, схему выбирают (решение Тимура 27.11.2026).
// Когда выберут - подключить его тут, в одном месте: window.gtCounter = (kind, name, params) => {...}.
// Без счётчика вызовы копятся в window.gtQueue (не больше 200) и никуда не уходят. Ошибка счётчика страницу не ломает.
const queue = (window.gtQueue = window.gtQueue || []);
function send(kind, name, params) {
  try {
    if (queue.length < 200) queue.push([kind, name, params || {}, Date.now()]);
    if (typeof window.gtCounter === 'function') window.gtCounter(kind, name, params || {});
  } catch (e) { /* счётчик не должен ломать тренажёр */ }
}
// событие: track('bet_pick', {screen:'bet-undo', option:2})
export const track = (event, params) => send('event', event, params);
// просмотр страницы или экрана: hit('/01-otkati-vsyo/#s-evening')
export const hit = (path, params) => send('hit', path, params);
