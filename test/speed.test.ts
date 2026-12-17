import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) {
  return n(s.startsWith('./') && s.endsWith('.js') ? s.slice(0, -3) + '.ts' : s, c); }`)}`);
const { Exercises } = await import('../server/exercises.ts');
const { SCENARIOS, TYPES } = await import('../server/bundle.ts');
const { applyEdits, timelineOf, unitPlans } = await import('../server/timeline.ts');

type Clock = { now(): number; run(): void; setTimeout(f: () => void, ms: number): number; setInterval(f: () => void, ms: number): number; clearTimeout(id: number): void; setSpeed(n: number): void };
(0, eval)(readFileSync(new URL('../engine/clock.js', import.meta.url), 'utf8'));
const createClock = (globalThis as unknown as { createClock(real: object): Clock }).createClock;

const x = new Exercises();
after(() => { x.close(); });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(check: () => unknown, ms = 20000) {
    for (const end = Date.now() + ms; Date.now() < end; await wait(50)) if (check()) return;
    assert.fail('timed out');
}

test('a faster clock runs everything in the same order, at the same times', () => {
    const play = (speed: number, step: number) => {
        let real = 1000;
        const c = createClock({ now: () => real, setTimeout: () => 0, clearTimeout() {} });
        c.setSpeed(speed);
        const log: string[] = [];
        const t0 = c.now();
        c.setInterval(() => { log.push(`tick ${c.now() - t0}`); }, 2500);
        c.setTimeout(() => { log.push(`once ${c.now() - t0}`); c.setTimeout(() => { log.push(`then ${c.now() - t0}`); }, 700); }, 6000);
        const gone = c.setTimeout(() => { log.push('no'); }, 4000);
        c.clearTimeout(gone);
        while (c.now() - t0 < 20000) { real += step; c.run(); }
        return log.filter((l) => Number(l.split(' ')[1]) <= 20000);
    };
    const normal = play(1, 10);
    assert.deepEqual(normal.slice(0, 5), ['tick 2500', 'tick 5000', 'once 6000', 'then 6700', 'tick 7500']);
    assert.deepEqual(play(10, 10), normal);
    assert.deepEqual(play(10, 900), normal);
});

test('an exercise plays 10 times as fast, and a unit is in the same place at the same time', async () => {
    const at = { scenario: 'flood-01', lat: 10, lon: 20, turn: 0 };
    x.start('slow', at); x.start('fast', at);
    await until(() => x.get('slow')!.units.length && x.get('fast')!.units.length);
    assert.equal(x.setSpeed('fast', 10).speed, 10);
    const t0 = Date.now(), e0 = x.get('fast')!.elapsed;
    await wait(3000);
    const ran = x.get('fast')!.elapsed - e0, rate = ran / (Date.now() - t0);
    assert.ok(rate > 7 && rate < 12, String(rate));
    x.command('fast', 'pause');
    await wait(600);
    const held = x.get('fast')!.elapsed;
    await wait(700);
    assert.equal(x.get('fast')!.elapsed, held, 'pause holds');
    x.setSpeed('slow', 10);
    await until(() => x.get('slow')!.elapsed >= held - 400);
    x.command('slow', 'pause');
    await wait(600);
    const gap = Math.abs(x.get('slow')!.elapsed - held) / 1000;
    x.get('fast')!.units.forEach((u, i) => {
        const v = x.get('slow')!.units[i];
        const metres = Math.hypot(u.lat - v.lat, (u.lon - v.lon) * Math.cos(u.lat * Math.PI / 180)) * 111320;
        assert.ok(metres <= Math.max(u.speed, v.speed, 1) * (gap + 2.6) + 5, `${u.callsign} is ${String(metres)} m off`);
    });
    x.stop('slow'); x.stop('fast');
});

test('a unit presses its emergency button and lets it go', async () => {
    x.start('a', { scenario: 'flood-01', lat: 10, lon: 20, turn: 0 });
    await until(() => x.get('a')!.status === 'playing' && x.get('a')!.elapsed > 3000);
    const u = x.get('a')!.units[0];
    assert.equal(x.alert('a', u.uid, '911').units[0].alert, '911');
    await until(() => x.get('a')!.alerts.length === 1);
    assert.equal(x.get('a')!.units[0].alert, '911');
    assert.ok(x.get('a')!.comms.some((m) => m.kind === 'alert' && m.from === u.callsign));
    x.alert('a', u.uid, 'contact');
    await until(() => x.get('a')!.alerts.length === 2);
    x.alert('a', u.uid, null);
    await until(() => x.get('a')!.alerts.every((a) => !a.now));
    assert.deepEqual(x.get('a')!.alerts.map((a) => a.kind), ['911', 'contact']);
    assert.equal(x.get('a')!.units[0].alert, '');
    assert.throws(() => x.alert('a', 'nobody', '911'), /not on the map/);
    assert.throws(() => x.alert('z', u.uid, '911'), /no exercise/);
    x.stop('a');
});

test('alerts can be planned, and go off in the exercise', async () => {
    const s = SCENARIOS[0], actions = JSON.parse(s.actions);
    const plan = unitPlans(actions)[0];
    assert.deepEqual(plan.alerts, []);
    const edit = { item: plan.item, callsign: plan.callsign, type: plan.type, heights: plan.heights.map((h) => h[1]) };
    const first = plan.heights[0][0];
    const alerts = [{ kind: 'bell', from: first + 60000, to: null }, { kind: '911', from: first + 20000, to: first + 40000 }];
    const out = applyEdits(actions, [{ ...edit, alerts }], TYPES);
    assert.deepEqual(unitPlans(out)[0].alerts, [alerts[1], alerts[0]]);
    assert.deepEqual(timelineOf(out, TYPES, 1).lanes[0].alerts, [[first + 20000, first + 40000], [first + 60000, s.duration]]);
    assert.deepEqual(unitPlans(applyEdits(out, [{ ...edit, alerts: [] }], TYPES))[0].alerts, [], 'taken away again');
    assert.deepEqual(unitPlans(applyEdits(out, [edit], TYPES))[0].alerts.length, 2, 'left alone');
    const bad = (a: object[]) => () => applyEdits(actions, [{ ...edit, alerts: a as never }], TYPES);
    assert.throws(bad([{ kind: '911', from: s.duration + 1, to: null }]), /not between/);
    assert.throws(bad([{ kind: '911', from: first + 5000, to: first + 4000 }]), /not between/);
    assert.throws(bad([{ kind: '911', from: first + 5000, to: null }, { kind: '911', from: first + 9000, to: null }]), /same time/);

    x.start('p', { scenario: s.id, lat: 10, lon: 20, turn: 0, edits: [{ ...edit, alerts }] });
    x.setSpeed('p', 10);
    await until(() => x.get('p')!.alerts.length === 2);
    const [a, b] = x.get('p')!.alerts;
    assert.ok(Math.abs(a.from - first - 20000) <= 1100 && Math.abs(a.to - first - 40000) <= 1100, JSON.stringify(a));
    assert.ok(b.now && b.kind === 'bell');
    x.stop('p');
});
