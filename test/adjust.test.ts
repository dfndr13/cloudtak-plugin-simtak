// Moving single things: orders follow, and no unit jumps across the map to catch up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p: string) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
type Point = [number, number];
type Action = { t: number; action: string; uid?: string; label?: string; mode?: string; lat: number; lon: number; endRadius?: number; params?: Record<string, unknown> };
type Move = { item: number; east: number; north: number; alone?: boolean };
type Unit = { uid: string; lat: number; lon: number };
type Engine = { units: Record<string, Unit>; loadedScenario: Action[]; play(): void };
const tools = globalThis as unknown as {
    adjustScenario(a: Action[], origin: Point, moves: Move[]): Action[];
    createSimEngine(host: object): Engine;
};
(0, eval)(read('engine/adjust.js'));
(0, eval)(read('engine/engine.js'));
const load = (id: string) => JSON.parse(read(`engine/scenarios/${id}.json`)) as { origin: Point; actions: Action[] };
const ids = fs.readdirSync(new URL('../engine/scenarios/', import.meta.url)).map((f) => f.slice(0, -5));
const M = 111320;
const KM5 = 5000 / M;

test('nothing moved leaves the scenario as it is', () => {
    const { origin, actions } = load('windstorm-03');
    assert.equal(tools.adjustScenario(actions, origin, []), actions);
});

test('orders follow what they are aimed at, the rest stays', () => {
    const { origin, actions } = load('windstorm-03');
    const moved = ['SPARKS', 'SMOKE', 'BRUSH FIRE'].map((l) => ({ item: actions.findIndex((a) => a.label === l), east: 0, north: 5000 }));
    const out = tools.adjustScenario(actions, origin, moved);
    const north = (uid: string, mode: string, key: string) => {
        const i = actions.findIndex((a) => a.uid === uid && a.mode === mode);
        return (out[i].params![key] as Point)[0] - (actions[i].params![key] as Point)[0];
    };
    assert.ok(Math.abs(north('AIR-1', 'inbound', 'inboundEnd') - KM5) < 1e-9, 'the helicopter goes to the fire');
    assert.equal(north('AIR-1', 'inbound', 'inboundStart'), 0, 'from where it was');
    assert.ok(Math.abs(north('AIR-1', 'orbit', 'orbitCenter') - KM5) < 1e-9, 'and circles it');
    assert.ok(Math.abs(north('ENGINE-4', 'drive', 'driveTo') - KM5) < 1e-9, 'the engine drives to it');
    assert.equal(north('UTILITY-UAS-1', 'orbit', 'orbitCenter'), 0, 'the substation did not move');
});

/** Plays a scenario on a fake clock and gives the longest move any unit made between two looks */
function longestStep(t: { mock: { timers: { enable(o: object): void; tick(ms: number): void; reset(): void } } }, origin: Point, actions: Action[]): number {
    t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_700_000_000_000 });
    let longest = 0;
    try {
        const sim = tools.createSimEngine({
            send: () => {}, findRoute: () => Promise.reject(new Error('no roads in this test')),
            view: { pushComms: () => {}, clearComms: () => {}, scStatus: () => {} },
        });
        sim.loadedScenario = actions;
        sim.play();
        t.mock.timers.tick(10500);
        const was = new Map<string, Point>();
        for (const end = Math.max(...actions.map((a) => a.t)); end > Date.now() - 1_700_000_000_000; t.mock.timers.tick(1000)) {
            for (const u of Object.values(sim.units)) {
                const old = was.get(u.uid);
                if (old) longest = Math.max(longest, Math.hypot(u.lat - old[0], (u.lon - old[1]) * Math.cos(origin[0] * Math.PI / 180)) * M);
                was.set(u.uid, [u.lat, u.lon]);
            }
        }
    } finally { t.mock.timers.reset(); }
    return longest;
}

test('no unit jumps when things have been moved, in any scenario', (t) => {
    const bad: string[] = [];
    for (const id of ids) {
        const { origin, actions } = load(id);
        const before = longestStep(t, origin, actions);
        const items = actions.flatMap((a, item) => (['spawn', 'fault', 'fire', 'flood'].includes(a.action) && !(a.lat === 0 && a.lon === 0) ? [item] : []));
        const starts = actions.flatMap((a, item) => (a.action === 'spawn' && !(a as { alt?: number }).alt ? [{ item, east: 9000, north: 12000, alone: true }] : []));
        const after = Math.max(longestStep(t, origin, tools.adjustScenario(actions, origin, starts)), ...[0, 1].map((odd) => longestStep(t, origin, tools.adjustScenario(actions, origin,
            items.filter((_, n) => n % 2 === odd).map((item) => ({ item, east: 4000, north: -3000 }))))));
        if (after > Math.max(before, 400) + 1) bad.push(`${id}: ${Math.round(before)} m, then ${Math.round(after)} m`);
    }
    assert.deepEqual(bad, []);
});

test('with smoke and fire in one spot, units go to the fire', () => {
    const { origin, actions } = load('windstorm-03');
    const to = (label: string) => {
        const out = tools.adjustScenario(actions, origin, [{ item: actions.findIndex((a) => a.label === label), east: 0, north: 5000 }]);
        const i = actions.findIndex((a) => a.uid === 'AIR-1' && a.mode === 'orbit');
        return (out[i].params!.orbitCenter as Point)[0] - (actions[i].params!.orbitCenter as Point)[0];
    };
    assert.ok(Math.abs(to('BRUSH FIRE') - KM5) < 1e-9, 'the fire was moved');
    assert.equal(to('SMOKE'), 0, 'only the smoke was moved');
});
