// Moves single things in a scenario before it is placed, e.g. the water onto a river.
// An order follows what it is aimed at, so a helicopter sent to a fire still finds it.
// moves: [{ item, east, north }], item = place in the action list, metres before turning.
// With `alone`, what is aimed at it stays: a unit that starts from an airport still goes to work
// where the scenario sends it, but comes back to the airport.
globalThis.adjustScenario = function adjustScenario(actions, origin, moves = []) {
  const shifts = new Map(moves.filter((m) => m.east || m.north).map((m) => [m.item, m]));
  if (!shifts.size) return actions;
  const M = 111320, K = Math.cos(origin[0] * Math.PI / 180);
  const NEAR = 1000;             // an order this close to something is aimed at it
  const real = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && !(lat === 0 && lon === 0);   // 0,0 means "clear this one"
  const far = (p, q) => Math.hypot((p[0] - q[0]) * M, (p[1] - q[1]) * M * K);
  const AREAS = ['fire', 'flood'];
  const things = actions.flatMap((a, i) => (['spawn', 'fault', ...AREAS].includes(a.action) && real(a.lat, a.lon)
    ? [{ i, p: [a.lat, a.lon], uid: a.action === 'spawn' ? a.uid : null, r: AREAS.includes(a.action) ? a.endRadius || a.startRadius || 0 : 0 }] : []));
  const by = (p, m) => (m ? [p[0] + m.north / M, p[1] + m.east / (M * K)] : p);

  // The unit's own start first, then the nearest thing, then the area it is in
  const aimedAt = (p, uid, home) => {
    const own = things.find((o) => o.uid && o.uid === uid && far(o.p, p) < 1);
    if (own && (home || !shifts.get(own.i)?.alone)) return own;
    const still = things.filter((o) => !shifts.get(o.i)?.alone);
    const near = still.map((o) => ({ o, d: far(o.p, p) })).filter((x) => x.d <= NEAR)
      .sort((x, y) => x.d - y.d);
    if (near.length) {
      // Sparks, smoke and fire can be in one spot: it goes to the fire
      const rank = (o) => (o.uid ? 4 : 0) + (o.r ? 0 : 2) + (shifts.has(o.i) ? 0 : 1);
      return near.filter((x) => x.d <= near[0].d + 1).sort((x, y) => rank(x.o) - rank(y.o))[0].o;
    }
    return still.filter((o) => o.r && far(o.p, p) <= o.r).sort((x, y) => x.r - y.r)[0];
  };
  const follow = (p, uid, home) => {
    if (!real(p[0], p[1])) return p;
    const target = aimedAt(p, uid, home);
    return target ? by(p, shifts.get(target.i)) : p;
  };

  const PAIRS = ['from', 'to', 'home', 'orbitCenter', 'inboundStart', 'inboundEnd', 'driveTo'];
  const HOME = ['home', 'inboundStart', 'inboundEnd'];     // its own start, in one of these, is where it comes back to
  const part = (a, uid) => {
    const b = { ...a };
    if (Number.isFinite(a.lat) && Number.isFinite(a.lon)) [b.lat, b.lon] = follow([a.lat, a.lon], uid);
    for (const k of PAIRS) if (Array.isArray(a[k]) && a[k].length === 2) b[k] = follow(a[k], uid, HOME.includes(k));
    if (Array.isArray(a.patternPoints) && a.patternPoints.length) {
      // A search pattern keeps its shape: it all goes with its first point
      const [p] = a.patternPoints, q = follow(p, uid);
      // Back and forth between two places: each end goes with what is there
      b.patternPoints = a.patternPoints.length === 2 ? a.patternPoints.map((o) => follow(o, uid)) : a.patternPoints.map((o) => [o[0] + q[0] - p[0], o[1] + q[1] - p[1]]);
    }
    if (a.params) b.params = part(a.params, uid);
    return b;
  };
  return actions.map((a, i) => {
    if (things.some((o) => o.i === i) || a.action === 'zone') {
      const b = { ...a };
      if (real(a.lat, a.lon)) [b.lat, b.lon] = by([a.lat, a.lon], shifts.get(i));
      if (a.home) b.home = follow(a.home, a.uid, true);
      return b;
    }
    const b = part(a, a.uid);
    if (a.action === 'mode' && b.params) {
      // Written orders also say where the unit is by then. It may not have got there
      // now, so let it carry on from where it is instead of jumping.
      if (a.mode !== 'orbit' || a.t > 10000) { delete b.params.lat; delete b.params.lon; }
      if (a.mode === 'orbit' && a.t > 10000) b.params.rejoin = true;
    }
    return b;
  });
};
