// Staging spots, from a small map made here: no test goes to the internet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import zlib from 'node:zlib';

register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) {
  return n(s.startsWith('./') && s.endsWith('.js') ? s.slice(0, -3) + '.ts' : s, c); }`)}`);
const { Staging } = await import('../server/staging.ts');
const { MapTiles, readTile } = await import('../server/tiles.ts');
const { SCENARIOS } = await import('../server/bundle.ts');

// ---- a map tile, written by hand ----
const varint = (n: number): number[] => (n > 127 ? [(n % 128) | 128, ...varint(Math.floor(n / 128))] : [n]);
const field = (id: number, data: number[] | string) => { const b = typeof data === 'string' ? [...Buffer.from(data)] : data; return [...varint(id * 8 + 2), ...varint(b.length), ...b]; };
const zig = (n: number) => varint(n < 0 ? -n * 2 - 1 : n * 2);
const feature = (tags: number[], geometry: number[]) => field(2, [...field(2, tags.flatMap(varint)), ...field(4, geometry)]);
const layer = (name: string, keys: string[], values: string[], features: number[][]) => field(3, [...field(1, name), ...features.flat(),
    ...keys.flatMap((k) => field(3, k)), ...values.flatMap((v) => field(4, field(1, v))), ...varint(5 * 8), ...varint(4096)]);
const point = (x: number, y: number) => [9, ...zig(x), ...zig(y)];
const TILE = new Uint8Array([
    ...layer('poi', ['subclass', 'name'], ['fire_station', 'Station 1', 'parking', 'cafe'], [
        feature([0, 0, 1, 1], point(1000, 1000)), feature([0, 2], point(2000, 2000)), feature([0, 3], point(2100, 2100))]),
    ...layer('waterway', ['class', 'name'], ['river', 'Test River', 'ditch'], [
        feature([0, 0, 1, 1], [9, ...zig(0), ...zig(2048), 10, ...zig(4096), ...zig(0)]), feature([0, 2], point(1, 1))]),
]);
const answer = (data: Uint8Array | null, status = 200) => Promise.resolve(new Response(data, { status }));
const map = (data: Uint8Array) => new Staging(new MapTiles('http://map/{z}/{x}/{y}', () => answer(data)));
const ASK = { scenario: 'flood-04', lat: 40.8, lon: -96.7, turn: 0, moves: [] };
const label = (item: number) => SCENARIOS.find((s) => s.id === ASK.scenario)!.preview.find((i) => i.item === item)!.label;

test('a map tile is read: kinds, names and places', () => {
    const t = readTile(TILE, 3791, 6157);
    assert.deepEqual(t.places.map((p) => [p.kind, p.name]), [['fire', 'Station 1'], ['parking', '']]);
    assert.deepEqual(t.water.map((w) => [w.name, w.river, w.points.length]), [['Test River', true, 2]]);
    assert.ok(Math.abs(t.places[0].lat - 40.7598) < 0.0001 && Math.abs(t.places[0].lon + 96.6963) < 0.0001, JSON.stringify(t.places[0]));
});

test('water goes to a river, units on the ground to a fitting place, the rest stays', async () => {
    const { items, missing } = await map(zlib.gzipSync(TILE) as Uint8Array).find('a', ASK);
    assert.equal(missing, '');
    const by = Object.fromEntries(items.map((i) => [label(i.item), i.spots]));
    assert.equal(by['RISING WATER'][0].name, 'Test River');
    assert.equal(by['Police UAS 1'][0].what, 'Parking lot');
    assert.equal(by['Rescue Helo 1'], undefined, 'it is already flying');
    const firsts = items.filter((i) => i.spots.length).map((i) => i.spots[0]);
    firsts.forEach((a, i) => firsts.slice(i + 1).forEach((b) => {
        assert.ok(Math.hypot(a.lat - b.lat, (a.lon - b.lon) * 0.757) * 111320 > 30, 'nobody stands on somebody else');
    }));
});

test('helicopters and planes get an airfield, without the map service', async () => {
    const down = new Staging(new MapTiles('http://map/{z}/{x}/{y}', () => Promise.reject(new Error('no way out'))));
    const { items, missing } = await down.find('a', { ...ASK, scenario: 'flood-02' });
    assert.match(missing, /only airports/);
    const what = (name: string) => items.find((i) => SCENARIOS.find((s) => s.id === 'flood-02')!.preview.find((p) => p.item === i.item)!.label === name)!.spots[0]?.what;
    assert.equal(what('Recon Plane 1'), 'Airport');
    assert.match(String(what('Rescue Helo 1')), /Airport|Helipad/);
    assert.equal(what('Police UAS 1'), undefined);
});

test('nobody waits in the water', async () => {
    const s = SCENARIOS.find((x) => x.id === ASK.scenario)!;
    const water = s.preview.find((i) => i.kind === 'flood')!, unit = s.preview.find((i) => i.label === 'Police UAS 1')!;
    const of = (r: Awaited<ReturnType<InstanceType<typeof Staging>['find']>>) => r.items.find((i) => i.item === unit.item)!.spots;
    assert.ok(of(await map(TILE).find('a', { ...ASK, moves: [{ item: water.item, east: 90_000, north: 0 }] })).length);
    const over = { item: water.item, east: unit.east - water.east, north: unit.north - water.north };
    const M = 111320, middle = { lat: ASK.lat + unit.north / M, lon: ASK.lon + unit.east / (M * Math.cos(ASK.lat * Math.PI / 180)) };
    for (const p of of(await map(TILE).find('a', { ...ASK, moves: [over] }))) {
        assert.ok(Math.hypot(p.lat - middle.lat, (p.lon - middle.lon) * 0.757) * M > water.radius * 0.97);
    }
});

test('what was moved by hand is left alone', async () => {
    const water = SCENARIOS.find((s) => s.id === ASK.scenario)!.preview.find((i) => i.kind === 'flood')!;
    const { items } = await map(TILE).find('a', { ...ASK, moves: [{ item: water.item, east: 500, north: 0 }] });
    assert.ok(!items.some((i) => i.item === water.item));
});

test('a broken or huge answer is an answer too, and one look at a time', async () => {
    for (const bad of [new Uint8Array([255, 255, 255]), new Uint8Array([31, 139, 1, 2]), zlib.gzipSync(Buffer.alloc(20_000_000)) as Uint8Array]) {
        assert.ok((await map(bad).find('a', ASK)).items);
    }
    const s = map(TILE);
    const first = s.find('a', ASK);
    await assert.rejects(s.find('a', ASK), /Still looking/);
    await first;
    await s.find('a', ASK);
});

test('a unit that starts elsewhere still goes to work, and comes back to where it started', () => {
    (0, eval)(readFileSync(new URL('../engine/adjust.js', import.meta.url), 'utf8'));
    const adjust = (globalThis as unknown as { adjustScenario(a: object[], o: number[], m: object[]): Array<{ lat: number; params: { inboundEnd: number[] } }> }).adjustScenario;
    const go = (lat: number) => ({ t: 1, action: 'mode', uid: 'A', mode: 'inbound', params: { inboundEnd: [lat, 0.01] } });
    const out = adjust([{ t: 0, action: 'spawn', uid: 'A', type: 'helicopter', lat: 40, lon: 0.01 }, go(40.003), go(40)], [40, 0], [{ item: 0, east: 0, north: 11132, alone: true }]);
    assert.ok(Math.abs(out[0].lat - 40.1) < 1e-9);
    assert.equal(out[1].params.inboundEnd[0], 40.003);
    assert.ok(Math.abs(out[2].params.inboundEnd[0] - 40.1) < 1e-9);
});
