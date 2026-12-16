// One typing test, without any page code, so it can be tested on its own.

export class Run {
  constructor(words, seconds) {
    this.words = words;
    this.seconds = seconds;
    this.typed = [""];        // what was typed for each word, the last one is in progress
    this.keys = [];           // every letter or space: { t, ms, expected, previous, ok, word }
    this.startedAt = null;
    this.curve = [0];         // letters reached at each second, replayed as the ghost
  }

  get index() { return this.typed.length - 1; }
  get current() { return this.typed[this.index]; }
  elapsed(now) { return this.startedAt === null ? 0 : (now - this.startedAt) / 1000; }
  remaining(now) { return Math.max(0, this.seconds - this.elapsed(now)); }

  // Letters from the start of the text to the cursor, counting spaces
  get position() {
    let n = Math.min(this.current.length, this.words[this.index].length);
    for (let i = 0; i < this.index; i++) n += this.words[i].length + 1;
    return n;
  }

  // The text box changed: work out which letters are new. Deleting is free.
  type(value, now) {
    if (this.startedAt === null && value) this.startedAt = now;
    const target = this.words[this.index];
    const before = this.current;
    if (value.length > before.length) {
      for (let i = before.length; i < value.length; i++) {
        this.record(target[i] || "", i ? target[i - 1] : " ", value[i] === target[i], now,
          value.length - before.length === 1);
      }
    }
    this.typed[this.index] = value;
  }

  // Space pressed: finish this word
  next(now) {
    if (!this.current) return false;
    const target = this.words[this.index];
    this.record(" ", target[target.length - 1], this.current === target, now, true);
    this.typed.push("");
    return true;
  }

  record(expected, previous, ok, now, single) {
    const last = this.keys[this.keys.length - 1];
    // Several letters at once means autocomplete, so there is no useful timing
    this.keys.push({ t: now - this.startedAt, ms: last && single ? now - this.startedAt - last.t : 0,
      expected, previous, ok, word: this.index });
  }

  // Remember how far we got, once per second
  mark(now) {
    const second = Math.min(this.seconds, Math.floor(this.elapsed(now)));
    while (this.curve.length <= second) this.curve.push(this.position);
  }

  // Correct letters, including the space after each correct word
  get correctLetters() {
    let n = 0;
    this.typed.forEach((typed, i) => {
      const target = this.words[i];
      if (i < this.index) n += typed === target ? target.length + 1 : 0;
      else if (target.startsWith(typed)) n += typed.length;
    });
    return n;
  }

  wpm(now) {
    const time = Math.min(this.elapsed(now), this.seconds);
    return time < 1 ? 0 : (this.correctLetters / 5) / (time / 60);
  }

  get accuracy() {
    return this.keys.length ? this.keys.filter((k) => k.ok).length / this.keys.length : 0;
  }

  // 100% means every key took the same time
  get rhythm() {
    const gaps = this.keys.map((k) => k.ms).filter((ms) => ms > 0);
    if (gaps.length < 5) return 0;
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const deviation = Math.sqrt(gaps.reduce((s, g) => s + (g - mean) ** 2, 0) / gaps.length);
    return 1 / (1 + deviation / mean);
  }
}

// Where the ghost is after `time` seconds, in letters from the start
export function ghostPosition(curve, time) {
  const i = Math.floor(time);
  if (i >= curve.length - 1) return curve[curve.length - 1];
  return curve[i] + (curve[i + 1] - curve[i]) * (time - i);
}
