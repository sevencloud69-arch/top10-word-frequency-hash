import { readdirSync, readFileSync, writeFileSync } from "node:fs";

// One pass over the raw bytes with an open-addressing hash table keyed by
// the word bytes themselves (full byte comparison on every hash hit, so
// hash collisions can never merge two words). No per-word strings are
// allocated; only the ten winning words are decoded at the end.
const name = readdirSync("/input")[0];
const buf = readFileSync("/input/" + name);
const n = buf.length;

let cap = 1024;
while (cap < n / 4) cap *= 2;
let starts = new Int32Array(cap).fill(-1);
let lens = new Int32Array(cap);
let cnts = new Int32Array(cap);
let hashes = new Uint32Array(cap);
let used = 0;

function grow() {
  const os = starts, ol = lens, oc = cnts, oh = hashes;
  cap *= 2;
  starts = new Int32Array(cap).fill(-1);
  lens = new Int32Array(cap);
  cnts = new Int32Array(cap);
  hashes = new Uint32Array(cap);
  for (let k = 0; k < os.length; k++) {
    if (os[k] < 0) continue;
    let idx = oh[k] & (cap - 1);
    while (starts[idx] >= 0) idx = (idx + 1) & (cap - 1);
    starts[idx] = os[k];
    lens[idx] = ol[k];
    cnts[idx] = oc[k];
    hashes[idx] = oh[k];
  }
}

let i = 0;
while (i < n) {
  let c = buf[i];
  if (c < 97 || c > 122) {
    i++;
    continue;
  }
  let j = i;
  let h = 5381;
  while (j < n) {
    c = buf[j];
    if (c < 97 || c > 122) break;
    h = (h * 33 + c) | 0;
    j++;
  }
  const len = j - i;
  const hh = (h ^ (h >>> 16)) >>> 0;
  let idx = hh & (cap - 1);
  for (;;) {
    const s = starts[idx];
    if (s < 0) {
      starts[idx] = i;
      lens[idx] = len;
      cnts[idx] = 1;
      hashes[idx] = hh;
      if (++used * 2 > cap) grow();
      break;
    }
    if (hashes[idx] === hh && lens[idx] === len) {
      let eq = true;
      for (let k = len - 1; k >= 0; k--) {
        if (buf[s + k] !== buf[i + k]) {
          eq = false;
          break;
        }
      }
      if (eq) {
        cnts[idx]++;
        break;
      }
    }
    idx = (idx + 1) & (cap - 1);
  }
  i = j;
}

// Keep the best ten: count descending, then word ascending (byte order).
const top = []; // [start, len, count]
function cmpWord(s1, l1, s2, l2) {
  const m = l1 < l2 ? l1 : l2;
  for (let k = 0; k < m; k++) {
    const d = buf[s1 + k] - buf[s2 + k];
    if (d) return d;
  }
  return l1 - l2;
}
for (let k = 0; k < cap; k++) {
  const s = starts[k];
  if (s < 0) continue;
  const c = cnts[k];
  const l = lens[k];
  if (top.length === 10) {
    const last = top[9];
    if (c < last[2] || (c === last[2] && cmpWord(s, l, last[0], last[1]) > 0))
      continue;
  }
  let at = top.length;
  while (
    at > 0 &&
    (top[at - 1][2] < c ||
      (top[at - 1][2] === c && cmpWord(top[at - 1][0], top[at - 1][1], s, l) > 0))
  )
    at--;
  top.splice(at, 0, [s, l, c]);
  if (top.length > 10) top.pop();
}

writeFileSync(
  "/output/" + name.slice(0, -3) + ".out",
  top.map(([s, l, c]) => buf.toString("latin1", s, s + l) + " " + c).join("\n") +
    (top.length ? "\n" : ""),
);
