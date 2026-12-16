import { Run, ghostPosition } from "./js/run.js";
import { Coach, pick } from "./js/coach.js";
import { drawTrace } from "./js/chart.js";
import { store, save, clear } from "./js/store.js";
import * as lists from "./js/words.js";

const $ = (id) => document.getElementById(id);
const MODE_NAMES = { easy: "Easy", hard: "Hard", hinglish: "Hinglish", weak: "Weak spots" };
const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

const HINT = "Start typing. The clock starts with your first key.";
const entry = $("entry");
const wordsBox = $("words");
let coach = new Coach(store.coach);
let run, timer, caret, ghost, state;

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// --- Setting up a test ----------------------------------------------------------

const bestKey = () => `${store.mode}-${store.seconds}`;
const best = () => (store.mode === "weak" ? null : store.best[bestKey()]);   // practice text is never the same test twice

function chooseWords() {
  const count = store.seconds * 5;   // enough for 300 words a minute
  if (store.mode === "weak") return coach.practice([...lists.easy, ...lists.hard], count);
  return pick(lists[store.mode], count);
}

function setup() {
  clearInterval(timer);
  if (store.mode === "weak" && !coach.weakest().length) store.mode = "easy";
  run = new Run(chooseWords(), store.seconds);
  state = "ready";
  document.body.dataset.state = state;
  entry.value = "";
  entry.disabled = false;

  wordsBox.replaceChildren(...run.words.map((word) => {
    const node = make("span", "word");
    node.append(...[...word].map((letter) => make("span", "", letter)));
    return node;
  }));
  ghost = make("i", "cursor ghost");
  caret = make("i", "cursor");
  ghost.hidden = !best();
  wordsBox.append(ghost, caret);
  wordsBox.style.transform = "";

  $("result").hidden = true;
  $("clock").textContent = store.seconds;
  $("speed").textContent = "0";
  $("race").textContent = best() ? `Racing your best, ${Math.round(best().wpm)}` : "";
  $("hint").textContent = HINT;
  $("caption").textContent = "Your rhythm will be drawn here. Every key lifts the pen: the longer you hesitate, the higher it goes.";
  showOptions();
  showCoach();
  showHistory();
  moveCursors(0);
  drawTrace($("chart"), run, { live: true });
  entry.focus({ preventScroll: true });
}

function showOptions() {
  document.querySelectorAll(".options input").forEach((input) => {
    input.checked = String(store[input.name]) === input.value;
    if (input.value === "weak") input.disabled = !coach.weakest().length;
  });
}

// --- Typing -----------------------------------------------------------------------

function paintWord(i) {
  const node = wordsBox.children[i];
  const target = run.words[i];
  const typed = run.typed[i] ?? "";
  while (node.children.length > target.length) node.lastChild.remove();
  [...target].forEach((letter, n) => {
    node.children[n].className = n >= typed.length ? "" : typed[n] === letter ? "right" : "wrong";
  });
  [...typed.slice(target.length, target.length + 8)].forEach((letter) => node.append(make("span", "wrong extra", letter)));
  node.classList.toggle("missed", i < run.index && typed !== target);
}

// Place a cursor after `letters` letters of word i
function place(cursor, i, letters) {
  const node = wordsBox.children[i];
  const letter = node.children[Math.min(letters, node.children.length) - 1];
  const left = letter ? letter.offsetLeft + letter.offsetWidth : node.offsetLeft;
  cursor.style.transform = `translate(${left - 1}px, ${node.offsetTop}px)`;
}

function moveCursors(seconds) {
  const node = wordsBox.children[run.index];
  place(caret, run.index, run.current.length);
  // Keep the current line second from the top
  const line = node.offsetHeight;
  wordsBox.style.transform = `translateY(${-Math.max(0, node.offsetTop - line)}px)`;

  if (ghost.hidden) return;
  let at = ghostPosition(best().curve, seconds);
  const ahead = run.position - at;
  let i = 0;
  while (i < run.words.length - 1 && at > run.words[i].length) at -= run.words[i++].length + 1;
  place(ghost, i, Math.floor(at));
  if (state === "running" && seconds >= 1) {
    const gap = Math.round(Math.abs(ahead) / 5);
    $("race").textContent = gap === 0 ? "Level with your best"
      : `${gap} ${gap === 1 ? "word" : "words"} ${ahead > 0 ? "ahead of" : "behind"} your best`;
  }
}

entry.addEventListener("input", () => {
  if (state === "done") return;
  const now = performance.now();
  if (state === "running" && run.remaining(now) === 0) return finish();
  const parts = entry.value.split(/\s+/);
  const first = run.index;
  parts.forEach((part, n) => {
    run.type(part, now);
    if (n < parts.length - 1) run.next(now);
  });
  entry.value = run.current;
  for (let i = first; i <= run.index; i++) paintWord(i);

  if (state === "ready" && run.startedAt !== null) {
    state = "running";
    document.body.dataset.state = state;
    $("hint").textContent = "";
    $("caption").textContent = "";
    timer = setInterval(tick, 100);
  }
  moveCursors(run.elapsed(now));
  drawTrace($("chart"), run, { live: true });
});

function tick() {
  const now = performance.now();
  run.mark(now);
  $("clock").textContent = Math.ceil(run.remaining(now));
  if (run.elapsed(now) >= 2) $("speed").textContent = Math.round(run.wpm(now));
  moveCursors(run.elapsed(now));
  if (run.remaining(now) === 0) finish();
}

entry.addEventListener("keydown", (e) => {
  $("hint").textContent = e.getModifierState("CapsLock") ? "Caps Lock is on."
    : state === "ready" ? HINT : "";
});
entry.addEventListener("paste", (e) => e.preventDefault());
entry.addEventListener("drop", (e) => e.preventDefault());
// The cursor always stays at the end of the word
entry.addEventListener("select", () => entry.setSelectionRange(entry.value.length, entry.value.length));
entry.addEventListener("blur", () => { $("resume").hidden = state === "done"; });
entry.addEventListener("focus", () => { $("resume").hidden = true; });
$("paper").addEventListener("mousedown", (e) => { e.preventDefault(); entry.focus(); });

// --- Results ----------------------------------------------------------------------

function finish() {
  clearInterval(timer);
  state = "done";
  document.body.dataset.state = state;
  entry.disabled = true;
  $("resume").hidden = true;

  const end = run.startedAt + run.seconds * 1000;
  run.mark(end);
  const wpm = run.wpm(end);
  const old = best();
  const enough = run.keys.length >= 10;   // a few stray keys are not a result
  const record = enough && store.mode !== "weak" && run.accuracy >= 0.8 && (!old || wpm > old.wpm);
  if (enough) {
    coach.learn(run.keys);
    store.coach = coach.toJSON();
    if (record) store.best[bestKey()] = { wpm, curve: run.curve };
    store.runs = [{ wpm, accuracy: run.accuracy, mode: store.mode, seconds: store.seconds, at: Date.now() }, ...store.runs].slice(0, 30);
    save();
  }

  $("clock").textContent = "0";
  $("speed").textContent = Math.round(wpm);
  $("result-title").textContent = `${Math.round(wpm)} words a minute`;
  $("result-note").textContent = !enough ? "Too short to count. Try again when you are ready."
    : record && old ? `A new best, up from ${Math.round(old.wpm)}.`
    : record ? "Your first score here. Next time you will race against it."
    : old && wpm <= old.wpm ? `Your best is ${Math.round(old.wpm)}.`
    : run.accuracy < 0.8 && store.mode !== "weak" ? "Under 80% accuracy, so this is not saved as a best. Slow down a little."
    : "Practice run. It does not count as a best.";
  $("numbers").replaceChildren(...[
    ["Accuracy", `${Math.round(run.accuracy * 100)}%`, "keys hit right the first time"],
    ["Rhythm", `${Math.round(run.rhythm * 100)}%`, "how even your key timing was"],
    ["Mistakes", run.keys.filter((k) => !k.ok).length, "including ones you fixed"],
  ].map(([name, value, about]) => {
    const item = make("div");
    item.append(make("dt", "", name), make("dd", "", value), make("dd", "about", about));
    return item;
  }));
  $("caption").textContent = run.keys.length > 5
    ? "Your whole run. Named words are where you hesitated longest. Red marks are mistakes." : "";
  $("practise").hidden = !coach.weakest().length;
  $("result").hidden = false;
  showOptions();
  showCoach();
  showHistory();
  drawTrace($("chart"), run, { live: false });
  $("status").textContent = `${Math.round(wpm)} words a minute, ${Math.round(run.accuracy * 100)} percent accuracy`;
  // Wait a moment so leftover typing does not press a button
  setTimeout(() => { if (state === "done") $("result").focus({ preventScroll: true }); }, 700);
  scrollTo({ top: 0 });
}

function showCoach() {
  const weak = coach.weakest(5);
  const costs = coach.keyCosts();
  $("coach-note").textContent = weak.length
    ? "The letter pairs that slow you down or trip you up most. The list changes as you improve."
    : store.runs.length ? "No clear weak spots yet. A few more runs will show them."
      : "Finish a run and the coach will show which letter pairs slow you down.";
  $("pairs").replaceChildren(...weak.map(({ pair, cost, missRate }) => {
    const item = make("li");
    const percent = Math.round((cost - 1) * 100);
    item.append(make("b", "", pair), make("span", "", missRate > 0.15
      ? `missed ${Math.round(missRate * 100)}% of the time` : `${percent}% slower than your average`));
    return item;
  }));
  $("board").replaceChildren(...ROWS.map((row) => {
    const line = make("div", "keys");
    line.append(...[...row].map((letter) => {
      const key = make("span", costs[letter] ? "key known" : "key", letter);
      // 0 = at or above your normal speed, 100 = half as fast or worse
      if (costs[letter]) key.style.setProperty("--slow", `${Math.round(Math.min(1, Math.max(0, costs[letter] - 1) / 0.8) * 100)}%`);
      return key;
    }));
    return line;
  }));
  $("board").setAttribute("aria-label", weak.length
    ? `Keyboard picture. Darker keys are slower for you. Slowest pairs: ${weak.map((w) => w.pair).join(", ")}`
    : "Keyboard picture, empty until you finish a run");
}

function showHistory() {
  $("past").hidden = !store.runs.length;
  const top = Math.max(...store.runs.map((r) => r.wpm), 1);
  $("history").replaceChildren(...store.runs.slice(0, 8).map((r) => {
    const row = make("div", "past-run");
    const bar = make("span", "bar");
    bar.style.setProperty("--size", `${(r.wpm / top) * 100}%`);
    row.append(make("span", "", `${MODE_NAMES[r.mode]}, ${r.seconds}s`), bar,
      make("b", "", Math.round(r.wpm)), make("span", "dim", `${Math.round(r.accuracy * 100)}% accurate`));
    return row;
  }));
}

// --- Controls -----------------------------------------------------------------------

document.querySelector(".options").addEventListener("change", (e) => {
  store[e.target.name] = e.target.name === "seconds" ? Number(e.target.value) : e.target.value;
  save();
  const { name, value } = e.target;
  setup();
  // Arrow keys move between options, so keep focus there for keyboard users
  if (e.target.matches(":focus-visible")) document.querySelector(`input[name="${name}"][value="${value}"]`).focus();
});
document.querySelector(".options").addEventListener("submit", (e) => e.preventDefault());
$("again").addEventListener("click", () => { setup(); scrollTo({ top: 0 }); });
$("restart").addEventListener("click", setup);
$("practise").addEventListener("click", () => { store.mode = "weak"; save(); setup(); scrollTo({ top: 0 }); });
$("forget").addEventListener("click", () => {
  const button = $("forget");
  if (!button.dataset.sure) {
    button.dataset.sure = "yes";
    button.textContent = "Press again to delete everything";
    setTimeout(() => { delete button.dataset.sure; button.textContent = "Delete all my results"; }, 4000);
    return;
  }
  clear();
  coach = new Coach();
  setup();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.preventDefault(); setup(); } });

let resizing;
const redraw = () => { moveCursors(run.elapsed(performance.now())); drawTrace($("chart"), run, { live: state !== "done" }); };
addEventListener("resize", () => { cancelAnimationFrame(resizing); resizing = requestAnimationFrame(redraw); });
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redraw);
document.fonts.ready.then(redraw);   // letter widths change when the font arrives

setup();
