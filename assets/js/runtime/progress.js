// Прогресс по главам вне ключа главы: переживает сброс gt:v1:<глава> при смене contentRev.
//   gt:v1:done    = { ch01: { at } }        - глава пройдена (вход на финал)
//   gt:v1:phrases = [ { ch, at } ]          - фразы в "Моих фразах"; текст фразы берётся из HTML хаба, здесь только id главы
// Любое чужое или битое значение в localStorage не роняет страницу и не стирает эти ключи: читаем с проверкой формы,
// пишем, только добавляя своё к тому, что уже лежит (чужие записи сохраняются как есть).
export const DONE = 'gt:v1:done', PHRASES = 'gt:v1:phrases';
const ID = /^[a-z0-9_-]{1,40}$/;
const raw = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const parse = (s) => { if (s == null) return undefined; try { return JSON.parse(s); } catch (e) { return undefined; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// пройденные главы: объект id -> {at}; битое значение читается как "ничего не пройдено"
export function readDone() {
  const v = parse(raw(DONE));
  if (!isObj(v)) return {};
  const out = {};
  for (const [k, x] of Object.entries(v)) if (ID.test(k) && isObj(x)) out[k] = x;
  return out;
}
// фразы: только записи {ch: id}; последняя запись главы побеждает, порядок - по первому появлению
export function readPhrases() {
  const v = parse(raw(PHRASES));
  if (!Array.isArray(v)) return [];
  const seen = new Map();
  for (const x of v) if (isObj(x) && typeof x.ch === 'string' && ID.test(x.ch)) seen.set(x.ch, x);
  return [...seen.values()];
}
const today = () => new Date().toISOString().slice(0, 10);
// вход на финал главы: глава пройдена и фраза лежит в "Моих фразах".
// Битое значение ключа (не объект / не массив) заменяется целым; валидное только дополняется, чужие записи остаются.
export function markDone(ch, at = today()) {
  if (!ID.test(ch)) return false;
  const cur = parse(raw(DONE));
  const done = isObj(cur) ? cur : {};
  if (!isObj(done[ch])) done[ch] = { at };
  const okDone = put(DONE, done);
  const list = parse(raw(PHRASES));
  const items = Array.isArray(list) ? list : [];
  if (!items.some((x) => isObj(x) && x.ch === ch)) items.push({ ch, at });
  return put(PHRASES, items) && okDone;
}
// прогресс главы gt:v1:<id>: только объект schema 1 со строковым screenId, иначе null
export function readChapter(id) {
  const v = parse(raw(`gt:v1:${id}`));
  return isObj(v) && v.schema === 1 && typeof v.screenId === 'string' ? v : null;
}
