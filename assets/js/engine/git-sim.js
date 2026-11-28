// git-sim.js - модель Git для тренажёра. Чистые функции над JSON-состоянием.
// Каждая операция: (state, ...) -> {ok, state, output, events}. Входное состояние не меняется.

const cp = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
const K = Object.keys;
const uniq = (...objs) => [...new Set(objs.flatMap(K))].sort();
const isStr = (v) => typeof v === 'string';
const res = (state, output = '', events = [], ok = true) => ({ ok, state, output, events });
const fail = (state, output) => res(state, output, [{ type: 'error', message: output }], false);

// ---------- состояние ----------
export function init({ user = 'you', branch = 'main', files = {} } = {}) {
  return { user, clock: 0, work: { ...files }, index: {}, commits: {}, branches: {}, head: { branch },
    reflog: {}, stash: [], op: null, remoteRefs: {}, upstream: {} };
}
export const headHash = (s) => (s.head.branch ? s.branches[s.head.branch] ?? null : s.head.detached);
export const tree = (s, h) => (h ? s.commits[h].tree : {});
const headTree = (s) => tree(s, headHash(s));
const short = (h) => (h ? h.slice(0, 7) : '0000000');
const subject = (m) => m.split('\n')[0];

function cyrb53(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}
const sortObj = (o) => Object.fromEntries(K(o).sort().map((k) => [k, o[k]]));

// номер коммита зависит от снимка, родителей, сообщения, автора и шага времени
function makeCommit(s, t, parents, message) {
  s.clock++;
  const c = { tree: sortObj(t), parents, message, author: s.user, time: s.clock };
  const body = JSON.stringify(c);
  let id, salt = 0;
  do id = cyrb53(body + (salt++ || '')).slice(0, 7);
  while (s.commits[id] && JSON.stringify(s.commits[id]) !== body);
  s.commits[id] = c;
  return id;
}
function log(s, ref, old, hash, msg) { (s.reflog[ref] ||= []).push({ old: old ?? null, hash, msg }); }

function moveHead(s, hash, msg, ev) {
  const old = headHash(s);
  if (s.head.branch) { s.branches[s.head.branch] = hash; log(s, s.head.branch, old, hash, msg); }
  else s.head.detached = hash;
  log(s, 'HEAD', old, hash, msg);
  ev.push({ type: 'branch_moved', branch: s.head.branch || 'HEAD', from: old, to: hash });
}

// ---------- ревизии ----------
export function resolve(s, rev) {
  if (rev == null) return null;
  const m = rev.match(/^(.*?)((?:[~^]\d*)*)$/);
  const base = m[1];
  let h = null;
  const rl = base.match(/^(.*)@\{(\d+)\}$/);
  if (rl) { const L = s.reflog[rl[1] || 'HEAD'] || []; h = L[L.length - 1 - +rl[2]]?.hash ?? null; }
  else if (base === 'HEAD' || base === '@') h = headHash(s);
  else if (base in s.branches) h = s.branches[base];
  else if (base in s.remoteRefs) h = s.remoteRefs[base];
  else if (/^[0-9a-f]{4,}$/.test(base)) { const c = K(s.commits).filter((k) => k.startsWith(base)); if (c.length === 1) h = c[0]; }
  for (const op of m[2].match(/[~^]\d*/g) || []) {
    if (!h) return null;
    const n = op.length > 1 ? +op.slice(1) : 1;
    if (op[0] === '~') for (let i = 0; i < n && h; i++) h = s.commits[h].parents[0] ?? null;
    else h = n === 0 ? h : s.commits[h].parents[n - 1] ?? null;
  }
  return h;
}
export function ancestors(s, h) {
  const seen = new Set(), st = [h];
  while (st.length) { const x = st.pop(); if (!x || seen.has(x) || !s.commits[x]) continue; seen.add(x); st.push(...s.commits[x].parents); }
  return seen;
}
export const isAncestor = (s, a, b) => ancestors(s, b).has(a);
function mergeBase(s, a, b) {
  const A = ancestors(s, a), c = [...ancestors(s, b)].filter((x) => A.has(x));
  return c.find((x) => !c.some((y) => y !== x && isAncestor(s, x, y))) || null;
}
// коммиты, достижимые с веток (и, если надо, с remote-ярлыков)
export function reachable(s, from) {
  const tips = from ? [resolve(s, from)] : Object.values(s.branches);
  return new Set(tips.flatMap((t) => [...ancestors(s, t)]));
}

// ---------- .gitignore: имя, *.ext, ?, папка/, /от-корня, !исключение ----------
function rules(s) {
  const g = s.work['.gitignore'];
  if (!g) return [];
  return g.split('\n').map((l) => l.trim()).filter((l) => l && l[0] !== '#').map((p) => {
    const neg = p[0] === '!'; if (neg) p = p.slice(1);
    const dir = p.endsWith('/'); if (dir) p = p.slice(0, -1);
    const anchored = p.includes('/'); if (p[0] === '/') p = p.slice(1);
    const re = new RegExp('^' + [...p].map((c) => (c === '*' ? '[^/]*' : c === '?' ? '[^/]' : c.replace(/[.+^${}()|[\]\\]/g, '\\$&'))).join('') + '$');
    return { neg, dir, anchored, re };
  });
}
export function isIgnored(s, path, rs = rules(s)) {
  const seg = path.split('/');
  for (let i = 1; i <= seg.length; i++) {
    const sub = seg.slice(0, i).join('/'), isDir = i < seg.length;
    let hit = false;
    for (const r of rs) if (!(r.dir && !isDir) && r.re.test(r.anchored ? sub : seg[i - 1])) hit = !r.neg;
    if (hit) return true; // файл из игнорируемой папки не вернуть через !
  }
  return false;
}

// ---------- status ----------
const CONF = { '100': 'DD', '010': 'AU', '110': 'UD', '001': 'UA', '101': 'DU', '011': 'AA', '111': 'UU' };
export function status(s) {
  const H = headTree(s), I = s.index, W = s.work, rs = rules(s);
  const entries = [], untracked = [], ignored = [];
  for (const p of uniq(H, I, W)) {
    const i = I[p];
    if (i && !isStr(i)) {
      const c = i.conflict, code = CONF[[c.base, c.ours, c.theirs].map((x) => +(x !== undefined)).join('')];
      entries.push({ path: p, x: code[0], y: code[1], conflict: true }); continue;
    }
    if (i === undefined) {
      if (p in H) entries.push({ path: p, x: 'D', y: ' ' });
      if (p in W) (isIgnored(s, p, rs) ? ignored : untracked).push(p);
      continue;
    }
    const x = !(p in H) ? 'A' : H[p] !== i ? 'M' : ' ';
    const y = !(p in W) ? 'D' : W[p] !== i ? 'M' : ' ';
    if (x + y !== '  ') entries.push({ path: p, x, y });
  }
  const porcelain = [...entries.map((e) => `${e.x}${e.y} ${e.path}`), ...untracked.map((p) => `?? ${p}`)].join('\n');
  // как в Source Control: staged, changes (M/U/D/A), merge changes
  const sc = { staged: [], changes: [], conflicts: [] };
  for (const e of entries) {
    if (e.conflict) { sc.conflicts.push({ path: e.path, code: '!' }); continue; }
    if (e.x !== ' ') sc.staged.push({ path: e.path, code: e.x });
    if (e.y !== ' ') sc.changes.push({ path: e.path, code: e.y });
  }
  for (const p of untracked) sc.changes.push({ path: p, code: 'U' });
  const clean = !entries.length;
  return { entries, untracked, ignored, porcelain, sc, clean, branch: s.head.branch || null, head: headHash(s), op: s.op?.type || null };
}

// ---------- построчный diff ----------
export const lines = (t) => (t ? t.match(/[^\n]*\n|[^\n]+$/g) : []);
function lcs(a, b) {
  const n = a.length, m = b.length;
  let pre = 0; while (pre < n && pre < m && a[pre] === b[pre]) pre++;
  let suf = 0; while (suf < n - pre && suf < m - pre && a[n - 1 - suf] === b[m - 1 - suf]) suf++;
  const A = a.slice(pre, n - suf), B = b.slice(pre, m - suf), N = A.length, M = B.length;
  const dp = Array.from({ length: N + 1 }, () => new Int32Array(M + 1));
  for (let i = N - 1; i >= 0; i--) for (let j = M - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const pairs = [];
  for (let k = 0; k < pre; k++) pairs.push([k, k]);
  let i = 0, j = 0;
  while (i < N && j < M) {
    if (A[i] === B[j]) { pairs.push([pre + i, pre + j]); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) i++; else j++;
  }
  for (let k = 0; k < suf; k++) pairs.push([n - suf + k, m - suf + k]);
  return pairs;
}
function hunks(a, b) {
  const out = []; let pi = 0, pj = 0;
  for (const [i, j] of [...lcs(a, b), [a.length, b.length]]) {
    if (i > pi || j > pj) out.push({ b0: pi, b1: i, s0: pj, s1: j });
    pi = i + 1; pj = j + 1;
  }
  return out;
}
export function diffLines(oldText = '', newText = '') {
  const a = lines(oldText), b = lines(newText), out = []; let pi = 0, pj = 0;
  for (const [i, j] of [...lcs(a, b), [a.length, b.length]]) {
    while (pi < i) out.push({ op: '-', text: a[pi++] });
    while (pj < j) out.push({ op: '+', text: b[pj++] });
    if (i < a.length) out.push({ op: ' ', text: a[i] });
    pi = i + 1; pj = j + 1;
  }
  return out;
}
// staged: индекс против HEAD; against:'HEAD': рабочая против HEAD; иначе рабочая против индекса
export function diff(s, { staged = false, against } = {}) {
  const H = headTree(s), I = Object.fromEntries(K(s.index).filter((p) => isStr(s.index[p])).map((p) => [p, s.index[p]]));
  const [A, B] = staged ? [H, I] : against === 'HEAD' ? [H, s.work] : [I, s.work];
  const tracked = staged ? uniq(H, I) : uniq(against === 'HEAD' ? H : {}, s.index);
  const files = [];
  for (const p of tracked) {
    const a = A[p], b = B[p];
    if (a === b || (!(p in s.index) && !(p in H))) continue;
    if (!staged && !isStr(s.index[p]) && p in s.index && against !== 'HEAD') continue; // конфликт: смотри файл
    const ls = diffLines(a ?? '', b ?? '');
    files.push({ path: p, status: a === undefined ? 'A' : b === undefined ? 'D' : 'M', lines: ls,
      added: ls.filter((l) => l.op === '+').length, removed: ls.filter((l) => l.op === '-').length });
  }
  const output = files.map((f) => `--- a/${f.path}\n+++ b/${f.path}\n` + f.lines.filter((l, k, L) =>
    L.slice(Math.max(0, k - 3), k + 4).some((x) => x.op !== ' ')).map((l) => l.op + l.text.replace(/\n$/, '')).join('\n')).join('\n');
  return { files, output };
}

// ---------- трёхсторонний merge по строкам ----------
const nl = (ls) => ls.map((l, k) => (k === ls.length - 1 && !l.endsWith('\n') ? l + '\n' : l));
export function merge3(base, ours, theirs, lo = 'HEAD', lt = 'theirs') {
  const B = lines(base), O = lines(ours), T = lines(theirs);
  const hs = [...hunks(B, O).map((h) => ({ ...h, side: 0 })), ...hunks(B, T).map((h) => ({ ...h, side: 1 }))]
    .sort((x, y) => x.b0 - y.b0 || x.b1 - y.b1);
  const out = []; let pos = 0, conflict = false;
  for (let k = 0; k < hs.length;) {
    const g = [hs[k]], lo0 = hs[k].b0; let hi = hs[k].b1; k++;
    // пересекаются или соприкасаются - конфликт (соседние строки тоже, как в git)
    while (k < hs.length && hs[k].b0 <= hi) { g.push(hs[k]); hi = Math.max(hi, hs[k].b1); k++; }
    out.push(...B.slice(pos, lo0)); pos = hi;
    const side = (sd) => {
      const h = g.filter((x) => x.side === sd), src = sd ? T : O;
      return h.length ? src.slice(h[0].s0 - (h[0].b0 - lo0), h[h.length - 1].s1 + (hi - h[h.length - 1].b1)) : null;
    };
    const x = side(0), y = side(1);
    if (!x || !y || x.join('') === y.join('')) { out.push(...(x || y)); continue; }
    let p = 0; while (p < x.length && p < y.length && x[p] === y[p]) p++;
    let q = 0; while (q < x.length - p && q < y.length - p && x[x.length - 1 - q] === y[y.length - 1 - q]) q++;
    out.push(...x.slice(0, p), `<<<<<<< ${lo}\n`, ...nl(x.slice(p, x.length - q)), '=======\n',
      ...nl(y.slice(p, y.length - q)), `>>>>>>> ${lt}\n`, ...x.slice(x.length - q));
    conflict = true;
  }
  out.push(...B.slice(pos));
  return { text: out.join(''), conflict };
}
function mergeTrees(base, ours, theirs, lo, lt) {
  const t = {}, conflicts = {};
  for (const p of uniq(base, ours, theirs)) {
    const b = base[p], o = ours[p], th = theirs[p];
    if (o === th || th === b) { if (o !== undefined) t[p] = o; continue; }
    if (o === b) { if (th !== undefined) t[p] = th; continue; }
    if (o !== undefined && th !== undefined) {
      const m = merge3(b ?? '', o, th, lo, lt);
      if (!m.conflict) t[p] = m.text; else conflicts[p] = { base: b, ours: o, theirs: th, text: m.text, kind: b === undefined ? 'add/add' : 'content' };
    } else conflicts[p] = { base: b, ours: o, theirs: th, text: o ?? th, kind: 'modify/delete' };
  }
  return { tree: t, conflicts };
}
const confMsg = (p, c, lt) => (c.kind === 'modify/delete'
  ? `CONFLICT (modify/delete): ${p} deleted in ${c.ours === undefined ? 'HEAD' : lt} and modified in ${c.ours === undefined ? lt : 'HEAD'}.`
  : `CONFLICT (${c.kind}): Merge conflict in ${p}`);

// проверка перед сменой снимка (switch, fast-forward): чужие правки не затираем
function guard(s, from, to, verb) {
  const dirty = [], untr = [], rs = rules(s);
  const changed = uniq(from, to).filter((p) => from[p] !== to[p]);
  for (const p of changed) {
    const i = s.index[p], w = s.work[p];
    if (p in s.index) { if ((!isStr(i) || i !== from[p] || w !== i) && !(i === to[p] && w === to[p])) dirty.push(p); }
    else if (p in from) { if (to[p] !== undefined) dirty.push(p); }
    else if (w !== undefined && to[p] !== undefined && w !== to[p] && !isIgnored(s, p, rs)) untr.push(p);
  }
  return over(verb, dirty, untr);
}
// красная строка git: отказ, который бережёт незакоммиченное
const over = (verb, dirty, untr = []) => (dirty.length || untr.length ? `error: ${dirty.length
  ? 'Your local changes to the following files' : 'The following untracked working tree files'} would be overwritten by ${verb}:\n\t${
  (dirty.length ? dirty : untr).join('\n\t')}\nAborting` : null);
function applyTree(s, from, to) {
  const ch = uniq(from, to).filter((p) => from[p] !== to[p]);
  for (const p of ch) if (to[p] === undefined) { delete s.index[p]; delete s.work[p]; } else s.index[p] = s.work[p] = to[p];
  return ch;
}
const indexDirty = (s) => { const H = headTree(s); return uniq(H, s.index).some((p) => s.index[p] !== H[p]); };

// ---------- add / restore / rm / discard ----------
const match = (paths, p) => paths.some((x) => x === '.' || x === p || p.startsWith(x.replace(/\/$/, '') + '/'));
export function add(s0, paths, { force = false } = {}) {
  const s = cp(s0), rs = rules(s), staged = [];
  for (const x of paths) {
    const all = uniq(s.work, s.index).filter((p) => match([x], p));
    if (!all.length) return fail(s0, `fatal: pathspec '${x}' did not match any files`);
    const ign = all.filter((p) => !(p in s.index) && isIgnored(s, p, rs));
    if (!force && ign.length && ign.length === all.length && x !== '.')
      return fail(s0, `The following paths are ignored by one of your .gitignore files:\n${x}\nhint: Use -f if you really want to add them.`);
    for (const p of all) {
      if (!force && ign.includes(p)) continue;
      if (p in s.work) { if (s.index[p] !== s.work[p]) staged.push(p); s.index[p] = s.work[p]; }
      else { delete s.index[p]; staged.push(p); }
    }
  }
  return res(s, '', [{ type: 'files_staged', paths: staged }]);
}
export function restore(s0, paths, { staged = false, worktree = !staged, source = 'HEAD' } = {}) {
  const s = cp(s0), src = tree(s, resolve(s, source)), changed = [];
  for (const x of paths) {
    const all = uniq(s.index, staged ? src : {}).filter((p) => match([x], p));
    if (!all.length) return fail(s0, `error: pathspec '${x}' did not match any file(s) known to git`);
    for (const p of all) {
      if (staged) { if (src[p] === undefined) delete s.index[p]; else s.index[p] = src[p]; }
      const from = staged ? src : s.index;
      if (worktree) {
        if (!isStr(from[p]) && from[p] !== undefined) return fail(s0, `error: path '${p}' is unmerged`);
        if (s.work[p] !== from[p]) changed.push(p);
        if (from[p] === undefined) delete s.work[p]; else s.work[p] = from[p];
      }
    }
  }
  return res(s, '', [{ type: worktree ? 'files_discarded' : 'files_unstaged', paths: worktree ? changed : paths }]);
}
// Discard в Source Control: отслеживаемый - вернуть из индекса, неотслеживаемый - удалить файл
export function discard(s0, paths) {
  const s = cp(s0), gone = [];
  for (const p of paths) {
    if (p in s.index && isStr(s.index[p])) { if (s.work[p] !== s.index[p]) gone.push(p); s.work[p] = s.index[p]; }
    else if (p in s.work && !(p in s.index)) { delete s.work[p]; gone.push(p); }
  }
  return res(s, '', [{ type: 'files_discarded', paths: gone }]);
}
export function rm(s0, paths, { cached = false, force = false } = {}) {
  const s = cp(s0), H = headTree(s), out = [];
  for (const x of paths) {
    const all = K(s.index).filter((p) => match([x], p));
    if (!all.length) return fail(s0, `fatal: pathspec '${x}' did not match any files`);
    for (const p of all) {
      if (!cached && !force && (s.work[p] !== undefined && s.work[p] !== s.index[p] || s.index[p] !== H[p]))
        return fail(s0, `error: the following file has local modifications:\n    ${p}`);
      delete s.index[p]; if (!cached) delete s.work[p]; out.push(`rm '${p}'`);
    }
  }
  return res(s, out.join('\n'), [{ type: 'files_removed', paths, cached }]);
}

// ---------- commit ----------
export function commit(s0, { message, all = false, amend = false, allowEmpty = false } = {}) {
  const s = cp(s0), ev = [];
  if (K(s.index).some((p) => !isStr(s.index[p]))) return fail(s0, 'error: Committing is not possible because you have unmerged files.');
  if (all) for (const p of K(s.index)) if (p in s.work) s.index[p] = s.work[p]; else delete s.index[p];
  const h = headHash(s);
  if (amend && !h) return fail(s0, 'fatal: You have nothing to amend.');
  const parents = amend ? [...s.commits[h].parents] : h ? [h] : [];
  if (s.op?.type === 'merge') parents.push(s.op.theirs);
  const H = headTree(s);
  if (!allowEmpty && !amend && s.op?.type !== 'merge' && JSON.stringify(sortObj(H)) === JSON.stringify(sortObj(s.index)))
    return fail(s0, status(s0).entries.length || status(s0).untracked.length ? 'no changes added to commit' : 'nothing to commit, working tree clean');
  message = message || s.op?.message || (amend ? s.commits[h].message : '');
  if (!message) return fail(s0, 'Aborting commit due to empty commit message.');
  const kind = !h ? 'commit (initial)' : amend ? 'commit (amend)' : s.op?.type === 'merge' ? 'commit (merge)' : 'commit';
  const id = makeCommit(s, s.index, parents, message);
  moveHead(s, id, `${kind}: ${subject(message)}`, ev);
  s.op = null;
  ev.unshift({ type: 'commit_created', hash: id, parents, message, branch: s.head.branch });
  return res(s, `[${s.head.branch || 'detached HEAD'}${h ? '' : ' (root-commit)'} ${id}] ${subject(message)}`, ev);
}

// ---------- log / reflog / ветки ----------
export function logOf(s, rev = 'HEAD') {
  const h = resolve(s, rev);
  return [...ancestors(s, h)].map((x) => ({ hash: x, ...s.commits[x] })).sort((a, b) => b.time - a.time);
}
export function reflog(s, ref = 'HEAD') {
  const L = [...(s.reflog[ref] || [])].reverse();
  return { entries: L, output: L.map((e, n) => `${e.hash} ${ref}@{${n}}: ${e.msg}`).join('\n') };
}
export function branch(s0, name, start = 'HEAD') {
  const s = cp(s0);
  if (name in s.branches) return fail(s0, `fatal: a branch named '${name}' already exists`);
  const h = resolve(s, start);
  if (!h) return fail(s0, `fatal: not a valid object name: '${start}'`);
  s.branches[name] = h; log(s, name, null, h, `branch: Created from ${start}`);
  return res(s, '', [{ type: 'branch_created', branch: name, at: h }]);
}
export function deleteBranch(s0, name, { force = false } = {}) {
  const s = cp(s0), h = s.branches[name];
  if (!h) return fail(s0, `error: branch '${name}' not found`);
  if (s.head.branch === name) return fail(s0, `error: cannot delete branch '${name}' used by worktree`);
  const into = s.remoteRefs[s.upstream[name]] ?? headHash(s);
  if (!force && !isAncestor(s, h, into))
    return fail(s0, `error: the branch '${name}' is not fully merged\nhint: If you are sure you want to delete it, run 'git branch -D ${name}'`);
  delete s.branches[name]; delete s.reflog[name]; delete s.upstream[name];
  const lost = [...ancestors(s, h)].filter((x) => !reachable(s).has(x));
  return res(s, `Deleted branch ${name} (was ${h}).`, [{ type: 'branch_deleted', branch: name, hash: h, unreachable: lost }]);
}
export function switchTo(s0, name, { create = false, detach = false, start = 'HEAD' } = {}) {
  let s = cp(s0); const ev = [], from = headHash(s), fromName = s.head.branch || from;
  if (s.op) return fail(s0, `error: you need to resolve your current index first`);
  if (create) {
    if (from === null) { s.head = { branch: name }; return res(s, `Switched to a new branch '${name}'`); }
    const r = branch(s, name, start); if (!r.ok) return r; s = r.state; ev.push(...r.events);
  } else if (!detach && !(name in s.branches) && s.remoteRefs['origin/' + name]) {
    s = branch(s, name, 'origin/' + name).state; s.upstream[name] = 'origin/' + name;
  }
  const isBranch = !detach && name in s.branches, to = isBranch ? s.branches[name] : resolve(s, name);
  if (!to) return fail(s0, `fatal: invalid reference: ${name}`);
  if (!isBranch && !detach) return fail(s0, `fatal: a branch is expected, got '${name}'`);
  if (isBranch && s.head.branch === name) return res(s, `Already on '${name}'`);
  const err = guard(s, tree(s, from), tree(s, to), 'checkout');
  if (err) return fail(s0, err);
  const ch = applyTree(s, tree(s, from), tree(s, to));
  s.head = isBranch ? { branch: name } : { detached: to };
  log(s, 'HEAD', from, to, `checkout: moving from ${fromName} to ${name}`);
  const carried = status(s).entries.filter((e) => e.y !== ' ' || e.x !== ' ').map((e) => `${e.y === ' ' ? e.x : e.y}\t${e.path}`);
  ev.push({ type: 'head_moved', from, to, branch: isBranch ? name : null }, { type: 'files_changed', paths: ch });
  return res(s, [...carried, isBranch ? `Switched to ${create ? 'a new branch' : 'branch'} '${name}'` : `HEAD is now at ${short(to)} ${subject(s.commits[to].message)}`].join('\n'), ev);
}
export const checkout = (s, rev, o = {}) => (rev in s.branches || o.create || s.remoteRefs['origin/' + rev] ? switchTo(s, rev, o) : switchTo(s, rev, { detach: true }));

// ---------- merge ----------
function mergeName(s, rev) {
  if (rev in s.remoteRefs) return `Merge remote-tracking branch '${rev}'`;
  return `Merge ${rev in s.branches ? 'branch' : 'commit'} '${rev}'`;
}
export function merge(s0, rev, { noFF = false, ffOnly = false, message, reflogAs } = {}) {
  const s = cp(s0), ev = [];
  if (s.op) return fail(s0, 'fatal: You have not concluded your merge (MERGE_HEAD exists).');
  const ours = headHash(s), theirs = resolve(s, rev), tag = reflogAs || `merge ${rev}`;
  if (!theirs) return fail(s0, `merge: ${rev} - not something we can merge`);
  if (!ours || isAncestor(s, theirs, ours)) return ours ? res(s, 'Already up to date.') : fail(s0, 'fatal: unborn branch');
  if (isAncestor(s, ours, theirs) && !noFF) {
    const err = guard(s, tree(s, ours), tree(s, theirs), 'merge');
    if (err) return fail(s0, err);
    ev.push({ type: 'files_changed', paths: applyTree(s, tree(s, ours), tree(s, theirs)) });
    moveHead(s, theirs, `${tag}: Fast-forward`, ev);
    ev.unshift({ type: 'merge_ff', from: ours, to: theirs });
    return res(s, `Updating ${short(ours)}..${short(theirs)}\nFast-forward`, ev);
  }
  if (ffOnly) return fail(s0, 'fatal: Not possible to fast-forward, aborting.');
  const into = s.head.branch && !/^(main|master)$/.test(s.head.branch) ? ` into ${s.head.branch}` : '';
  message ||= mergeName(s, rev) + into;
  return threeWay(s0, s, ev, { base: tree(s, mergeBase(s, ours, theirs)), theirsTree: tree(s, theirs), lt: rev, verb: 'merge',
    parents: [ours, theirs], message, reflogMsg: `${tag}: Merge made by the 'ort' strategy.`, op: { type: 'merge', theirs, message, orig: ours } });
}
function threeWay(s0, s, ev, { base, theirsTree, lt, verb, parents, message, reflogMsg, op }) {
  const H = headTree(s);
  if (indexDirty(s)) {
    // так делает git: отказ, но в reflog HEAD остаётся запись "updating HEAD"
    const r = fail(verb === 'merge' ? s : s0, over(verb, uniq(H, s.index).filter((p) => s.index[p] !== H[p])));
    if (verb === 'merge') log(s, 'HEAD', headHash(s), headHash(s), `${reflogMsg.split(':')[0]}: updating HEAD`);
    return r;
  }
  const m = mergeTrees(base, H, theirsTree, 'HEAD', lt);
  const touched = uniq(H, m.tree, m.conflicts).filter((p) => p in m.conflicts || m.tree[p] !== H[p]);
  const dirty = touched.filter((p) => p in s.index && s.work[p] !== s.index[p]);
  const untr = touched.filter((p) => !(p in s.index) && p in s.work && !isIgnored(s, p) && (m.tree[p] ?? m.conflicts[p]?.text) !== s.work[p]);
  if (dirty.length || untr.length) return fail(s0, over(verb, dirty, untr));
  for (const p of touched) {
    const c = m.conflicts[p];
    if (c) { s.index[p] = { conflict: { base: c.base, ours: c.ours, theirs: c.theirs } }; s.work[p] = c.text; }
    else if (m.tree[p] === undefined) { delete s.index[p]; delete s.work[p]; }
    else s.index[p] = s.work[p] = m.tree[p];
  }
  ev.push({ type: 'files_changed', paths: touched });
  const cs = K(m.conflicts);
  if (cs.length) {
    s.op = { ...op, paths: touched };
    ev.push({ type: 'conflict', paths: cs, files: cs.map((p) => ({ path: p, kind: m.conflicts[p].kind })) });
    const tail = verb === 'revert' ? `error: could not revert ${short(op.target)}... ${subject(s.commits[op.target].message)}`
      : 'Automatic merge failed; fix conflicts and then commit the result.';
    return res(s, [...cs.map((p) => confMsg(p, m.conflicts[p], lt)), tail].join('\n'), ev, false);
  }
  if (verb === 'revert' && JSON.stringify(sortObj(H)) === JSON.stringify(sortObj(s.index))) return fail(s0, 'nothing to commit, working tree clean');
  const id = makeCommit(s, s.index, parents, message);
  moveHead(s, id, reflogMsg, ev);
  ev.unshift({ type: 'commit_created', hash: id, parents, message, branch: s.head.branch });
  return res(s, verb === 'revert' ? `[${s.head.branch || 'detached HEAD'} ${id}] ${subject(message)}` : "Merge made by the 'ort' strategy.", ev);
}
function abortOp(s0, type) {
  const s = cp(s0);
  if (s.op?.type !== type) return fail(s0, type === 'merge' ? 'fatal: There is no merge to abort (MERGE_HEAD missing).' : 'error: no cherry-pick or revert in progress');
  const H = tree(s, s.op.orig);
  for (const p of s.op.paths) if (H[p] === undefined) { delete s.index[p]; delete s.work[p]; } else s.index[p] = s.work[p] = H[p];
  const paths = s.op.paths;
  moveHead(s, s.op.orig, `reset: moving to ${type === 'merge' ? 'HEAD' : s.op.orig}`, []);
  s.op = null;
  return res(s, '', [{ type: 'op_aborted', op: type, paths }]);
}
export const mergeAbort = (s) => abortOp(s, 'merge');

// ---------- revert ----------
export function revert(s0, rev) {
  const s = cp(s0), ev = [], h = resolve(s, rev);
  if (s.op) return fail(s0, 'error: revert is already in progress');
  if (!h) return fail(s0, `fatal: bad revision '${rev}'`);
  const c = s.commits[h];
  if (c.parents.length > 1) return fail(s0, `error: commit ${h} is a merge but no -m option was given.\nfatal: revert failed`);
  const message = `Revert "${subject(c.message)}"\n\nThis reverts commit ${h}.`;
  if (indexDirty(s)) return fail(s0, 'error: your local changes would be overwritten by revert.\nhint: commit your changes or stash them to proceed.\nfatal: revert failed');
  return threeWay(s0, s, ev, { base: c.tree, theirsTree: tree(s, c.parents[0]), lt: `parent of ${short(h)} (${subject(c.message)})`,
    verb: 'revert', parents: [headHash(s)], message, reflogMsg: `revert: ${subject(message)}`, op: { type: 'revert', target: h, message, orig: headHash(s) } });
}
export const revertAbort = (s) => abortOp(s, 'revert');
export function revertContinue(s0) {
  if (s0.op?.type !== 'revert') return fail(s0, 'error: no cherry-pick or revert in progress');
  return commit(s0, {});
}

// ---------- reset ----------
export function reset(s0, rev = 'HEAD', mode = 'mixed') {
  const s = cp(s0), ev = [], target = resolve(s, rev);
  if (!target) return fail(s0, `fatal: ambiguous argument '${rev}': unknown revision`);
  if (mode === 'soft' && s.op?.type === 'merge') return fail(s0, 'fatal: Cannot do a soft reset in the middle of a merge.');
  const before = reachable(s), T = tree(s, target), oldIndex = s.index;
  moveHead(s, target, `reset: moving to ${rev}`, ev);
  if (mode !== 'soft') { s.index = { ...T }; s.op = null; }
  const gone = [];
  if (mode === 'hard') {
    // отслеживаемые (в индексе) приводятся к снимку, неотслеживаемые не трогаются
    for (const p of K(oldIndex)) if (!(p in T) && p in s.work) { delete s.work[p]; gone.push(p); }
    for (const p of K(T)) if (s.work[p] !== T[p]) { s.work[p] = T[p]; gone.push(p); }
    ev.push({ type: 'files_discarded', paths: gone.sort() });
  }
  const after = reachable(s);
  ev.push({ type: 'reset', mode, to: target, unreachable: [...before].filter((x) => !after.has(x)) });
  const out = mode === 'hard' ? `HEAD is now at ${short(target)} ${subject(s.commits[target].message)}`
    : mode === 'mixed' ? (() => { const e = status(s).entries.filter((x) => x.y !== ' '); return e.length ? 'Unstaged changes after reset:\n' + e.map((x) => `${x.y}\t${x.path}`).join('\n') : ''; })() : '';
  return res(s, out, ev);
}

// ---------- clean ----------
export function clean(s0, { force = false, dirs = false, dryRun = false, ignored = false } = {}) {
  if (!force && !dryRun) return fail(s0, 'fatal: clean.requireForce is true and -f not given: refusing to clean');
  const s = cp(s0), st = status(s);
  const trackedDirs = new Set(K(s.index).flatMap((p) => p.split('/').slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join('/'))));
  const cand = [...st.untracked, ...(ignored ? st.ignored : [])].filter((p) => {
    const d = p.split('/').slice(0, -1);
    return dirs || !d.length || trackedDirs.has(d.join('/'));
  }).sort();
  const shown = [...new Set(cand.map((p) => {
    const d = p.split('/'); for (let i = 1; i < d.length; i++) if (!trackedDirs.has(d.slice(0, i).join('/'))) return d.slice(0, i).join('/') + '/';
    return p;
  }))];
  if (!dryRun) for (const p of cand) delete s.work[p];
  return res(dryRun ? s0 : s, shown.map((p) => (dryRun ? 'Would remove ' : 'Removing ') + p).join('\n'), dryRun ? [] : [{ type: 'files_deleted', paths: cand }]);
}

// ---------- stash ----------
export function stashPush(s0, { untracked = false, message } = {}) {
  const s = cp(s0), h = headHash(s), H = headTree(s), st = status(s);
  if (!h) return fail(s0, 'You do not have the initial commit yet');
  if (st.entries.some((e) => e.conflict)) return fail(s0, 'error: could not write index');
  const ut = untracked ? Object.fromEntries(st.untracked.map((p) => [p, s.work[p]])) : {};
  if (!st.entries.length && !K(ut).length) return res(s0, 'No local changes to save');
  const work = Object.fromEntries(K(s.index).filter((p) => p in s.work).map((p) => [p, s.work[p]]));
  const msg = message ? `On ${s.head.branch}: ${message}` : `WIP on ${s.head.branch || '(no branch)'}: ${short(h)} ${subject(s.commits[h].message)}`;
  s.stash.unshift({ base: h, index: { ...s.index }, work, untracked: ut, message: msg });
  for (const p of K(s.index)) if (!(p in H)) delete s.work[p];
  for (const p of K(ut)) delete s.work[p];
  Object.assign(s.work, H); s.index = { ...H };
  moveHead(s, h, 'reset: moving to HEAD', []);
  return res(s, `Saved working directory and index state ${msg}`, [{ type: 'stash_saved', paths: st.entries.map((e) => e.path).concat(K(ut)) }]);
}
export function stashApply(s0, { pop = false, n = 0 } = {}) {
  const s = cp(s0), e = s.stash[n], ev = [];
  if (!e) return fail(s0, 'error: No stash entries found.');
  if (s.op) return fail(s0, 'error: Cannot apply a stash in the middle of a merge');
  for (const p of K(e.untracked)) if (p in s.work) return fail(s0, `${p} already exists, no checkout\nerror: could not restore untracked files from stash`);
  const base = tree(s, e.base), ours = Object.fromEntries(K(s.index).filter((p) => isStr(s.index[p])).map((p) => [p, s.index[p]]));
  const m = mergeTrees(base, ours, e.work, 'Updated upstream', 'Stashed changes');
  const touched = uniq(ours, m.tree, m.conflicts).filter((p) => p in m.conflicts || m.tree[p] !== ours[p]);
  const dirty = touched.filter((p) => s.work[p] !== s.index[p] && p in s.index);
  if (dirty.length) return fail(s0, over('merge', dirty));
  for (const p of touched) {
    const c = m.conflicts[p];
    if (c) { s.index[p] = { conflict: { base: c.base, ours: c.ours, theirs: c.theirs } }; s.work[p] = c.text; continue; }
    if (m.tree[p] === undefined) { delete s.work[p]; if (!(p in e.index)) delete s.index[p]; continue; }
    s.work[p] = m.tree[p];
    if (!(p in base) && p in e.index) s.index[p] = m.tree[p]; // новый файл из stash остаётся добавленным
  }
  Object.assign(s.work, e.untracked);
  const cs = K(m.conflicts);
  if (cs.length) {
    ev.push({ type: 'conflict', paths: cs });
    return res(s, [...cs.map((p) => confMsg(p, m.conflicts[p], 'Stashed changes')), 'The stash entry is kept in case you need it again.'].join('\n'), ev, false);
  }
  if (pop) s.stash.splice(n, 1);
  ev.push({ type: 'stash_applied', paths: touched.concat(K(e.untracked)), dropped: pop });
  return res(s, pop ? `Dropped refs/stash@{${n}}` : '', ev);
}
export const stashPop = (s, o = {}) => stashApply(s, { ...o, pop: true });

// ---------- remote: отдельное состояние {url, commits, branches} ----------
export const initRemote = (url = 'origin') => ({ url, commits: {}, branches: {} });
export function cloneRemote(remote, { user = 'you' } = {}) {
  const s = init({ user });
  s.commits = cp(remote.commits);
  s.clock = Math.max(0, ...Object.values(s.commits).map((c) => c.time));
  for (const b of K(remote.branches)) s.remoteRefs['origin/' + b] = remote.branches[b];
  const b = 'main' in remote.branches ? 'main' : K(remote.branches)[0];
  if (b) {
    s.branches[b] = remote.branches[b]; s.head = { branch: b }; s.upstream[b] = 'origin/' + b;
    s.index = { ...tree(s, s.branches[b]) }; s.work = { ...s.index };
    log(s, b, null, s.branches[b], `clone: from ${remote.url}`); log(s, 'HEAD', null, s.branches[b], `clone: from ${remote.url}`);
  }
  return s;
}
export function push(s0, remote0, { branch: b, force = false, lease = false, setUpstream = false } = {}) {
  const s = cp(s0), remote = cp(remote0);
  b ||= s.head.branch;
  const L = s.branches[b], R = remote.branches[b];
  const out = (r) => ({ ...r, remote: r.ok ? remote : remote0 });
  if (!L) return out(fail(s0, `error: src refspec ${b} does not match any`));
  if (R === L) return out(res(s0, 'Everything up-to-date'));
  // --force-with-lease: перезапишет, только если remote там, где мы его последний раз видели
  if (R && !isAncestor(s, R, L) && (!force || (lease && s.remoteRefs['origin/' + b] !== R))) {
    const why = force ? 'stale info' : s.commits[R] ? 'non-fast-forward' : 'fetch first';
    const r = fail(s0, ` ! [rejected]        ${b} -> ${b} (${why})\nerror: failed to push some refs to '${remote.url}'\nhint: Integrate the remote changes (e.g. 'git pull ...') before pushing again.`);
    r.events.push({ type: 'push_rejected', branch: b, reason: why });
    return out(r);
  }
  for (const x of ancestors(s, L)) remote.commits[x] ||= cp(s.commits[x]);
  remote.branches[b] = L; s.remoteRefs['origin/' + b] = L;
  if (setUpstream) s.upstream[b] = 'origin/' + b;
  return out(res(s, `${R ? `${force && !isAncestor(s, R, L) ? ' + ' : '   '}${short(R)}..${short(L)}` : ' * [new branch]     '}  ${b} -> ${b}`,
    [{ type: 'pushed', branch: b, from: R ?? null, to: L, forced: !!R && !isAncestor(s, R, L) }]));
}
export function fetch(s0, remote) {
  const s = cp(s0), upd = [];
  for (const x of K(remote.commits)) s.commits[x] ||= cp(remote.commits[x]);
  s.clock = Math.max(s.clock, ...Object.values(s.commits).map((c) => c.time));
  for (const b of K(remote.branches)) if (s.remoteRefs['origin/' + b] !== remote.branches[b]) { upd.push(b); s.remoteRefs['origin/' + b] = remote.branches[b]; }
  return res(s, upd.map((b) => `   -> origin/${b}`).join('\n'), [{ type: 'fetched', branches: upd }]);
}
// mode: 'merge' (pull.rebase=false), 'ff-only'; без mode расходящиеся ветки - отказ, как в git 2.27+
export function pull(s0, remote, { mode, reflogAs = 'pull' } = {}) {
  const f = fetch(s0, remote), s = f.state, b = s.head.branch, up = s.upstream[b] || 'origin/' + b;
  if (!s.remoteRefs[up]) return fail(s, `There is no tracking information for the current branch.`);
  const h = headHash(s), t = s.remoteRefs[up];
  const diverged = h && !isAncestor(s, t, h) && !isAncestor(s, h, t);
  if (diverged && !mode) return fail(s, 'fatal: Need to specify how to reconcile divergent branches.');
  const r = merge(s, up, { ffOnly: mode === 'ff-only', message: `Merge branch '${b}' of ${remote.url}`, reflogAs });
  return { ...r, output: [f.output, r.output].filter(Boolean).join('\n'), events: [...f.events, ...r.events] };
}

// ---------- проверка победы по состоянию ----------
// spec - массив проверок {type: file|committed|clean|branch|head|history|tracked|noConflicts|stash|pushed|remote, ...}, см. README
export function invariants(s, spec, { remote } = {}) {
  const msgs = (set) => [...set].map((h) => s.commits[h].message);
  const has = (set, m) => msgs(set).some((x) => x === m || subject(x) === m);
  const check = (c) => {
    switch (c.type) {
      case 'file': {
        const v = s.work[c.path];
        if ('exists' in c) return (v !== undefined) === c.exists;
        if (v === undefined) return false;
        if ('equals' in c) return v === c.equals;
        if ('contains' in c && !v.includes(c.contains)) return false;
        return !('notContains' in c && v.includes(c.notContains));
      }
      case 'committed': return has(c.from ? reachable(s, c.from) : reachable(s), c.message) === (c.reachable ?? true);
      case 'clean': { const st = status(s); return st.clean && (!c.untracked || !st.untracked.length); }
      case 'branch': {
        const e = c.name in s.branches;
        if (e !== (c.exists ?? true)) return false;
        return !c.contains || has(reachable(s, c.name), c.contains);
      }
      case 'head': return c.detached ? !s.head.branch : s.head.branch === c.branch;
      case 'history': {
        const set = c.from ? reachable(s, c.from) : reachable(s);
        const found = [...set].some((h) => Object.values(s.commits[h].tree).some((v) => v.includes(c.contains)));
        return found === (c.present ?? true);
      }
      case 'tracked': return (c.path in s.index) === (c.value ?? true);
      case 'noConflicts': return !s.op && K(s.index).every((p) => isStr(s.index[p]));
      case 'stash': return s.stash.length === c.count;
      case 'pushed': return s.remoteRefs['origin/' + c.branch] === s.branches[c.branch];
      case 'remote': return !!remote && remote.branches[c.branch] != null &&
        [...ancestors({ commits: remote.commits }, remote.branches[c.branch])].some((h) => subject(remote.commits[h].message) === c.message);
      default: throw new Error('unknown invariant ' + c.type);
    }
  };
  const results = spec.map((c) => ({ check: c, ok: check(c) }));
  return { ok: results.every((r) => r.ok), results };
}
