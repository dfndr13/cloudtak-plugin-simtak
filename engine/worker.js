// Runs one SimTAK exercise in its own process, so nothing that goes wrong in here
// can stop CloudTAK. The first message says what to play; later ones are commands. It never talks to a TAK Server: whatever the engine
// wants to send is only counted. CloudTAK sends what is reported here (server/live.ts), if that was asked for.
const MAX_ITEMS = 200;          // units, and hazards + lines
const MAX_COMMS = 100;
const REPORT_MS = 500;
const WATCH_MS = 1000;          // in exercise time
const MAX_ALERTS = 200;

let status = 'playing', elapsed = 0, messages = 0, comms = [], opening = true, end = 0, alerts = [], answer = null;
/** Where a jump is going while it runs; road routes still on their way */
let jumping = null, routing = 0;
const JUMP_STEP_MS = 2500;

const spacing = globalThis.createSpacing();
const sim = globalThis.createSimEngine({
  send: () => { messages++; },
  findRoute: (from, to, profile) => { routing++; return roadRoute(from, to, profile).finally(() => { routing--; }); },
  view: {
    pushComms: (m) => {
      comms.push({ from: String(m.from || ''), text: String(m.text || ''), kind: String(m.kind || 'message'), t: opening ? 0 : time() });
      if (comms.length > MAX_COMMS) comms = comms.slice(-MAX_COMMS);
    },
    clearComms: () => { comms = []; },
    scStatus: (text) => { if (text === 'playback complete') { status = 'finished'; elapsed = Math.max(elapsed, end); } },
  },
});

const placed = (o) => !(o.lat === 0 && o.lon === 0);      // 0,0 means "clear this one" in scenarios
const isColor = (c) => /^#[0-9a-f]{6}$/i.test(c || '');

/** Where the exercise is; the engine's clock goes back when it is done */
const time = () => (status === 'finished' ? elapsed : Math.max(0, Math.round(sim.playbackClockNow())));

/** When each alert went on and off, for the timeline */
function watchAlerts() {
  const t = time();
  // A lost link is kept like an alert, as link-home, link-hold or link-silent
  const linkOf = (u) => (u && u.link ? `link-${u.link.behavior}` : '');
  const isLink = (kind) => kind.startsWith('link-');
  for (const a of alerts) {
    if (!a.now) continue;
    a.to = t;
    const u = sim.units[a.unit];
    if ((isLink(a.kind) ? linkOf(u) : u?.alert) !== a.kind) a.now = false;
  }
  for (const u of Object.values(sim.units)) {
    for (const kind of [u.alert, linkOf(u)]) {
      if (kind && !alerts.some((a) => a.now && a.unit === u.uid && isLink(a.kind) === isLink(kind))) alerts.push({ unit: u.uid, name: String(u.callsign || u.uid), kind, from: t, to: t, now: true });
    }
  }
  if (alerts.length > MAX_ALERTS) alerts = alerts.slice(-MAX_ALERTS);
}
/** Looked at in exercise time, so nothing is missed when it plays faster */
function watch() {
  if (status !== 'playing') return;
  watchAlerts();
  spacing.check(time(), Object.values(sim.units).map((u) => ({ uid: u.uid, callsign: String(u.callsign || u.uid), lat: u.lat, lon: u.lon, air: sim.TYPE_META[u.type]?.dim === 'air', alt: Math.round(u.alt || 0) })));
}

function report() {
  watchAlerts();
  const units = Object.values(sim.units).map((u) => {
    const meta = sim.TYPE_META[u.type] || {}, aff = sim.affOf(u);
    return {
      uid: u.uid, callsign: String(u.callsign || u.uid), type: u.type, label: meta.label || u.type,
      cot: sim.cotForUnit(u), affiliation: aff.label, color: (meta.glyph && meta.glyph.c) || aff.color, glyph: (meta.glyph && meta.glyph.t) || '', icon: u.icon || meta.icon || '',
      sidc: meta.sidc ? meta.sidc.slice(0, 3) + aff.sid + meta.sidc.slice(4) : '',
      lat: u.lat, lon: u.lon, air: meta.dim === 'air', alt: Math.round(u.alt || 0), altTarget: u.altTarget == null ? null : Math.round(u.altTarget), moving: Boolean(u.track),
      alert: u.alert || '',
      // Lost link: what it does about it now (home, hold, silent), and what it was told to do
      link: u.link ? { behavior: u.link.behavior, phase: u.link.phase, drone: sim.isUas(u) } : null,
      heading: u.mode === 'heading' && Number.isFinite(u.headingTo) ? Math.round(u.headingTo) : null,
      course: u.track ? Math.round(u.track.course) : 0, speed: u.track ? Math.round(u.track.speed * 10) / 10 : 0,
    };
  });
  const hazards = [
    ...Object.values(sim.fires).filter(placed).map((h) => {
      const r = h.radius || h.startRadius, M = 111320;
      const ring = h.kind === 'flood' ? sim.floodRing(h.lat, h.lon, r, h.seed)
        : Array.from({ length: 36 }, (_, i) => { const a = i / 18 * Math.PI; return [h.lat + r * Math.cos(a) / M, h.lon + r * Math.sin(a) / (M * Math.cos(h.lat * Math.PI / 180))]; });
      return { id: `area-${h.id}`, kind: h.kind, label: String(h.label || sim.HAZARD_META[h.kind].word), lat: h.lat, lon: h.lon, color: isColor(h.color) ? h.color : sim.HAZARD_META[h.kind].color, icon: h.icon || '', ring };
    }),
    ...Object.values(sim.faults).filter(placed).map((h) => (
      { id: `point-${h.id}`, kind: 'incident', label: String(h.label || 'Incident'), lat: h.lat, lon: h.lon, color: h.kind === 'life-safety' ? '#ff3b3b' : sim.HAZARD_META.fault.color, icon: h.icon || '', ring: [] })),
  ];
  const lines = Object.entries(sim.lines).filter(([, l]) => Array.isArray(l.from) && Array.isArray(l.to)).map(([id, l]) => (
    { id, label: String(l.label || ''), color: isColor(l.color) ? l.color : '#ffd23f', from: l.from, to: l.to }));
  if (units.length > MAX_ITEMS || hazards.length + lines.length > MAX_ITEMS) throw new Error(`too many items (limit ${MAX_ITEMS})`);
  elapsed = time();
  process.send({ status, elapsed, jumping, alerts, conflicts: spacing.list(), messages, units, hazards, lines, comms, ...(answer ? { answer } : {}) });
  answer = null;
}

process.on('message', (cmd) => {
  if (cmd.limits) spacing.setLimits(cmd.limits);
  if (cmd.actions) { begin(cmd); return; }
  if (cmd.jump) { jump(cmd.jump); return; }
  if (jumping !== null) return;       // the server lets nothing else through while it jumps
  clock.run();             // what was due before this
  if (cmd.limits) watch();
  if (cmd.speed) clock.setSpeed(cmd.speed);
  if (cmd.alert) {
    const u = sim.units[cmd.alert.unit];
    // A unit that is gone or not there yet has nobody to press the button
    if (u && u.live && (cmd.alert.kind ? !sim.isSilent(u) : u.alert)) sim.setAlert(u, cmd.alert.kind ? { state: 'on', kind: cmd.alert.kind } : { state: 'cancel' });
  }
  if (cmd.order) order(cmd.order);
  if (cmd === 'pause' && status === 'playing') { sim.pause(); status = 'paused'; }
  else if (cmd === 'resume' && status === 'paused') { status = 'playing'; sim.resume(); }
  report();
});

const realWait = (ms) => new Promise((r) => { setTimeout(r, ms); });
/** Jump ahead to a time: the clock runs on in steps, waiting for road routes, so everything is where it would be */
async function jump({ id, to, pause }) {
  jumping = to;
  if (status === 'paused') { status = 'playing'; sim.resume(); }
  let waited = 0;
  try {
    while (time() < to && status === 'playing') {
      clock.advance(Math.min(JUMP_STEP_MS, to - time()));
      await realWait(0);                    // let finished routes start their units
      while (routing > 0 && waited < 60_000) { await realWait(50); waited += 50; }
    }
    watch();
    answer = { id, note: '', error: '' };
  } catch (err) {
    answer = { id, note: '', error: String(err && err.message || err) };
  } finally { jumping = null; }
  if (pause && status === 'playing') { sim.pause(); status = 'paused'; }
  report();
}

/** An order typed or picked by the trainer while it plays. The answer goes with the next report */
function order(o) {
  const u = sim.units[o.unit];
  // In the words the panel uses: mph, and no "(ramping)"
  const words = (s) => String(s || '').replace(/(\d+(?:\.\d+)?) ?kts\b/g, (m, k) => `${Math.round(Number(k) * 1.15078)} mph`).replace(/ \(ramping\)/g, '');
  const done = (note, error = '') => { answer = { id: o.id, note: words(note), error: words(error) }; };
  if (!u || !u.live) return done('', 'That unit is not on the map now.');
  const tell = (c) => sim.applyLiveCommand({ uid: u.uid, ...c });
  try {
    if (o.kind === 'link') return done(tell({ action: 'link', state: 'lost', behavior: o.behavior }));
    if (o.kind === 'restore') return done(tell({ action: 'link', state: 'restored' }));
    const notes = [];
    if (Number.isFinite(o.alt)) notes.push(tell({ action: 'altitude', alt: o.alt }));
    const turning = Number.isFinite(o.heading) || Number.isFinite(o.by);
    if (turning || Number.isFinite(o.speed)) {
      const p = {};
      if (Number.isFinite(o.heading)) p.headingTo = o.heading;
      else if (Number.isFinite(o.by)) p.headingBy = o.by;
      else if (u.mode === 'heading' && Number.isFinite(u.headingTo)) p.headingTo = u.headingTo;
      else throw new Error(`${u.callsign} is not flying a heading. Give it one with the speed, like heading 270 at 120 mph.`);
      if (o.turn === 'left' || o.turn === 'right') p.headingTurn = o.turn;
      if (Number.isFinite(o.speed)) p.headingSpeed = o.speed;
      notes.push(tell({ action: 'mode', mode: 'heading', params: p }));
    }
    done(notes.join(' · '));
  } catch (err) {
    done('', err instanceof Error ? err.message : String(err));
  }
}

function begin({ actions, origin, place, turn, moves }) {
  sim.loadedScenario = globalThis.moveScenario(globalThis.adjustScenario(actions, origin, moves), origin, place, turn);
  end = Math.max(...actions.map((a) => a.t));
  sim.play();
  opening = false;         // what happens while setting the scene is at 0:00
  watch();
  report();
  clock.setInterval(watch, WATCH_MS);
  setInterval(report, REPORT_MS);
}
process.on('disconnect', () => process.exit());     // CloudTAK stopped
