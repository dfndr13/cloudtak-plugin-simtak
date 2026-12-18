import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) {
  return n(s.startsWith('./') && s.endsWith('.js') ? s.slice(0, -3) + '.ts' : s, c); }`)}`);
const { Live, isTraining, REPEAT_MS } = await import('../server/live.ts');
const { Ground, seaLevel, UNKNOWN } = await import('../server/ground.ts');
const { Exercises } = await import('../server/exercises.ts');
type Feature = import('../server/live.ts').Feature;
type State = import('../server/exercises.ts').ExerciseState;

const ground = { hae: (_lat: number, _lon: number, feet = 0) => 100 + feet * 0.3048, ready: async () => {} };
const settle = () => new Promise((r) => setTimeout(r, 5));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const unit = (uid: string, more = {}) => ({ uid, callsign: uid, type: 'helicopter', label: 'Helicopter', cot: 'a-f-A-M-H', lat: 10, lon: 20, alt: 500, air: true, moving: true, course: 90, speed: 40, link: null, ...more });
const fire = { id: 'area-1', kind: 'fire', label: 'Grass fire', lat: 10, lon: 20, color: '#ff7a38', ring: [[10, 20], [10.1, 20], [10.1, 20.1]] };
const ex = (more = {}) => ({ status: 'playing', jumping: null, lat: 10, lon: 20, units: [], hazards: [], lines: [], ...more }) as unknown as State;

function setup(more = {}) {
    const shown: Feature[] = [], removed: string[] = [];
    const at = { now: 1_000_000, fail: false, allowed: true };
    const live = new Live({
        exercise: 'x1', channel: 'Simulation', ground, now: () => at.now, wait: async () => {}, allowed: async () => at.allowed,
        send: async (show, remove) => { if (at.fail) throw new Error('down'); shown.push(...show); removed.push(...remove); }, ...more,
    });
    return { live, shown, removed, at, go: async (s: State) => { live.update(s); await settle(); } };
}

test('only channels that say they are for training', () => {
    for (const name of ['Simulation', 'SimTAK', 'County Training', 'EXERCISE 1']) assert.ok(isTraining(name), name);
    for (const name of ['Law Enforcement', 'Fire', 'Simon', 'EMS']) assert.ok(!isTraining(name), name);
});

test('everything says it is an exercise and has an id of its own', async () => {
    const { shown, go } = setup();
    await go(ex({ units: [unit('HELO-1')], hazards: [fire] }));
    assert.deepEqual(shown.map((f) => f.id), ['SimTAK-x1-HELO-1', 'SimTAK-x1-area-1', 'SimTAK-x1-area-1-area']);
    for (const f of shown) {
        assert.match(String(f.properties.callsign), /^EX /);
        assert.match(String(f.properties.remarks), /^EXERCISE, not real/);
        assert.equal(Date.parse(String(f.properties.stale)) - Date.parse(String(f.properties.time)), 120_000);
    }
    assert.equal(shown[0].properties.type, 'a-f-A-M-H');
    assert.deepEqual(shown[0].geometry.coordinates, [20, 10, 100 + 500 * 0.3048]);
    assert.deepEqual((shown[2].geometry.coordinates as number[][][])[0][0], [20, 10]);
});

test('sends what changed, not too often, and repeats what stays the same', async () => {
    const { shown, at, go } = setup();
    await go(ex({ units: [unit('A')] }));
    at.now += 500;
    await go(ex({ units: [unit('A', { lat: 10.01 })] }));
    assert.equal(shown.length, 1);
    at.now += 2000;
    await go(ex({ units: [unit('A', { lat: 10.02 })] }));
    assert.equal(shown.length, 2);
    at.now += 5000;
    await go(ex({ units: [unit('A', { lat: 10.02 })] }));
    assert.equal(shown.length, 2);
    at.now += REPEAT_MS;
    await go(ex({ status: 'paused', units: [unit('A', { lat: 10.02 })] }));
    assert.equal(shown.length, 3);
});

test('what leaves is deleted; what is out of contact just goes quiet', async () => {
    const { live, shown, removed, at, go } = setup();
    await go(ex({ units: [unit('A'), unit('B')] }));
    at.now += 60_000;
    await go(ex({ units: [unit('B', { link: { behavior: 'silent', phase: 'silent', drone: true } })] }));
    assert.deepEqual(removed, ['SimTAK-x1-A']);
    assert.equal(shown.length, 2);
    await live.end();
    assert.deepEqual(removed, ['SimTAK-x1-A', 'SimTAK-x1-B']);
});

test('nothing is sent or deleted while it starts or jumps', async () => {
    const { shown, removed, go } = setup();
    await go(ex({ units: [unit('A')] }));
    await go(ex({ status: 'starting' }));
    await go(ex({ jumping: 5000 }));
    assert.equal(shown.length, 1);
    assert.deepEqual(removed, []);
});

test('a lost connection is told, tried again, and cleared at the end', async () => {
    const { live, shown, removed, at, go } = setup();
    at.fail = true;
    await go(ex({ units: [unit('A')] }));
    assert.match(live.state.error, /Not reaching TAK/);
    at.fail = false;
    await go(ex({ units: [unit('A')] }));
    assert.equal(shown.length, 0);
    at.now += 5000;
    await go(ex({ units: [unit('A')] }));
    assert.equal(shown.length, 1);
    assert.equal(live.state.error, '');
    at.fail = true;
    setTimeout(() => { at.fail = false; }, 0);
    await live.end();
    assert.ok(removed.length <= 1);
    await go(ex({ units: [unit('C')] }));
    assert.equal(shown.length, 1, 'nothing after the end');
});

test('deleting is tried again', async () => {
    let tries = 0;
    const { live, at, go } = setup({ send: async (_: Feature[], remove: string[]) => { if (remove.length && ++tries < 3) throw new Error('down'); } });
    await go(ex({ units: [unit('A')] }));
    at.now += 1;
    await live.end();
    assert.equal(tries, 3);
});

test('a connection that hangs does not stop the clearing up', async () => {
    let hang = true;
    const cleared: string[] = [];
    const { live, go } = setup({ answerMs: 20, send: async (_: Feature[], remove: string[]) => { if (hang) { hang = false; await new Promise(() => {}); } cleared.push(...remove); } });
    await go(ex({ units: [unit('A')] }));
    await live.end();
    assert.deepEqual(cleared, ['SimTAK-x1-A']);
});

test('stops sending when the person leaves the channel', async () => {
    const { live, shown, at, go } = setup();
    await go(ex({ units: [unit('A')] }));
    at.now += 61_000;
    at.allowed = false;
    await go(ex({ units: [unit('A', { lat: 11 })] }));
    assert.equal(shown.length, 1);
    assert.match(live.state.error, /not in Simulation/);
    at.now += 5000;
    at.allowed = true;
    await go(ex({ units: [unit('A', { lat: 11 })] }));
    assert.equal(shown.length, 2);
    assert.equal(live.state.error, '');
});

test('heights: ground and sea level, and a neighbour while waiting', async () => {
    assert.ok(Math.abs(seaLevel(0, 78) + 102) < 6, String(seaLevel(0, 78)));
    assert.ok(Math.abs(seaLevel(39, -98) + 29) < 4, String(seaLevel(39, -98)));
    assert.ok(Number.isFinite(seaLevel(90, 180)) && Number.isFinite(seaLevel(-90, -180)));
    let asked = 0;
    const g = new Ground('http://heights', async () => { asked++; return { ok: true, status: 200, json: async () => ({ elevation: [400] }) }; });
    await g.ready(39, -98);
    assert.ok(Math.abs(g.hae(39, -98, 1000) - (400 + seaLevel(39, -98) + 304.8)) < 0.1);
    assert.ok(g.hae(39.02, -98) > 300);
    assert.equal(asked, 2);
    const broken = new Ground('http://heights', async () => { throw new Error('no network'); });
    await broken.ready(39, -98);
    assert.equal(broken.hae(39, -98, 500), UNKNOWN);
});

const x = new Exercises({ ground });
after(() => { x.close(); });
test('a real exercise: sent to the channel, kept when going back, cleared on stop; a dry run sends nothing', async () => {
    const onMap = new Set<string>();
    const places = new Map<string, Set<string>>(), last = new Map<string, string>();
    let sent = 0;
    const to = { channel: 'Simulation', allowed: async () => true, send: async (show: Feature[], remove: string[]) => { sent += show.length; show.forEach((f) => { onMap.add(f.id); if (f.geometry.type === 'Point') { const at = f.geometry.coordinates.slice(0, 2).join(); last.set(f.id, at); places.set(f.id, (places.get(f.id) ?? new Set()).add(at)); } }); remove.forEach((id) => onMap.delete(id)); } };
    const at = { scenario: 'flood-04', lat: 10, lon: 20, turn: 0 };
    assert.equal(x.start('dry', at).live, null);
    const state = x.start('trainer', at, to);
    assert.equal(state.live?.channel, 'Simulation');
    for (let i = 0; i < 200 && !(onMap.size && x.get('trainer')!.units.length); i++) await wait(50);
    assert.ok(onMap.size);
    const id = x.get('trainer')!.id;
    await x.jump('trainer', 60_000);
    await wait(1200);
    await x.jump('trainer', 20_000);
    await wait(1200);
    const now = x.get('trainer')!;
    assert.equal(now.id, id);
    // Those that move arrive at their new places
    x.setSpeed('trainer', 10);
    await wait(9000);
    assert.ok([...places.values()].some((p) => p.size >= 3), 'nothing moved');
    x.command('trainer', 'pause');
    await wait(2600);
    for (const u of x.get('trainer')!.units) if (!u.link) assert.equal(last.get(`SimTAK-${id}-${u.uid}`), `${u.lon},${u.lat}`, u.callsign);
    const expected = new Set(x.get('trainer')!.units.map((u) => `SimTAK-${id}-${u.uid}`));
    for (const thing of onMap) if (!thing.includes('-area-') && !thing.includes('-point-')) assert.ok(expected.has(thing), thing);
    assert.ok(sent > 0 && x.get('trainer')!.live!.sent === sent);
    x.stop('trainer');
    await wait(100);
    assert.equal(onMap.size, 0);
});
