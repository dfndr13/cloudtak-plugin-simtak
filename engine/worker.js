// Runs one SimTAK exercise in its own process, so nothing that goes wrong in here
// can stop CloudTAK. The first message says what to play; later ones are commands. It never talks to a TAK Server: whatever the engine
// wants to send is only counted.
const MAX_ITEMS = 200;          // units, and hazards + lines
const MAX_COMMS = 100;
const REPORT_MS = 1000;

let status = 'playing', elapsed = 0, messages = 0, comms = [], opening = true;

const spacing = globalThis.createSpacing();
const sim = globalThis.createSimEngine({
  send: () => { messages++; },
  findRoute: (from, to, profile) => roadRoute(from, to, profile),
  view: {
    pushComms: (m) => {
      comms.push({ from: String(m.from || ''), text: String(m.text || ''), kind: String(m.kind || 'message'), t: opening ? 0 : Math.round(sim.playbackClockNow()) });
      if (comms.length > MAX_COMMS) comms = comms.slice(-MAX_COMMS);
    },
    clearComms: () => { comms = []; },
    scStatus: (text) => { if (text === 'playback complete') status = 'finished'; },
  },
});

const placed = (o) => !(o.lat === 0 && o.lon === 0);      // 0,0 means "clear this one" in scenarios
const isColor = (c) => /^#[0-9a-f]{6}$/i.test(c || '');

function report() {
  const units = Object.values(sim.units).map((u) => {
    const meta = sim.TYPE_META[u.type] || {}, aff = sim.affOf(u);
    return {
      uid: u.uid, callsign: String(u.callsign || u.uid), type: u.type, label: meta.label || u.type,
      affiliation: aff.label, color: (meta.glyph && meta.glyph.c) || aff.color, glyph: (meta.glyph && meta.glyph.t) || '',
      sidc: meta.sidc ? meta.sidc.slice(0, 3) + aff.sid + meta.sidc.slice(4) : '',
      lat: u.lat, lon: u.lon, air: meta.dim === 'air', alt: Math.round(u.alt || 0), altTarget: u.altTarget == null ? null : Math.round(u.altTarget), moving: Boolean(u.track),
      course: u.track ? Math.round(u.track.course) : 0, speed: u.track ? Math.round(u.track.speed * 10) / 10 : 0,
    };
  });
  const hazards = [
    ...Object.values(sim.fires).filter(placed).map((h) => {
      const r = h.radius || h.startRadius, M = 111320;
      const ring = h.kind === 'flood' ? sim.floodRing(h.lat, h.lon, r, h.seed)
        : Array.from({ length: 36 }, (_, i) => { const a = i / 18 * Math.PI; return [h.lat + r * Math.cos(a) / M, h.lon + r * Math.sin(a) / (M * Math.cos(h.lat * Math.PI / 180))]; });
      return { id: `area-${h.id}`, kind: h.kind, label: String(h.label || sim.HAZARD_META[h.kind].word), lat: h.lat, lon: h.lon, color: isColor(h.color) ? h.color : sim.HAZARD_META[h.kind].color, ring };
    }),
    ...Object.values(sim.faults).filter(placed).map((h) => (
      { id: `point-${h.id}`, kind: 'incident', label: String(h.label || 'Incident'), lat: h.lat, lon: h.lon, color: h.kind === 'life-safety' ? '#ff3b3b' : sim.HAZARD_META.fault.color, ring: [] })),
  ];
  const lines = Object.entries(sim.lines).filter(([, l]) => Array.isArray(l.from) && Array.isArray(l.to)).map(([id, l]) => (
    { id, label: String(l.label || ''), color: isColor(l.color) ? l.color : '#ffd23f', from: l.from, to: l.to }));
  if (units.length > MAX_ITEMS || hazards.length + lines.length > MAX_ITEMS) throw new Error(`too many items (limit ${MAX_ITEMS})`);
  // The engine's clock goes back when it is done
  if (status !== 'finished') elapsed = Math.max(0, Math.round(sim.playbackClockNow()));
  const conflicts = status === 'playing' ? spacing.check(elapsed, units) : spacing.list();
  process.send({ status, elapsed, conflicts, messages, units, hazards, lines, comms });
}

process.on('message', (cmd) => {
  if (cmd.limits) spacing.setLimits(cmd.limits);
  if (cmd.actions) { begin(cmd); return; }
  if (cmd === 'pause' && status === 'playing') { sim.pause(); status = 'paused'; }
  else if (cmd === 'resume' && status === 'paused') { status = 'playing'; sim.resume(); }
  report();
});

function begin({ actions, origin, place, turn, moves }) {
  sim.loadedScenario = globalThis.moveScenario(globalThis.adjustScenario(actions, origin, moves), origin, place, turn);
  sim.play();
  opening = false;         // what happens while setting the scene is at 0:00
  report();
  setInterval(report, REPORT_MS);
}
process.on('disconnect', () => process.exit());     // CloudTAK stopped
