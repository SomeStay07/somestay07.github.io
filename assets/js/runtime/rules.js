// Правила игры, общие для сборки и браузера: что показать из состояния движка, победа по состоянию, стёрт ли вечер.
// Чистые функции над состоянием git-sim.
import * as G from '../engine/git-sim.js';

const cmpC = (a, b) => (a < b ? -1 : a > b ? 1 : 0); // как LC_ALL=C sort: по кодам символов

// файлы коммита относительно родителя, LC_ALL=C, через ", " ({files} в ответах агента)
export function commitFiles(state, hash) {
  const c = state.commits[hash];
  if (!c) return [];
  const parent = c.parents[0] ? state.commits[c.parents[0]].tree : {};
  const paths = new Set([...Object.keys(c.tree), ...Object.keys(parent)]);
  return [...paths].filter((p) => c.tree[p] !== parent[p]).sort(cmpC);
}
// файлы, которые поменялись в рабочей папке между двумя состояниями (что "откатил" агент)
export function changedFiles(from, to) {
  const paths = new Set([...Object.keys(from.work), ...Object.keys(to.work)]);
  return [...paths].filter((p) => from.work[p] !== to.work[p]).sort(cmpC);
}
// новый коммит состояния to относительно from (первый, которого не было)
export function newCommit(from, to) {
  return Object.keys(to.commits).find((h) => !from.commits[h]) || null;
}
// переменные шаблона ответа агента: {files} {branch} {hash}
export function agentVars(start, end) {
  const h = newCommit(start, end);
  return { files: h ? commitFiles(end, h).join(', ') : '', branch: end.head.branch || '', hash: h || G.headHash(end) || '' };
}
export const fillVars = (s, vars) => s.replace(/\{(files|branch|hash|bet|friend|n|date)\}/g, (m, k) => (vars[k] ?? m));

// вечер стёрт: слова нет ни в рабочей папке, ни в одном коммите
export function erased(state, word) {
  if (Object.values(state.work).some((v) => v.includes(word))) return false;
  return !Object.values(state.commits).some((c) => Object.values(c.tree).some((v) => v.includes(word)));
}

// победа по состоянию: инварианты движка + "в ветке N коммитов"
export function isWin(state, spec) {
  const custom = spec.filter((c) => c.type === 'commits');
  const rest = spec.filter((c) => c.type !== 'commits');
  if (!G.invariants(state, rest).ok) return false;
  return custom.every((c) => state.branches[c.ref] && G.logOf(state, c.ref).length === c.count);
}

export const outcomeFor = (outcomes, phrase) => outcomes.find((o) => o.match.every((x, i) => x === '*' || x === phrase[i])) || null;
