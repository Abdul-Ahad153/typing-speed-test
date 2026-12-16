// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { Run, ghostPosition } from "../js/run.js";
import { Coach, pick } from "../js/coach.js";
import * as lists from "../js/words.js";

// Types each word, taking gap(previous, letter) ms per key
function simulate(words, typedWords, gap, seconds = 60) {
  const run = new Run(words, seconds);
  let now = 1000;
  typedWords.forEach((word, w) => {
    for (let i = 1; i <= word.length; i++) {
      now += gap(word[i - 2] || " ", word[i - 1]);
      run.type(word.slice(0, i), now);
    }
    if (w < typedWords.length - 1) { now += 100; run.next(now); }
  });
  return { run, now };
}

test("speed is correct letters / 5 per minute", () => {
  const words = Array(50).fill("hello");
  const { run } = simulate(words, words.slice(0, 10), () => 100);
  assert.equal(run.correctLetters, 59);
  assert.ok(Math.abs(run.wpm(run.startedAt + 60000) - 59 / 5) < 1e-9);
});

test("wrong words do not add speed and lower accuracy", () => {
  const { run } = simulate(["good", "word", "end"], ["good", "wprd", ""], () => 100);
  assert.equal(run.correctLetters, 5);
  assert.equal(run.keys.filter((k) => !k.ok).length, 2);   // the letter and the unfinished word
  assert.ok(run.accuracy < 1);
});

test("a corrected mistake still counts against accuracy but not speed", () => {
  const run = new Run(["cat", "dog"], 30);
  ["c", "cx", "c", "ca", "cat"].forEach((v, i) => run.type(v, i * 100));
  run.next(600);
  assert.equal(run.correctLetters, 4);
  assert.equal(run.keys.filter((k) => !k.ok).length, 1);
});

test("space on an empty word does nothing", () => {
  const run = new Run(["a", "b"], 30);
  assert.equal(run.next(0), false);
  assert.equal(run.startedAt, null);
});

test("even typing scores higher rhythm than uneven typing", () => {
  const words = ["typing", "steady", "rhythm", "x"];
  const even = simulate(words, words, () => 100).run.rhythm;
  let n = 0;
  const uneven = simulate(words, words, () => (n++ % 3 ? 60 : 500)).run.rhythm;
  assert.ok(even > 0.95 && uneven < 0.6);
});

test("the ghost replays the saved pace", () => {
  assert.equal(ghostPosition([0, 4, 10], 1.5), 7);
  assert.equal(ghostPosition([0, 4, 10], 99), 10);
});

test("the coach finds a slow pair and practises it", () => {
  const words = Array.from({ length: 30 }, () => ["the", "other", "men", "then", "sand"]).flat();
  const { run } = simulate(words, words, (a, b) => (a + b === "th" ? 400 : 100));
  const coach = new Coach();
  coach.learn(run.keys);
  assert.equal(coach.weakest(1)[0].pair, "th");

  const rate = (list) => list.filter((w) => /th/i.test(w)).length / list.length;
  const practice = coach.practice(lists.easy, 400);
  assert.ok(rate(practice) > 0.6 && rate(practice) > 5 * rate(pick(lists.easy, 400)));
});

test("one slow key is not enough to call a pair weak", () => {
  const coach = new Coach();
  coach.learn([{ expected: "h", previous: "t", ms: 900, ok: true },
    ...Array.from({ length: 50 }, () => ({ expected: "n", previous: "a", ms: 100, ok: true }))]);
  assert.equal(coach.weakest().length, 0);
});

test("progress survives saving and loading", () => {
  const coach = new Coach();
  coach.learn([{ expected: "b", previous: "a", ms: 120, ok: true }]);
  assert.deepEqual(new Coach(JSON.parse(JSON.stringify(coach))).pairs, coach.pairs);
});

test("word lists are clean", () => {
  for (const list of Object.values(lists)) {
    assert.ok(list.length > 150);
    assert.equal(new Set(list).size, list.length);
    assert.ok(list.every((w) => /^[A-Za-z]{2,}$/.test(w)));
  }
});
