// Writes server/bundle.ts: the engine, its worker and the ready-made scenarios as
// text, so the server part is plain TypeScript files that CloudTAK's own build takes.
//   node scripts/build.mjs           write it
//   node scripts/build.mjs --check   fail if it is out of date
import fs from 'node:fs';
import { ICONS } from '../server/icons.ts';
import { previewOf, timelineOf } from '../server/timeline.ts';

const root = new URL('../', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');

const roads = read('engine/roads.js').replace(/^export (?=(async )?function|class|const)/gm, '');
if (/^\s*(import|export)\s/m.test(roads)) throw new Error('engine/roads.js: an import or export is left over');
// Only the engine gets the exercise's time. Node's own web requests use the normal timers.
const timed = `const clock = globalThis.createClock({ now: Date.now, setTimeout, clearTimeout });
(function (Date, setTimeout, setInterval, clearTimeout, clearInterval) {
${read('engine/engine.js')}
})({ now: clock.now }, clock.setTimeout, clock.setInterval, clock.clearTimeout, clock.clearInterval);`;
if (/new Date|Date\((?!\.)/.test(read('engine/engine.js'))) throw new Error('engine/engine.js: uses more of Date than Date.now');
const worker = [read('engine/clock.js'), timed, read('engine/placement.js'), read('engine/adjust.js'), read('engine/spacing.js'), roads, read('engine/worker.js')].join('\n');

// The engine's own list says what flies and how fast it climbs
(0, eval)(read('engine/engine.js'));
const { TYPE_META } = globalThis.createSimEngine({ send() {}, findRoute: async () => null });
const CLIMB = Number(/ALT_RATE_FPM = (\d+)/.exec(read('engine/engine.js'))[1]) / 60000;      // feet in a millisecond
const KTS = (0, eval)(`(${/HEADING_KTS = (\{[^}]*\})/.exec(read('engine/engine.js'))[1]})`);
const TYPES = Object.fromEntries(Object.entries(TYPE_META).map(([id, m]) => {
  const air = m.dim === 'air';
  // Those the engine has no speed for: a light plane, a person on foot, a vehicle in town
  const knots = KTS[id] ?? (air ? 120 : ['infantry', 'person', 'animal'].includes(id) ? 3 : id === 'rider' ? 7 : 35);
  return [id, { label: m.label, air, ...(m.modes.includes('drive') || air ? {} : { fixed: true }), speed: Math.round(knots * 0.514444 * 10) / 10, alt: air ? m.defaultAlt : 0, icon: m.icon ?? '', sidc: m.sidc ?? '', color: m.glyph?.c ?? '' }];
}));

const scenarios = fs.readdirSync(new URL('engine/scenarios/', root)).filter((f) => f.endsWith('.json')).sort().map((f) => {
  const s = JSON.parse(read(`engine/scenarios/${f}`));
  const preview = previewOf(s.actions, s.origin);
  const duration = Math.max(...s.actions.map((a) => a.t));
  for (const a of s.actions) if (a.icon && !Object.hasOwn(ICONS, a.icon)) throw new Error(`${f}: no icon is called ${a.icon}`);
  const scenes = s.scenes ?? [], known = new Set(s.actions.flatMap((a) => (a.action === 'spawn' ? [a.uid] : ['fire', 'flood', 'zone', 'fault'].includes(a.action) ? [a.id] : [])));
  for (const c of scenes) {
    const lost = c.focus.find((x) => !known.has(x));
    if (lost) throw new Error(`${f}: scene "${c.title}" looks at ${lost}, which is not in the scenario`);
    if (c.t >= duration) throw new Error(`${f}: scene "${c.title}" is after the end`);
  }
  return {
    id: f.slice(0, -5), title: s.title, group: s.group, about: s.about,
    duration,
    units: s.actions.filter((a) => a.action === 'spawn').length,
    ...(s.place ? { place: { name: s.place, lat: s.origin[0], lon: s.origin[1] } } : {}),
    origin: s.origin, preview, timeline: timelineOf(s.actions, TYPES, CLIMB, scenes), scenes, actions: JSON.stringify(s.actions),
  };
});

const out = `// Made by scripts/build.mjs in the SimTAK plugin: change engine/ there, not this file.
import type { PreviewItem, Scene, Timeline, Types } from './timeline.js';

export const VERSION = ${JSON.stringify(read('VERSION').trim())};

export type Scenario = {
    id: string; title: string; group: string; about: string;
    /** Milliseconds */
    duration: number;
    units: number;
    /** The real place it is about, if there is one */
    place?: { name: string; lat: number; lon: number };
    origin: number[];
    preview: PreviewItem[];
    timeline: Timeline;
    /** As written, with the uids of its units */
    scenes: Scene[];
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

/** The part of it that moves scenarios */
export const PLACING_SOURCE = ${JSON.stringify([read('engine/placement.js'), read('engine/adjust.js')].join('\n'))};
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
