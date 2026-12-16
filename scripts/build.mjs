// Writes server/bundle.ts: the engine, its worker and the ready-made scenarios as
// text, so the server part is plain TypeScript files that CloudTAK's own build takes.
//   node scripts/build.mjs           write it
//   node scripts/build.mjs --check   fail if it is out of date
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');

const roads = read('engine/roads.js').replace(/^export (?=(async )?function|class|const)/gm, '');
if (/^\s*(import|export)\s/m.test(roads)) throw new Error('engine/roads.js: an import or export is left over');
const worker = [read('engine/engine.js'), read('engine/placement.js'), roads, read('engine/worker.js')].join('\n');

const M = 111320, rad = Math.PI / 180;
const wrap = (lon) => ((lon + 180) % 360 + 360) % 360 - 180;
const scenarios = fs.readdirSync(new URL('engine/scenarios/', root)).filter((f) => f.endsWith('.json')).sort().map((f) => {
  const s = JSON.parse(read(`engine/scenarios/${f}`));
  // Where things start, in metres east and north of the middle, for the map preview.
  const preview = s.actions.filter((a) => ['spawn', 'fire', 'flood', 'zone', 'fault'].includes(a.action) && !(a.lat === 0 && a.lon === 0)).map((a) => ({
    kind: a.action === 'spawn' ? 'unit' : a.action === 'fault' ? 'incident' : a.action,
    label: String(a.callsign || a.label || ''),
    east: Math.round(wrap(a.lon - s.origin[1]) * M * Math.cos(s.origin[0] * rad)),
    north: Math.round((a.lat - s.origin[0]) * M),
    radius: Math.round(a.endRadius || a.startRadius || 0),
  }));
  // When units appear and get orders, and when messages go out, for the timeline.
  const duration = Math.max(...s.actions.map((a) => a.t));
  const lanes = s.actions.filter((a) => a.action === 'spawn').map((unit) => {
    const orders = s.actions.filter((a) => a.uid === unit.uid && ['mode', 'altitude', 'affiliation', 'stop'].includes(a.action)).sort((a, b) => a.t - b.t);
    const modes = orders.filter((a) => a.action === 'mode');
    return {
      label: String(unit.callsign || unit.uid), from: unit.t,
      orders: [...new Set(orders.map((a) => a.t).filter((t) => t > unit.t + 1000))],
      circling: modes.flatMap((a, i) => (['orbit', 'pattern'].includes(a.mode) ? [[a.t, modes[i + 1] ? modes[i + 1].t : duration]] : [])),
    };
  });
  const events = s.actions.filter((a) => ['fire', 'flood', 'zone', 'fault'].includes(a.action) && a.label && !(a.lat === 0 && a.lon === 0)).map((a) => ({ t: a.t, label: String(a.label) }));
  const messages = s.actions.filter((a) => a.action === 'message').map((a) => ({ t: a.t, from: String(a.from || ''), text: String(a.text || '') }));
  return {
    id: f.slice(0, -5), title: s.title, group: s.group, about: s.about,
    duration,
    units: s.actions.filter((a) => a.action === 'spawn').length,
    origin: s.origin, preview, timeline: { lanes, events, messages }, actions: JSON.stringify(s.actions),
  };
});

const out = `// Made by scripts/build.mjs in the SimTAK plugin: change engine/ there, not this file.
export const VERSION = ${JSON.stringify(read('VERSION').trim())};

export type PreviewItem = { kind: string; label: string; east: number; north: number; radius: number };
export type Timeline = {
    lanes: Array<{ label: string; from: number; orders: number[]; circling: number[][] }>;
    events: Array<{ t: number; label: string }>;
    messages: Array<{ t: number; from: string; text: string }>;
};
export type Scenario = {
    id: string; title: string; group: string; about: string;
    /** Milliseconds */
    duration: number;
    units: number;
    origin: number[];
    preview: PreviewItem[];
    timeline: Timeline;
    /** JSON text: only read when the scenario is started */
    actions: string;
};

export const SCENARIOS: Scenario[] = [
${scenarios.map((s) => `    ${JSON.stringify(s)},`).join('\n')}
];

/** The program each exercise's process runs */
export const WORKER_SOURCE = ${JSON.stringify(worker)};
`;
const target = new URL('server/bundle.ts', root);
if (process.argv.includes('--check')) {
  if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== out) { console.error('server/bundle.ts is out of date: run node scripts/build.mjs'); process.exit(1); }
  console.log('server/bundle.ts is up to date');
} else {
  fs.writeFileSync(target, out);
  console.log(`server/bundle.ts: ${scenarios.length} scenarios, ${Math.round(out.length / 1024)} KB`);
}
