import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) {
  return n(s.startsWith('./') && s.endsWith('.js') ? s.slice(0, -3) + '.ts' : s, c); }`)}`);
const { Exercises, LIMITS } = await import('../server/exercises.ts');
const { SCENARIOS } = await import('../server/bundle.ts');

const open: InstanceType<typeof Exercises>[] = [];
const make = (opts = {}) => { const x = new Exercises(opts); open.push(x); return x; };
after(() => { for (const x of open) x.close(); });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(check: () => unknown, ms = 20000) {
    for (const end = Date.now() + ms; Date.now() < end; await wait(25)) if (check()) return;
    assert.fail('timed out');
}
const at = { scenario: SCENARIOS[0].id, lat: 10, lon: 20, turn: 0 };
const channel = { channel: 'Training', send: async () => {}, allowed: async () => true };
LIMITS.againMs = 1500;
/** To just before its end */
const nearEnd = (x: InstanceType<typeof Exercises>, who: string) => x.jump(who, x.get(who)!.duration - 1000);

test('a loop starts again when it ends, keeps its speed, and stops for good', async () => {
    const x = make(), first = x.start('a', { ...at, loop: true });
    await until(() => x.get('a')!.status === 'playing');
    x.setSpeed('a', 5);
    await nearEnd(x, 'a');
    await until(() => x.get('a')!.status === 'finished');
    assert.ok(x.get('a')!.startsIn! > 0 && x.get('a')!.startsIn! <= 1500, 'says when it starts again');
    await until(() => x.get('a')!.round === 2 && x.get('a')!.status === 'playing');
    const again = x.get('a')!;
    assert.equal(again.id, first.id);
    assert.equal(again.speed, 5);
    assert.equal(again.startsIn, null);
    assert.ok(again.elapsed < 30_000 && again.units.length, 'from the start');
    await nearEnd(x, 'a');
    await until(() => x.get('a')!.startsIn !== null);
    x.stop('a');
    await wait(2000);
    assert.equal(x.get('a'), null, 'stopped while it waits to start again');
});

test('a loop can be switched off and on, also at the end', async () => {
    const x = make();
    x.start('a', at);
    await until(() => x.get('a')!.status === 'playing');
    assert.equal(x.get('a')!.loop, false);
    x.setLoop('a', true);
    await nearEnd(x, 'a');
    await until(() => x.get('a')!.startsIn !== null);
    assert.equal(x.setLoop('a', false).startsIn, null);
    await wait(2000);
    assert.deepEqual([x.get('a')!.status, x.get('a')!.round], ['finished', 1]);
    assert.ok(x.setLoop('a', true).startsIn !== null);
    // Going back by hand while it waits is one start, not two
    await x.jump('a', 5000);
    await wait(2000);
    assert.equal(x.get('a')!.round, 1);
    assert.equal(x.get('a')!.status, 'playing');
});

test('it starts at its time, also when nobody looks', async () => {
    const x = make({ checkMs: 100 }), s = x.start('a', { ...at, wait: 1500 });
    assert.equal(s.status, 'waiting');
    assert.ok(s.startsIn! > 1000 && s.startsIn! <= 1500);
    assert.ok(x.timeline('a')!.lanes.length);
    assert.throws(() => x.start('a', at), /already have an exercise/);
    await assert.rejects(x.jump('a', 5000), /not started yet/);
    x.setSpeed('a', 2);
    const was = LIMITS.unwatchedMs;
    LIMITS.unwatchedMs = 800;
    try { await wait(1900); } finally { LIMITS.unwatchedMs = was; }
    await until(() => x.get('a')!.status === 'playing');
    assert.deepEqual([x.get('a')!.id, x.get('a')!.speed, x.get('a')!.startsIn], [s.id, 2, null]);
});

test('it can start now, or be called off', async () => {
    const x = make();
    x.start('a', { ...at, wait: 1000 });
    x.command('a', 'start');
    await until(() => x.get('a')!.status === 'playing');
    await wait(1200);
    assert.ok(x.get('a')!.elapsed > 1000, 'its old time does not start it over');
    x.start('b', { ...at, wait: 500 });
    x.stop('b');
    await wait(800);
    assert.equal(x.get('b'), null);
});

test('those that wait take no place, and start when there is room', async () => {
    const x = make();
    x.start('late', { ...at, wait: 300 });
    for (let i = 0; i < LIMITS.exercises; i++) x.start(`p${String(i)}`, at);
    await wait(700);
    assert.equal(x.get('late')!.status, 'waiting');
    assert.throws(() => x.command('late', 'start'), /already runs/);
    x.stop('p0');
    await until(() => x.get('late')!.status === 'playing');
});

test('nothing goes to a channel by itself', async () => {
    const x = make();
    for (const opts of [{ loop: true }, { wait: 5000 }]) assert.throws(() => x.start('a', { ...at, ...opts }, channel), /only for an exercise that only you see/);
    assert.equal(x.get('a'), null);
    x.start('a', at, channel);
    await until(() => x.get('a')!.status === 'playing');
    assert.throws(() => x.setLoop('a', true), /only you see can loop/);
});
