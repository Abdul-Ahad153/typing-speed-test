// Results, best runs and the coach's memory, saved in this browser only.
const KEY = "typing-speed-test-v2";
const EMPTY = { mode: "easy", seconds: 30, coach: {}, best: {}, runs: [] };

export const store = { ...structuredClone(EMPTY) };
try {
  Object.assign(store, JSON.parse(localStorage.getItem(KEY)) || {});
} catch { /* storage blocked or damaged: start fresh */ }

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* storage blocked: keep in memory */ }
}
export function clear() {
  const { mode, seconds } = store;
  Object.assign(store, structuredClone(EMPTY), { mode: mode === "weak" ? "easy" : mode, seconds });
  save();
}
