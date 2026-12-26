import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { register } from 'node:module';
import type { AddressInfo } from 'node:net';

register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) {
  return n(s.startsWith('./') && s.endsWith('.js') ? s.slice(0, -3) + '.ts' : s, c); }`)}`);
const { Exercises } = await import('../server/exercises.ts');
const { Staging } = await import('../server/staging.ts');
const { SCENARIOS, TYPES } = await import('../server/bundle.ts');
const { asOwn, chosen, detail, ownScenario } = await import('../server/own.ts');
import type { Own } from '../server/own.ts';

const x = new Exercises();
after(() => { x.close(); });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(check: () => unknown, ms = 30000) {
    for (const end = Date.now() + ms; Date.now() < end; await wait(50)) if (check()) return;
    assert.fail('timed out');
}
const metres = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180)) * 111320;
const mine = (): Own => ({
    title: 'My exercise', duration: 300_000, lines: [],
    units: [
        { callsign: 'AIR 1', type: 'helicopter', side: 'friend', lat: 40, lon: -100, alt: 0, t: 0, alerts: [{ kind: '911', from: 60_000, to: 90_000 }], orders: [
            { t: 5000, do: 'height', alt: 500 }, { t: 5000, do: 'go', lat: 40.02, lon: -100, speed: 60 }, { t: 60_000, do: 'circle', lat: 40.02, lon: -100, radius: 600 }, { t: 150_000, do: 'search', lat: 40.01, lon: -100.01, radius: 500 }, { t: 280_000, do: 'leave' }] },
        { callsign: 'ENGINE 1', type: 'fire_engine', side: 'friend', lat: 40.01, lon: -100.02, alt: 0, t: 20_000, alerts: [], orders: [{ t: 30_000, do: 'drive', lat: 40.012, lon: -100.02, straight: true }] },
    ],
    areas: [
        { id: 'f', kind: 'fire', label: 'Brush fire', lat: 40.02, lon: -100, t: 10_000, until: null, radius: 30, grown: 300, growMs: 60_000, urgent: false },
        { id: 'i', kind: 'incident', label: 'Crash', lat: 40.012, lon: -100.02, t: 15_000, until: 100_000, radius: 0, grown: 0, growMs: 1, urgent: true },
    ],
    messages: [{ t: 12_000, from: 'DISPATCH', text: 'Smoke reported.', urgent: false }],
});

test('a copy of every ready-made scenario is the same scenario', () => {
    for (const s of SCENARIOS) {
        const own = JSON.parse(JSON.stringify(asOwn(chosen({ scenario: s.id })!, { lat: 40, lon: -100, turn: 0, moves: [], edits: [] }))) as Own;
        const copy = ownScenario(own), d = detail(copy);
        assert.equal(copy.duration, s.duration, s.id);
        const spots = (p: typeof d.preview, east: number, north: number) => p.map((i) => [i.kind, i.label, Math.round((i.east - east) / 100), Math.round((i.north - north) / 100), i.radius]).sort();
        const a = s.preview[0], b = d.preview.find((i) => i.kind === a.kind && i.label === a.label)!;
        assert.equal(d.preview.length, s.preview.length, s.id);
        const was = spots(s.preview, a.east, a.north), now = spots(d.preview, b.east, b.north);
        was.forEach((w, i) => { w.forEach((v, k) => { assert.ok(typeof v === 'number' ? Math.abs(v - Number(now[i][k])) <= 1 : v === now[i][k], `${s.id} ${String(w)} / ${String(now[i])}`); }); });
        const order = (t: typeof d.timeline) => ({ ...t, lanes: t.lanes.map((l) => ({ ...l, from: 0, heights: l.heights.map((h) => h[1]), orders: l.orders.length, circling: l.circling.length })) });
        assert.deepEqual(order(d.timeline), order(s.timeline), s.id);
        // Copying the copy changes nothing any more
        const again = JSON.parse(JSON.stringify(asOwn(copy, { lat: copy.origin[0], lon: copy.origin[1], turn: 0, moves: [], edits: [] }))) as Own;
        assert.equal(again.units.length, own.units.length);
        assert.deepEqual(again.messages, own.messages);
    }
});

test('a copy keeps what was moved, turned and renamed', () => {
    const s = chosen({ scenario: 'flood-01' })!, d = detail(s), u = d.units[0];
    const own = asOwn(s, { lat: 45, lon: 7, turn: 0, moves: [{ item: u.item, east: 500, north: -200 }], edits: [{ item: u.item, callsign: 'EAGLE 9', type: u.type, heights: u.heights.map((h) => h[1]) }] });
    const before = asOwn(s, { lat: 45, lon: 7, turn: 0, moves: [], edits: [] });
    assert.equal(own.units[0].callsign, 'EAGLE 9');
    assert.ok(Math.abs(metres(own.units[0], before.units[0]) - Math.hypot(500, 200)) < 3);
});

test('scenes: kept by a copy, renamed with their units, and checked', () => {
    const s = chosen({ scenario: 'flood-08' })!, d = detail(s), u = d.units.find((x) => x.callsign === 'Utility UAS 1')!;
    assert.equal(d.timeline.scenes.length, 3);
    const own = asOwn(s, { lat: 45, lon: 7, turn: 90, moves: [], edits: [{ item: u.item, callsign: 'SPARROW 2', type: u.type, heights: u.heights.map((h) => h[1]) }] });
    const lost = own.scenes![1], at = Number(/^U(\d+)$/.exec(lost.focus[0])?.[1]) - 1;
    assert.equal(own.units[at].callsign, 'SPARROW 2');
    assert.ok(own.areas.some((a) => a.id === lost.focus[1]));
    assert.match(lost.note, /^SPARROW 2 loses/);
    // What a scene looks at is on the map when it plays, under the same name
    const played = ownScenario(own), known = new Set(played.actions.flatMap((a) => [a.uid, a.id]));
    for (const c of played.scenes) for (const f of c.focus) assert.ok(known.has(f), f);
    // Without scenes, as saved before there were any
    assert.deepEqual(detail(ownScenario(mine())).timeline.scenes, []);
    const bad = (scenes: Own['scenes']) => () => ownScenario({ ...mine(), scenes });
    const one = { t: 0, title: 'A', note: '', focus: [] };
    assert.throws(bad([{ ...one, title: ' ' }]), /needs a title/);
    assert.throws(bad([one, { ...one, title: 'B' }]), /same time/);
    assert.throws(bad([{ ...one, t: 400_000 }]), /after the end/);
});

test('scenes are never part of what the exercise plays', () => {
    for (const s of SCENARIOS) assert.ok(!s.actions.includes('"scene'), s.id);
});

test('every scene finds what it looks at while it plays', async () => {
    for (const s of SCENARIOS.filter((c) => c.scenes.length)) {
        const u = detail(chosen({ scenario: s.id })!).units[0];
        x.start('sc', { scenario: s.id, lat: 40, lon: -100, turn: 0, edits: [{ item: u.item, callsign: 'EAGLE 9', type: u.type, heights: u.heights.map((h) => h[1]) }] });
        await until(() => x.get('sc')!.units.length);
        for (const c of x.timeline('sc')!.scenes) {
            await x.jump('sc', c.t + 1500);
            const now = x.get('sc')!, there = new Set([...now.units.map((n) => n.callsign), ...now.hazards.map((h) => h.id.replace(/^(area|point)-/, ''))]);
            for (const f of c.focus) assert.ok(there.has(f), `${s.id} "${c.title}": ${f}`);
        }
        x.stop('sc');
    }
});

test('a unit goes back and forth, and a copy still does', async () => {
    const o = mine();
    o.units = [{ callsign: 'WALKER', type: 'person', side: 'friend', lat: 40, lon: -100, alt: 0, t: 0, alerts: [], orders: [{ t: 0, do: 'patrol', lat: 40.001, lon: -100, speed: 10 }] }];
    o.areas = [];
    const copy = asOwn(ownScenario(o), { lat: 40, lon: -100, turn: 0, moves: [], edits: [] });
    assert.equal(copy.units[0].orders[0].do, 'patrol');
    x.start('walk', { own: copy, lat: 40, lon: -100, turn: 0 });
    x.setSpeed('walk', 10);
    const far: number[] = [];
    await until(() => { const u = x.get('walk')!.units[0]; if (u) far.push(metres(u, { lat: 40, lon: -100 })); return x.get('walk')!.elapsed > 55_000; });
    const out = far.findIndex((d) => d > 70), back = far.findIndex((d, i) => i > out && d < 45), again = far.findIndex((d, i) => i > back && d > 70);
    assert.ok(out >= 0 && back > out && again > back && Math.max(...far) < 113, far.map(Math.round).join(' '));
    x.stop('walk');
});

test('Bethlehem: everyone is where the story says', async () => {
    const place = SCENARIOS.find((s) => s.id === 'xmas-01')!.place!;
    x.start('xmas', { scenario: 'xmas-01', lat: place.lat, lon: place.lon, turn: 0 });
    await until(() => x.get('xmas')!.units.length);
    const plan = chosen({ scenario: 'xmas-01' })!.actions, spot = (label: string, n = 0) => { const a = plan.filter((p) => p.label === label)[n]; return { lat: a.lat!, lon: a.lon! }; };
    const near = async (t: number, who: string[], label: string, within: number, n = 0) => {
        await x.jump('xmas', t * 1000);
        for (const name of who) {
            const u = x.get('xmas')!.units.find((v) => v.callsign === name)!, d = metres(u, spot(label, n));
            assert.ok(d < within, `${name} is ${String(Math.round(d))} m from ${label} at ${String(t)} s`);
        }
    };
    const riders = ['Wise man 1', 'Wise man 2', 'Wise man 3'];
    await near(209, ['Mary and Joseph', 'The donkey'], 'THE INN', 60);
    await near(306, ['Mary and Joseph', 'The donkey'], 'THE STABLE', 40);
    await near(440, ['Shepherds'], 'A GREAT LIGHT', 330);
    await near(668, ['Shepherds', 'Mary and Joseph'], 'THE STABLE', 40);
    await near(838, riders, "HEROD'S COURT, JERUSALEM (drawn closer than it is)", 120);
    await near(1088, riders, 'THE MANGER', 60);
    await near(1386, ['Mary and Joseph', 'The donkey'], 'ROAD TO EGYPT', 60);
    x.stop('xmas');
});

test('an own scenario plays: units fly, drive, press their button and leave', async () => {
    x.start('me', { own: mine(), lat: 40.01, lon: -100.01, turn: 0 });
    const get = () => x.get('me')!, air = () => get().units.find((u) => u.callsign === 'AIR 1'), engine = () => get().units.find((u) => u.callsign === 'ENGINE 1');
    await until(() => air());
    assert.equal(get().title, 'My exercise');
    x.setSpeed('me', 10);
    await until(() => get().elapsed > 55_000);
    assert.ok(get().hazards.some((h) => h.label === 'Brush fire') && get().hazards.some((h) => h.label === 'Crash'));
    assert.ok((air()?.alt ?? 0) >= 490, String(air()?.alt));
    assert.ok(metres(air()!, { lat: 40.02, lon: -100 }) < 100, 'flew there');
    await until(() => get().elapsed > 66_000);
    assert.equal(air()?.alert, '911');
    await until(() => get().elapsed > 130_000);
    assert.equal(air()?.alert, '');
    assert.ok(Math.abs(metres(air()!, { lat: 40.02, lon: -100 }) - 600) < 60, 'circles');
    assert.ok(metres(engine()!, { lat: 40.012, lon: -100.02 }) < 20, 'drove there');
    assert.ok(!get().hazards.some((h) => h.label === 'Crash'), 'gone again');
    await until(() => get().elapsed > 284_000);
    assert.equal(air(), undefined, 'left');
    await until(() => get().status === 'finished');
    assert.ok(get().elapsed >= 300_000 && get().elapsed < 302_000, String(get().elapsed));
    x.stop('me');
});

test('what is wrong with an own scenario is said in plain words', () => {
    const bad = (change: (o: Own) => void) => () => { const o = mine(); change(o); ownScenario(o); };
    assert.throws(bad((o) => { o.title = ' '; }), /a name/);
    assert.throws(bad((o) => { o.units = []; o.areas = []; }), /on the map first/);
    assert.throws(bad((o) => { o.duration = 60_000; }), /after the end/);
    assert.throws(bad((o) => { o.units[1].callsign = 'air 1'; }), /Two units are called/);
    assert.throws(bad((o) => { o.units[0].orders[1] = { t: 1, do: 'go' }; }), /Pick a place/);
    assert.throws(bad((o) => { o.units[0].orders[1] = { t: 1, do: 'drive', lat: 1, lon: 1 }; }), /cannot drive/);
    assert.throws(bad((o) => { o.units[1].orders[0] = { t: 1, do: 'go', lat: 1, lon: 1 }; }), /cannot fly/);
    assert.throws(bad((o) => { o.units[0].type = '__proto__'; }), /does not know/);
    assert.throws(bad((o) => { o.units[0].alerts = [{ kind: '911', from: 299_000, to: 400_000 }]; }), /not between/);
    assert.throws(() => x.start('q', { own: { ...mine(), title: '' }, lat: 1, lon: 1, turn: 0 }), /a name/);
    assert.throws(() => x.start('q', { lat: 1, lon: 1, turn: 0 }), /does not exist/);
});

test('a unit drives by road, also when it plays faster', async () => {
    const asked: string[] = [];
    const roads = createServer((req, res) => {
        asked.push(String(req.url));
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ code: 'Ok', routes: [{ distance: 1500, duration: 100, geometry: { coordinates: [[-100.02, 40.01], [-100.015, 40.01], [-100.015, 40.015]] } }] }));
    });
    await new Promise<void>((r) => { roads.listen(0, '127.0.0.1', r); });
    process.env.SIM_ROUTE_DRIVING_URL = `http://127.0.0.1:${String((roads.address() as AddressInfo).port)}/route`;
    try {
        const o = mine(), engine = o.units[1];
        o.units = [engine, { ...engine, callsign: 'ENGINE 2', lat: 40.011 }];
        for (const u of o.units) u.orders = [{ t: 25_000, do: 'drive', lat: 40.015, lon: -100.015 }];
        x.start('road', { own: o, lat: 40.01, lon: -100.01, turn: 0 });
        x.setSpeed('road', 10);
        await until(() => x.get('road')!.elapsed > 170_000);
        const e = x.get('road')!;
        assert.equal(e.status, 'playing');
        assert.equal(asked.length, 2);
        // Where this service's roads end, whatever was asked
        for (const u of e.units) assert.ok(metres(u, { lat: 40.015, lon: -100.015 }) < 30, `${u.callsign} ${String(u.lat)},${String(u.lon)}`);
    } finally {
        delete process.env.SIM_ROUTE_DRIVING_URL;
        x.stop('road');
        roads.close();
    }
});

test('the middle is right across the date line, and every type can be used', async () => {
    const o = mine();
    o.units = Object.entries(TYPES).map(([type], i) => ({ callsign: `U ${String(i)}`, type, side: 'neutral', lat: 10, lon: i % 2 ? 179.99 : -179.99, alt: 300, t: 0, orders: [], alerts: [] }));
    o.areas = [];
    assert.ok(Math.abs(Math.abs(ownScenario(o).origin[1]) - 180) < 0.001);
    x.start('all', { own: o, lat: 10, lon: 180, turn: 0 });
    await until(() => x.get('all')!.units.length === Object.keys(TYPES).length);
    assert.equal(x.get('all')!.status, 'playing');
    x.stop('all');
});

test('staging spots are found for an own scenario', async () => {
    const tiles = { around: async () => ({ places: [{ kind: 'fire', name: 'Station 1', lat: 40.011, lon: -100.021 }], water: [] }) };
    const o = mine(), s = ownScenario(o);
    const { items } = await new Staging(tiles as never).find('me', { own: o, lat: s.origin[0], lon: s.origin[1], turn: 0, moves: [] });
    assert.ok(items.some((i) => i.spots[0]?.name === 'Station 1'));
});

test('lost link and a heading can be planned, and copy back the same', () => {
    const o: Own = {
        title: 'Lost link', duration: 300_000, lines: [], areas: [], messages: [],
        units: [
            { callsign: 'UAS 1', type: 'uas_rotary', side: 'friend', lat: 40, lon: -100, alt: 200, t: 0, orders: [{ t: 10_000, do: 'heading', heading: 270, turn: 'left', speed: 15 }],
                alerts: [{ kind: 'link-hold', from: 60_000, to: 120_000 }, { kind: '911', from: 150_000, to: null }] },
            { callsign: 'AIR 1', type: 'helicopter', side: 'friend', lat: 40, lon: -100.01, alt: 500, t: 0, orders: [], alerts: [{ kind: 'link-silent', from: 30_000, to: null }] },
        ],
    };
    const s = ownScenario(o);
    const links = s.actions.filter((a) => a.action === 'link').sort((a, b) => a.t - b.t);
    assert.deepEqual(links.map((a) => [a.t, a.state, a.behavior]), [[30_000, 'lost', 'silent'], [60_000, 'lost', 'hold'], [120_000, 'restored', undefined]]);
    const heading = s.actions.find((a) => a.mode === 'heading')!;
    assert.deepEqual(heading.params, { headingTo: 270, headingTurn: 'left', headingSpeed: 15 });
    // Shown in the timeline, a lost link marked with a 1
    const lane = detail(s).timeline.lanes.find((l) => l.label === 'UAS 1')!;
    assert.deepEqual(lane.alerts, [[60_000, 120_000, 1], [150_000, 300_000]]);
    const back = asOwn(s, { lat: 40, lon: -100, turn: 0, moves: [], edits: [] });
    assert.deepEqual(back.units[0].alerts, o.units[0].alerts);
    assert.deepEqual(back.units[0].orders.find((x) => x.do === 'heading'), { t: 10_000, do: 'heading', heading: 270, turn: 'left', speed: 15 });
    // Only a drone flies home by itself
    o.units[1].alerts = [{ kind: 'link-home', from: 30_000, to: null }];
    assert.throws(() => ownScenario(o), /AIR 1 is not a drone/);
});

test('orders while it plays: heading, height, lost link and back', async () => {
    const o: Own = {
        title: 'Orders', duration: 600_000, lines: [], areas: [], messages: [],
        units: [
            { callsign: 'UAS 1', type: 'uas_rotary', side: 'friend', lat: 40, lon: -100, alt: 200, t: 0, orders: [{ t: 1000, do: 'go', lat: 40.05, lon: -100, speed: 15 }], alerts: [] },
            { callsign: 'ENGINE 1', type: 'fire_engine', side: 'friend', lat: 40.01, lon: -100.02, alt: 0, t: 0, orders: [], alerts: [] },
        ],
    };
    x.start('orders', { own: o, lat: 40, lon: -100, turn: 0 });
    const get = () => x.get('orders')!;
    await until(() => get().units.find((u) => u.callsign === 'UAS 1')?.moving);
    const uas = get().units.find((u) => u.callsign === 'UAS 1')!.uid, engine = get().units.find((u) => u.callsign === 'ENGINE 1')!.uid;
    const flew = await x.order('orders', uas, { kind: 'fly', heading: 90, turn: 'right', alt: 400, speed: 20 });
    assert.match(flew.note, /090|90/);
    await until(() => get().units.find((u) => u.uid === uas)!.heading === 90);
    await until(() => Math.abs(get().units.find((u) => u.uid === uas)!.course - 90) < 3, 20000);
    assert.equal(get().units.find((u) => u.uid === uas)!.altTarget, 400);
    // A ground unit gets no heading; a fire engine cannot fly home
    await assert.rejects(x.order('orders', engine, { kind: 'fly', heading: 10 }), /on the ground/);
    await assert.rejects(x.order('orders', engine, { kind: 'link', behavior: 'home' }), /not a drone/);
    await x.order('orders', engine, { kind: 'link', behavior: 'silent' });
    // Lost link: nobody can steer it until it is back
    await x.order('orders', uas, { kind: 'link', behavior: 'home' });
    await until(() => get().units.find((u) => u.uid === uas)!.link?.phase === 'home');
    await assert.rejects(x.order('orders', uas, { kind: 'fly', heading: 180 }), /lost link/);
    await until(() => get().alerts.some((a) => a.kind === 'link-home' && a.now) && get().alerts.some((a) => a.kind === 'link-silent'));
    await x.order('orders', uas, { kind: 'restore' });
    await until(() => get().units.find((u) => u.uid === uas)!.link === null);
    // Only a speed, for a unit flying a heading
    await x.order('orders', uas, { kind: 'fly', heading: 180 });
    const faster = await x.order('orders', uas, { kind: 'fly', speed: 30 });
    assert.ok(faster.note);
    x.stop('orders');
});

test('jump ahead and back: things are where they would be', async () => {
    const roads = createServer((req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ code: 'Ok', routes: [{ distance: 1500, duration: 100, geometry: { coordinates: [[-100.02, 40.01], [-100.015, 40.01], [-100.015, 40.015]] } }] }));
    });
    await new Promise<void>((r) => { roads.listen(0, '127.0.0.1', r); });
    process.env.SIM_ROUTE_DRIVING_URL = `http://127.0.0.1:${String((roads.address() as AddressInfo).port)}/route`;
    try {
        const o = mine(), engine = o.units[1];
        o.units = [{ ...engine, orders: [{ t: 25_000, do: 'drive', lat: 40.015, lon: -100.015 }] },
            { callsign: 'UAS 1', type: 'uas_rotary', side: 'friend', lat: 40.01, lon: -100.01, alt: 200, t: 0, orders: [{ t: 1000, do: 'heading', heading: 0, speed: 10 }], alerts: [] }];
        o.messages = [{ t: 120_000, from: 'DISPATCH', text: 'Two minutes in.', urgent: false }];
        x.start('jump', { own: o, lat: 40.01, lon: -100.01, turn: 0 });
        await until(() => x.get('jump')!.status === 'playing' && x.get('jump')!.units.length === 2);
        const first = { ...x.get('jump')!.units.find((u) => u.callsign === 'UAS 1')! };
        const started = Date.now();
        let e = await x.jump('jump', 170_000);
        assert.ok(Date.now() - started < 15_000, 'quick');
        assert.ok(e.elapsed >= 170_000 && e.elapsed < 180_000, String(e.elapsed));
        assert.equal(e.jumping, null);
        const at = (name: string) => x.get('jump')!.units.find((u) => u.callsign === name)!;
        await until(() => metres(at(engine.callsign), { lat: 40.015, lon: -100.015 }) < 30);
        // 10 m/s for about 169 s, north
        const flown = metres(at('UAS 1'), first);
        assert.ok(flown > 1400 && flown < 1900 && at('UAS 1').lat > first.lat, String(flown));
        assert.equal(at('UAS 1').heading, 0, 'a planned heading shows');
        assert.ok(x.get('jump')!.comms.some((c) => c.text === 'Two minutes in.' && Math.abs(c.t - 120_000) < 3000));
        // Paused stays paused; back in time starts over
        x.command('jump', 'pause');
        e = await x.jump('jump', 10_000);
        assert.ok(e.elapsed >= 10_000 && e.elapsed < 13_000, String(e.elapsed));
        await until(() => x.get('jump')!.status === 'paused');
        assert.ok(metres(at('UAS 1'), first) < 200, 'back near the start');
        assert.ok(!x.get('jump')!.comms.some((c) => c.text === 'Two minutes in.'));
        // A stop ends a jump that is on its way
        const going = x.jump('jump', 500_000);
        x.stop('jump');
        await assert.rejects(going, /stopped/);
    } finally {
        delete process.env.SIM_ROUTE_DRIVING_URL;
        x.stop('jump');
        roads.close();
    }
});
