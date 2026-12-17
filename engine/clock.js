// The exercise's own clock, so it can be played faster. The engine keeps its normal
// timers and steps: they only come sooner, in the same order, so a unit flies the same
// path at any speed. Used in the exercise's own process only.
globalThis.createClock = function createClock(real) {
  const MAX_BUSY_MS = 100;        // let reports and commands through in between
  const timers = new Map();
  let speed = 1, realAt = real.now(), at = realAt, inside = null, lastId = 0, wake = null;

  const now = () => Math.floor(inside ?? at + (real.now() - realAt) * speed);
  const first = () => {
    let next = null;
    for (const t of timers.values()) if (!next || t.due < next.due || (t.due === next.due && t.id < next.id)) next = t;
    return next;
  };
  function plan() {
    if (inside !== null) return;
    real.clearTimeout(wake);
    const next = first();
    wake = next ? real.setTimeout(run, Math.max(0, (next.due - now()) / speed)) : null;
  }
  /** Everything that is due, each at its own time */
  function run() {
    if (inside !== null) return;
    const started = real.now(), target = now();
    try {
      for (let t = first(); t && t.due <= target && real.now() - started < MAX_BUSY_MS; t = first()) {
        inside = t.due;
        if (t.every === null) timers.delete(t.id);
        else t.due += t.every;
        t.fn(...t.args);
      }
    } finally { inside = null; }
    plan();
  }
  const add = (fn, ms, every, args) => {
    const id = ++lastId, wait = Math.max(1, Number(ms) || 0);
    timers.set(id, { id, fn, args, due: now() + wait, every: every ? wait : null });
    plan();
    return id;
  };
  const remove = (id) => { if (timers.delete(id)) plan(); };
  /** Move the clock on by this much at once: everything due in between happens, in order */
  function advance(ms) {
    if (inside !== null || !(ms > 0)) return;
    real.clearTimeout(wake);
    const target = now() + ms;
    try {
      for (let t = first(); t && t.due <= target; t = first()) {
        inside = t.due;
        if (t.every === null) timers.delete(t.id);
        else t.due += t.every;
        t.fn(...t.args);
      }
    } finally { inside = null; }
    at += target - now();
    plan();
  }
  return {
    now, run, advance,
    setTimeout: (fn, ms, ...args) => add(fn, ms, false, args),
    setInterval: (fn, ms, ...args) => add(fn, ms, true, args),
    clearTimeout: remove, clearInterval: remove,
    setSpeed(next) { run(); at = now(); realAt = real.now(); speed = next; plan(); },
  };
};
