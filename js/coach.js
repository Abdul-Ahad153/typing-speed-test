// The coach learns which letter pairs slow you down and picks words that practise them.
//
// For every pair ("t" then "h") it keeps how long the second key took and how often it
// was missed. A pair seen only once or twice proves little, so its estimate is pulled
// towards your overall average until there is enough evidence.

const PRIOR = 6;        // how many sightings the overall average is worth
const MEMORY = 40;      // old sightings fade, so the coach keeps up as you improve
const MAX_GAP = 2000;   // a longer pause is a distraction, not a slow key
const MISS_COST = 1.5;  // a pair missed every time counts 2.5 times as slow
const MIN_SEEN = 3;

export class Coach {
  constructor(saved = {}) {
    this.pairs = saved.pairs || {};                  // pair -> [hits, sum of log(ms), misses]
  }

  toJSON() { return { pairs: this.pairs }; }

  // keys: [{ expected, previous, ms, ok }]
  learn(keys) {
    for (const { expected, previous, ms, ok } of keys) {
      if (!expected || !previous) continue;
      const id = (previous + expected).toLowerCase();
      const p = (this.pairs[id] ||= [0, 0, 0]);
      if (!ok) p[2]++;
      else if (ms > 0 && ms < MAX_GAP) { p[0]++; p[1] += Math.log(ms); }
      const total = p[0] + p[2];
      if (total > MEMORY) for (let i = 0; i < 3; i++) p[i] *= MEMORY / total;
    }
  }

  overall() {
    let hits = 0, sum = 0, misses = 0;
    for (const p of Object.values(this.pairs)) { hits += p[0]; sum += p[1]; misses += p[2]; }
    return hits ? { log: sum / hits, miss: misses / (hits + misses) } : null;
  }

  // 1 = your normal speed, 2 = twice as slow. Misses count as extra slowness.
  cost([hits, sum, misses], all) {
    const log = (sum + PRIOR * all.log) / (hits + PRIOR);
    const miss = (misses + PRIOR * all.miss) / (hits + misses + PRIOR);
    return Math.exp(log - all.log) * (1 + MISS_COST * miss) / (1 + MISS_COST * all.miss);
  }

  // Slowest pairs first. Pairs that start a word are left out: they measure reading, not fingers.
  weakest(count = 6) {
    const all = this.overall();
    if (!all) return [];
    return Object.entries(this.pairs)
      .filter(([id, p]) => id[0] !== " " && p[0] + p[2] >= MIN_SEEN)
      .map(([id, p]) => ({ pair: id, cost: this.cost(p, all), ms: p[0] ? Math.exp(p[1] / p[0]) : null,
        missRate: p[2] / (p[0] + p[2]) }))
      .filter((x) => x.cost > 1.08)
      .sort((a, b) => b.cost - a.cost).slice(0, count);
  }

  // Average cost of reaching each key, for the keyboard picture
  keyCosts() {
    const all = this.overall();
    const keys = {};
    if (!all) return keys;
    for (const [id, p] of Object.entries(this.pairs)) {
      const k = (keys[id[1]] ||= [0, 0, 0]);
      if (id[0] !== " ") for (let i = 0; i < 3; i++) k[i] += p[i];
    }
    return Object.fromEntries(Object.entries(keys)
      .filter(([, p]) => p[0] + p[2] >= MIN_SEEN).map(([key, p]) => [key, this.cost(p, all)]));
  }

  // Random words, favouring ones that contain weak pairs
  practice(words, count, random = Math.random) {
    const weak = new Map(this.weakest(8).map((w) => [w.pair, w.cost]));
    if (!weak.size) return pick(words, count, random);
    const score = (word) => {
      let sum = 0;
      for (let i = 1; i < word.length; i++) {
        const cost = weak.get(word.slice(i - 1, i + 1).toLowerCase());
        if (cost) sum += cost;
      }
      return sum / Math.sqrt(word.length);
    };
    const useful = words.map((w) => [score(w), w]).filter(([s]) => s > 0);
    // Four practice words, then one ordinary word, so the text still feels natural
    const total = useful.reduce((s, [v]) => s + v, 0);
    return Array.from({ length: count }, (_, i) => {
      if (i % 5 === 4 || !useful.length) return pick(words, 1, random)[0];
      let r = random() * total;
      return (useful.find(([s]) => (r -= s) <= 0) || useful[0])[1];
    });
  }
}

export function pick(words, count, random = Math.random) {
  const out = [];
  while (out.length < count) {
    const word = words[Math.floor(random() * words.length)];
    if (word !== out[out.length - 1]) out.push(word);
  }
  return out;
}
