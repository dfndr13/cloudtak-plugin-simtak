// Aircraft too close together, and the planned heights.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
type Flying = { uid: string; callsign: string; lat: number; lon: number; alt: number; air: boolean };
type Conflict = { names: string[]; now: boolean; from: number; to: number; distance: number; height: number; closest: number };
const tools = globalThis as unknown as {
    createSpacing(l?: object): { check(t: number, u: Flying[]): Conflict[]; setLimits(l: object): void };
    createSimEngine(h: object): { units: Record<string, { callsign: string; alt: number }>; loadedScenario: object[]; play(): void; playbackClockNow(): number };
};
(0, eval)(read('engine/engine.js'));
(0, eval)(read('engine/spacing.js'));
const { SCENARIOS } = await import('../server/bundle.ts');
const FT = 1 / 3.28084 / 111320;
const at = (uid: string, north: number, alt: number, air = true): Flying => ({ uid, callsign: uid, lat: 40 + north * FT, lon: -100, alt, air });

test('too close only when near both sideways and in height', () => {
    const s = tools.createSpacing();
    assert.equal(s.check(0, [at('A', 0, 400), at('B', 400, 520)]).length, 0, 'enough height');
    assert.equal(s.check(1, [at('A', 0, 400), at('B', 600, 400)]).length, 0, 'enough distance');
    const [c] = s.check(2, [at('A', 0, 400), at('B', 300, 450)]);
    assert.deepEqual([c.names, c.now, c.distance, c.height], [['A', 'B'], true, 300, 50]);
});

test('the ground does not count', () => {
    assert.equal(tools.createSpacing().check(0, [at('A', 0, 0), at('B', 10, 50), at('C', 10, 50, false)]).length, 0);
});

test('one that comes and goes is one conflict, a later one is another, and the limits can change', () => {
    const s = tools.createSpacing();
    const near = [at('A', 0, 400), at('B', 200, 400)], far = [at('A', 0, 400), at('B', 2000, 400)];
    s.check(0, near); s.check(1000, far); s.check(2000, near);
    assert.deepEqual(s.check(3000, far).map((c) => [c.from, c.to, c.now]), [[0, 2000, false]]);
    assert.equal(s.check(60_000, near).length, 2);
    s.setLimits({ distance: 100, height: 100 });
    assert.ok(!s.check(61_000, near).some((c) => c.now));
    assert.equal(tools.createSpacing().check(0, [{ ...at('A', 0, 400), lon: 179.9999 }, { ...at('B', 0, 400), lon: -179.9999 }]).length, 1, 'across the date line');
});

test('no aircraft is sent anywhere without a height', () => {
    const bad: string[] = [];
    for (const s of SCENARIOS) {
        const actions = JSON.parse(s.actions) as Array<{ t: number; action: string; uid?: string; mode?: string }>;
        for (const l of s.timeline.lanes.filter((x) => x.air)) {
            const uid = (actions as Array<{ callsign?: string; uid?: string; action: string }>).find((a) => a.action === 'spawn' && a.callsign === l.label)!.uid;
            for (const o of actions.filter((a) => a.uid === uid && a.action === 'mode' && a.mode !== 'manual')) {
                // It may climb a little later, to stay clear of one that takes off beside it
                if (!l.heights.some((h, i) => h[1] > 0 && h[0] >= o.t - 1 && (i === 0 || h[0] > o.t)) || !l.heights.some((h, i) => i && h[1] > 0 && l.heights[i - 1][0] <= o.t + 15_000)) bad.push(`${s.id} ${l.label} at ${o.t / 1000}s`);
            }
        }
    }
    assert.deepEqual(bad, []);
});

test('the planned heights are the ones flown, in every scenario', (t) => {
    const bad: string[] = [];
    for (const s of SCENARIOS) {
        t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 1_700_000_000_000 });
        try {
            const sim = tools.createSimEngine({ send: () => {}, findRoute: () => Promise.reject(new Error('no roads')), view: { pushComms: () => {}, clearComms: () => {}, scStatus: () => {} } });
            sim.loadedScenario = JSON.parse(s.actions) as object[];
            sim.play();
            let before = 0;
            for (let steps = 0; steps <= s.duration / 5000; steps++) {
                for (let i = 0; i < 50; i++) t.mock.timers.tick(100);    // bigger steps delay timers started in between
                const now = sim.playbackClockNow();
                if (now >= s.duration || now < before) break;        // it goes back when the scenario is done
                before = now;
                for (const u of Object.values(sim.units)) {
                    const plan = s.timeline.lanes.find((l) => l.label === u.callsign)!.heights;
                    const i = plan.findIndex((p) => p[0] >= now), a = plan[Math.max(0, i - 1)], b = plan[Math.max(0, i)];
                    const alt = b[0] === a[0] ? b[1] : a[1] + (b[1] - a[1]) * (now - a[0]) / (b[0] - a[0]);
                    if (Math.abs(alt - u.alt) > 40)         // the engine climbs 33 ft at a time
                         bad.push(`${s.id} ${u.callsign} ${Math.round(now / 1000)}s plan ${Math.round(alt)} flown ${Math.round(u.alt)}`);
                }
            }
        } finally { t.mock.timers.reset(); }
    }
    assert.deepEqual(bad.slice(0, 12), []);
});
