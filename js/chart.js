// Draws typing rhythm like a chart recorder: each key moves the pen up by how long it took.
// A flat line is steady typing, a spike is a hesitation, a red mark is a mistake.

const TALLEST = 700;   // ms that reaches the top of the paper

export function drawTrace(canvas, run, { live }) {
  const style = getComputedStyle(canvas);
  const color = (name) => style.getPropertyValue(name).trim();
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const base = height - 18;
  const room = height - 62;   // space above the tallest spike is kept for labels
  const keys = run ? run.keys : [];

  // Live: newest key near the right, paper moves left. Finished: whole run fits the width.
  const edge = Math.min(56, width * 0.05);
  const step = live ? 11 : (width - edge * 2) / Math.max(1, keys.length - 1);
  const penX = live ? Math.min(edge + keys.length * step, width * 0.82) : width - edge;
  const x = (i) => (live ? penX - (keys.length - 1 - i) * step : edge + i * step);
  const y = (key) => base - Math.min(1, key.ms / TALLEST) * room;

  ctx.lineJoin = "round";
  ctx.lineWidth = 2;
  ctx.strokeStyle = color("--pen");
  ctx.beginPath();
  ctx.moveTo(live ? Math.min(0, x(0)) : 0, base);
  keys.forEach((key, i) => {
    if (x(i) < -step * 2) return;
    ctx.lineTo(x(i) - step * 0.5, base);
    ctx.lineTo(x(i), y(key));
    ctx.lineTo(x(i) + step * 0.5, base);
  });
  if (!live) ctx.lineTo(width, base);
  ctx.stroke();

  ctx.fillStyle = color("--error");
  keys.forEach((key, i) => { if (!key.ok && x(i) > -5) ctx.fillRect(x(i) - 1.5, base + 4, 3, 9); });

  if (live) {
    ctx.fillStyle = color("--pen");
    ctx.beginPath();
    ctx.arc(keys.length ? penX + step * 0.5 : edge, base, 4.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Name the words behind the longest hesitations
  ctx.font = `600 15px ${style.fontFamily}`;
  ctx.fillStyle = color("--ink");
  ctx.textAlign = "center";
  const placed = [];
  keys.map((key, i) => ({ key, i })).filter(({ key }) => key.ms > 0).sort((a, b) => b.key.ms - a.key.ms)
    .some(({ key, i }) => {
      const word = run.words[key.word];
      const half = ctx.measureText(word).width / 2;
      const at = Math.min(width - half - 10, Math.max(half + 10, x(i)));
      if (placed.every((p) => Math.abs(p.at - at) > p.half + half + 18)) {
        ctx.fillText(word, at, y(key) - 10);
        placed.push({ at, half });
      }
      return placed.length >= (width < 600 ? 3 : 5);
    });
}
