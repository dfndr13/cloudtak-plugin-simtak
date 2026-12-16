// Other names, types and heights for units.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyEdits, timelineOf, unitPlans, type Action, type Edit } from '../server/timeline.ts';
import { CLIMB, SCENARIOS, TYPES } from '../server/bundle.ts';

const load = (id: string) => JSON.parse(SCENARIOS.find((s) => s.id === id)!.actions) as Action[];
const change = (actions: Action[], name: string, to: Partial<Edit>): Edit => {
    const p = unitPlans(actions).find((x) => x.callsign === name)!;
    return { item: p.item, callsign: p.callsign, type: p.type, heights: p.heights.map((h) => h[1]), ...to };
};

test('changing nothing changes nothing, in every scenario', () => {
    for (const s of SCENARIOS) {
        const actions = JSON.parse(s.actions) as Action[];
        const same = unitPlans(actions).map((p) => change(actions, p.callsign, {}));
        assert.deepEqual(applyEdits(actions, same, TYPES), actions.map((a) => (a.action === 'spawn' ? { ...a, alt: a.alt ?? 0 } : a)), s.id);
    }
});

test('a new name is used in messages and on the map, in every scenario', () => {
    for (const s of SCENARIOS) {
        const actions = JSON.parse(s.actions) as Action[];
        const names = unitPlans(actions).map((p) => p.callsign);
        const out = JSON.stringify(applyEdits(actions, names.map((n, i) => change(actions, n, { callsign: `Zulu ${i + 100}` })), TYPES).map((a) => [a.callsign, a.from, a.text, a.label]));
        for (const n of names) assert.ok(!new RegExp(`\\b${n}\\b`).test(out), `${s.id}: ${n}`);
    }
});

test('two units can swap names, and Air 1 is not Air 12', () => {
    const list: Action[] = [
        { t: 0, action: 'spawn', uid: 'a', callsign: 'Air 1', type: 'helicopter' }, { t: 0, action: 'spawn', uid: 'b', callsign: 'Fire UAS 1', type: 'uas_rotary' },
        { t: 1, action: 'message', from: 'Air 1', text: 'Air 1 to Fire UAS 1, not Air 12. Air Coordinator, Fire UAS is clear.' },
    ];
    const m = applyEdits(list, [change(list, 'Air 1', { callsign: 'Fire UAS 1' }), change(list, 'Fire UAS 1', { callsign: 'Air 1' })], TYPES)[2];
    assert.equal(m.from, 'Fire UAS 1');
    assert.equal(m.text, 'Fire UAS 1 to Air 1, not Air 12. Air Coordinator, Air 1 is clear.');
    assert.equal(applyEdits(list, [change(list, 'Air 1', { callsign: '$& $1' })], TYPES)[2].from, '$& $1');
});

test('another type flies at its own speed, and new heights are in the plan', () => {
    const actions = load('windstorm-03');
    const before = unitPlans(actions).find((p) => p.callsign === 'Air 1')!;
    const out = applyEdits(actions, [change(actions, 'Air 1', { type: 'uas_rotary', heights: before.heights.map((_, i) => (i ? 350 : 0)) })], TYPES);
    const uid = out[before.item].uid;
    const speeds = out.filter((a) => a.uid === uid).flatMap((a) => (a.params?.inboundSpeed === undefined ? [] : [a.params.inboundSpeed]));
    assert.ok(speeds.length && speeds.every((s) => s === TYPES.uas_rotary.speed), String(speeds));
    const lane = timelineOf(out, TYPES, CLIMB).lanes.find((l) => l.label === 'Air 1')!;
    assert.equal(Math.max(...lane.heights.map((h) => h[1])), 350);
    assert.notEqual(actions[before.item].type, 'uas_rotary', 'the scenario itself is untouched');
});

test('changes that make no sense are refused', () => {
    const a = load('windstorm-03');
    for (const [bad, why] of [
        [change(a, 'Air 1', { callsign: ' ' }), /needs a name/], [change(a, 'Air 1', { callsign: 'x'.repeat(31) }), /needs a name/],
        [change(a, 'Air 1', { callsign: 'engine 4' }), /Two units/], [change(a, 'Air 1', { type: 'fire_engine' }), /cannot become/],
        [change(a, 'Air 1', { type: 'constructor' }), /cannot become/], [change(a, 'Air 1', { heights: [] }), /heights/],
        [change(a, 'Air 1', { item: 9999 }), /not in this scenario/],
    ] as Array<[Edit, RegExp]>) assert.throws(() => applyEdits(a, [bad], TYPES), why);
});

test('anything on the map can have another name, and nothing else changes', () => {
    for (const s of SCENARIOS) {
        const actions = JSON.parse(s.actions) as Action[];
        const marks = actions.flatMap((a, item) => (['fire', 'flood', 'zone', 'fault'].includes(a.action) ? [item] : []));
        const out = applyEdits(actions, marks.map((item) => ({ item, callsign: ` Place  ${item} `, type: '', heights: [] })), TYPES);
        assert.deepEqual(out, actions.map((a, i) => (marks.includes(i) ? { ...a, label: `Place ${i}` } : a)), s.id);
    }
    const a = load('flood-01'), item = a.findIndex((x) => x.action === 'fault');
    // A unit with another name does not change what the trainer typed
    const out = applyEdits(a, [{ item, callsign: 'Seen by Police UAS 1', type: '', heights: [] }, ...(unitPlans(a).some((p) => p.callsign === 'Police UAS 1') ? [change(a, 'Police UAS 1', { callsign: 'Eagle 7' })] : [])], TYPES);
    assert.equal(out[item].label, 'Seen by Police UAS 1');
    assert.ok(timelineOf(out, TYPES, CLIMB).events.some((e) => e.label === 'Seen by Police UAS 1'));
    for (const bad of [' ', 'x'.repeat(61)]) assert.throws(() => applyEdits(a, [{ item, callsign: bad, type: '', heights: [] }], TYPES), /needs 1 to 60/);
    const message = a.findIndex((x) => x.action === 'message');
    if (message >= 0) assert.throws(() => applyEdits(a, [{ item: message, callsign: 'x', type: '', heights: [] }], TYPES), /not in this scenario/);
});
