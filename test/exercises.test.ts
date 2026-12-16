// Run: node --test test/*.test.ts (Node 24 or later; nothing to install)
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

// The server files import each other as .js, the way CloudTAK's build wants them.
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) {
  return n(s.startsWith('./') && s.endsWith('.js') ? s.slice(0, -3) + '.ts' : s, c); }`)}`);
const { Exercises, LIMITS } = await import('../server/exercises.ts');
const { SCENARIOS, VERSION } = await import('../server/bundle.ts');

const open: InstanceType<typeof Exercises>[] = [];
const make = (opts = {}) => { const x = new Exercises(opts); open.push(x); return x; };
after(() => { for (const x of open) x.close(); });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(check: () => unknown, ms = 15000) {
    for (const end = Date.now() + ms; Date.now() < end; await wait(50)) if (check()) return;
    assert.fail('timed out');
}
const at = { scenario: SCENARIOS[0].id, lat: 10, lon: 20, turn: 0 };

test('a scenario plays at the chosen place, pauses, resumes and stops', async () => {
    const x = make();
    assert.equal(x.start('a', at).status, 'starting');
    await until(() => x.get('a')?.status === 'playing' && x.get('a')!.units.length > 0);
    assert.ok(x.get('a')!.comms.every((m) => m.t <= x.get('a')!.elapsed), 'message times fit the clock');
    for (const u of x.get('a')!.units) assert.ok(Math.abs(u.lat - 10) < 0.5 && Math.abs(u.lon - 20) < 0.5, 'near the chosen place');
    await until(() => x.get('a')!.elapsed > 1000);
    assert.equal(x.command('a', 'pause').status, 'paused');
    await wait(1200);
    const held = x.get('a')!.elapsed;
    await wait(1200);
    assert.equal(x.get('a')!.elapsed, held);
    x.command('a', 'resume');
    await until(() => x.get('a')!.elapsed > held);
    assert.equal(x.get('b'), null, 'someone else does not see it');
    x.stop('a');
    assert.equal(x.get('a'), null);
});

test('the version is the same everywhere', () => {
    for (const p of ['package.json', 'plugin/package.json']) {
        assert.equal((JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')) as { version: string }).version, VERSION, p);
    }
});

test('every scenario starts', async () => {
    for (const s of SCENARIOS) {
        const x = make();
        x.start('a', { ...at, scenario: s.id, turn: 90 });
        await until(() => x.get('a')!.status !== 'starting');
        assert.equal(x.get('a')!.status, 'playing', s.id);
        assert.ok(x.get('a')!.units.length, s.id);
        x.close();
    }
});

test('the timeline has every unit, and nothing after the end', () => {
    for (const s of SCENARIOS) {
        assert.equal(s.timeline.lanes.length, s.units, s.id);
        assert.ok(s.timeline.messages.length, s.id);
        const times = [...s.timeline.lanes.flatMap((l) => [l.from, ...l.orders, ...l.circling.flat()]), ...s.timeline.events.map((e) => e.t), ...s.timeline.messages.map((m) => m.t)];
        assert.ok(times.every((t) => t >= 0 && t <= s.duration), s.id);
    }
});

test('one exercise per person, and a limit for the server', () => {
    const x = make({ source: 'setInterval(() => {}, 1000)' });
    for (let i = 0; i < LIMITS.exercises; i++) x.start(`p${i}`, at);
    assert.throws(() => x.start('p0', at), /already have an exercise/);
    assert.throws(() => x.start('late', at), /already runs/);
    x.stop('p0');
    x.start('late', at);
    assert.throws(() => x.start('p0', { ...at, scenario: 'nope' }), /does not exist/);
});

const CRASHES: [string, string][] = [
    ['an error', 'setTimeout(() => { throw new Error("test crash") }, 100)'],
    ['a failed promise', 'setTimeout(() => { Promise.reject(new Error("test crash")) }, 100)'],
    ['an exit', 'setTimeout(() => process.exit(1), 100)'],
    ['running out of memory', 'const a = []; setInterval(() => { for (let i = 0; i < 200000; i++) a.push({ i, s: "x" + i }) }, 1)'],
];
for (const [name, js] of CRASHES) {
    test(`${name} stops only that exercise`, async () => {
        const good = make(), bad = make({ source: js });
        good.start('a', at);
        bad.start('a', at);
        await until(() => bad.get('a')!.status === 'failed', 60000);
        assert.match(bad.get('a')!.error, /CloudTAK is not affected/);
        await until(() => good.get('a')!.status === 'playing');
        bad.start('a', at);           // and it can be started again
        assert.equal(bad.get('a')!.status, 'starting');
        good.close(); bad.close();
    });
}

test('the memory limit holds under the memory setting CloudTAK itself starts with', async () => {
    assert.match(process.env.NODE_OPTIONS ?? '', /max-old-space-size=6144/, 'run with npm test');
    const x = make({ source: `const v8 = await import('node:v8'); const mb = v8.getHeapStatistics().heap_size_limit / 1048576;
        process.on('message', () => { process.send({ status: mb < 200 ? 'playing' : 'finished' }); });` });
    x.start('a', at);
    await until(() => x.get('a')!.status !== 'starting');
    assert.equal(x.get('a')!.status, 'playing');
});

test('a stuck exercise is ended, and one nobody watches is stopped', async () => {
    const was = { ...LIMITS };
    try {
        LIMITS.silentMs = 300;
        const x = make({ source: 'for (;;) {}', checkMs: 50 });
        x.start('a', at);
        await until(() => x.get('a')!.status === 'failed');
        LIMITS.silentMs = 60000; LIMITS.unwatchedMs = 300;
        x.start('a', at);
        await wait(800);
        assert.equal(x.get('a'), null);
    } finally { Object.assign(LIMITS, was); }
});

test('the clock stays at the end when a scenario is done, and the limits can be changed', async () => {
    const short = SCENARIOS.find((s) => s.id === 'windstorm-03')!;
    const actions = short.actions;
    short.actions = JSON.stringify((JSON.parse(actions) as Array<{ t: number }>).filter((a) => a.t < 12_000));
    try {
        const x = make();
        x.start('e', { scenario: short.id, lat: 40, lon: -100, turn: 0 });
        assert.deepEqual(x.setLimits('e', { distance: 900, height: 50 }).limits, { distance: 900, height: 50 });
        for (let i = 0; i < 80 && x.get('e')?.status !== 'finished'; i++) await new Promise((r) => setTimeout(r, 250));
        await new Promise((r) => setTimeout(r, 1500));
        const e = x.get('e')!;
        assert.equal(e.status, 'finished');
        assert.ok(e.elapsed > 9000, String(e.elapsed));
        assert.throws(() => x.setLimits('nobody', { distance: 1, height: 1 }), /no exercise/);
    } finally { short.actions = actions; }
});
