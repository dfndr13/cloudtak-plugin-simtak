// Watches for aircraft that are too close: within both limits, sideways and in height (feet).
// Things on the ground don't count. Keeps when it happened, for the timeline.
globalThis.createSpacing = function createSpacing(limits = { distance: 500, height: 100 }) {
  const FT = 3.28084, M = 111320, GAP_MS = 5000, MAX = 200;
  let conflicts = [];
  return {
    setLimits(next) { limits = next; },
    list: () => conflicts,
    /** units: [{ uid, callsign, lat, lon, alt, air }] */
    check(t, units) {
      const flying = units.filter((u) => u.air && u.alt > 0);
      const open = new Set();
      flying.forEach((a, i) => {
        for (const b of flying.slice(i + 1)) {
          const height = Math.round(Math.abs(a.alt - b.alt));
          if (height > limits.height) continue;
          const east = (((a.lon - b.lon + 540) % 360) - 180) * Math.cos(a.lat * Math.PI / 180);
          const distance = Math.round(Math.hypot(a.lat - b.lat, east) * M * FT);
          if (distance > limits.distance) continue;
          // In and out again within a few seconds is the same one
          let c = conflicts.find((x) => x.a === a.uid && x.b === b.uid && t - x.to <= GAP_MS);
          if (!c) {
            c = { a: a.uid, b: b.uid, names: [a.callsign, b.callsign], from: t, to: t, now: true, distance, height, closest: distance };
            conflicts.push(c);
          }
          Object.assign(c, { to: t, now: true, distance, height, closest: Math.min(c.closest, distance) });
          open.add(c);
        }
      });
      for (const c of conflicts) if (!open.has(c)) c.now = false;
      if (conflicts.length > MAX) conflicts = conflicts.slice(-MAX);
      return conflicts;
    },
  };
};
