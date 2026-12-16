// Writes server/bundle.ts: the engine, its worker and the ready-made scenarios as
// text, so the server part is plain TypeScript files that CloudTAK's own build takes.
//   node scripts/build.mjs           write it
//   node scripts/build.mjs --check   fail if it is out of date
import fs from 'node:fs';
import { timelineOf } from '../server/timeline.ts';

const root = new URL('../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');

const roads = read('engine/roads.js').replace(/^export (?=(async )?function|class|const)/gm, '');
if (/^\s*(import|export)\s/m.test(roads)) throw new Error('engine/roads.js: an import or export is left over');
const worker = [read('engine/engine.js'), read('engine/placement.js'), read('engine/adjust.js'), read('engine/spacing.js'), roads, read('engine/worker.js')].join('\n');

// The engine's own list says what flies and how fast it climbs
(0, eval)(read('engine/engine.js'));
const { TYPE_META } = globalThis.createSimEngine({ send() {}, findRoute: async () => null });
const CLIMB = Number(/ALT_RATE_FPM = (\d+)/.exec(read('engine/engine.js'))[1]) / 60000;      // feet in a millisecond
const KTS = (0, eval)(`(${/HEADING_KTS = (\{[^}]*\})/.exec(read('engine/engine.js'))[1]})`);
const TYPES = Object.fromEntries(Object.entries(TYPE_META).map(([id, m]) => {
  const air = m.dim === 'air';
  // Those the engine has no speed for: a light plane, a person on foot, a vehicle in town
  const knots = KTS[id] ?? (air ? 120 : ['infantry', 'person'].includes(id) ? 3 : 35);
  return [id, { label: m.label, air, speed: Math.round(knots * 0.514444 * 10) / 10 }];
}));

const M = 111320, rad = Math.PI / 180;
const wrap = (lon) => ((lon + 180) % 360 + 360) % 360 - 180;
const scenarios = fs.readdirSync(new URL('engine/scenarios/', root)).filter((f) => f.endsWith('.json')).sort().map((f) => {
  const s = JSON.parse(read(`engine/scenarios/${f}`));
  // Where things start, in metres east and north of the middle, for the map preview.
  const preview = s.actions.map((a, item) => ({ ...a, item })).filter((a) => ['spawn', 'fire', 'flood', 'zone', 'fault'].includes(a.action) && !(a.lat === 0 && a.lon === 0)).map((a) => ({
    item: a.item,
    // The same for markers that are one thing at different times, like a downed line that starts arcing
    thing: `${a.action} ${a.id ?? a.uid ?? a.item}`,
    kind: a.action === 'spawn' ? 'unit' : a.action === 'fault' ? 'incident' : a.action,
    label: String(a.callsign || a.label || ''),
    east: Math.round(wrap(a.lon - s.origin[1]) * M * Math.cos(s.origin[0] * rad)),
    north: Math.round((a.lat - s.origin[0]) * M),
    radius: Math.round(a.endRadius || a.startRadius || 0),
  }));
  const duration = Math.max(...s.actions.map((a) => a.t));
  return {
    id: f.slice(0, -5), title: s.title, group: s.group, about: s.about,
    duration,
    units: s.actions.filter((a) => a.action === 'spawn').length,
    origin: s.origin, preview, timeline: timelineOf(s.actions, TYPES, CLIMB), actions: JSON.stringify(s.actions),
  };
});

const out = `// Made by scripts/build.mjs in the SimTAK plugin: change engine/ there, not this file.
import type { Timeline, Types } from './timeline.js';

export const VERSION = ${JSON.stringify(read('VERSION').trim())};

export type PreviewItem = { item: number; thing: string; kind: string; label: string; east: number; north: number; radius: number };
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

/** What a unit can be, and how fast it normally goes */
export const TYPES: Types = ${JSON.stringify(TYPES)};
/** Feet climbed or descended in a millisecond */
export const CLIMB = ${CLIMB};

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
// The engine keeps timers running
process.exit();
