import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS } from '../server/bundle.ts';
import { partsOf, START } from '../plugin/lib/sheet.ts';

const named = (kind: string) => `alert ${kind}`;

test('the trainer sheet has everything of every scenario once, in order', () => {
    for (const s of SCENARIOS) {
        const parts = partsOf(s.timeline, s.duration, named), rows = parts.flatMap((p) => p.rows);
        const seen = rows.filter((r) => r.what.endsWith('on the map'));
        assert.equal(rows.length - seen.length, s.timeline.messages.length + s.timeline.lanes.reduce((n, l) => n + l.alerts.length, 0), s.id);
        for (const { t, label } of [...s.timeline.lanes.map((l) => ({ t: l.from, label: l.label })), ...s.timeline.events]) {
            if (t > START) assert.equal(seen.filter((r) => r.t === t && `, ${r.who}, `.includes(`, ${label}, `)).length, 1, `${s.id} ${label} at ${String(t)}`);
        }
        assert.deepEqual(parts.filter((p) => p.scene).map((p) => p.scene!.title), s.timeline.scenes.map((c) => c.title), s.id);
        assert.deepEqual(rows.map((r) => r.t), rows.map((r) => r.t).sort((a, b) => a - b), s.id);
        for (const p of parts) for (const r of p.rows) assert.ok(r.t >= p.from && r.t <= p.to, `${s.id} ${r.who} at ${String(r.t)}`);
        for (const l of s.timeline.lanes) {
            assert.ok(l.type, `${s.id} ${l.label}`);
            assert.equal(l.kinds.length, l.alerts.length);
        }
    }
});

test('what appears together is one line, and a marker that is there already moves', () => {
    const { timeline, duration } = SCENARIOS.find((s) => s.id === 'xmas-01')!, rows = partsOf(timeline, duration, named).flatMap((p) => p.rows);
    assert.equal(rows.filter((r) => r.t === 745_000).length, 1);
    assert.match(rows.find((r) => r.t === 745_000)!.who, /Wise man 1, Wise man 2, Wise man 3, King Herod/);
    assert.deepEqual(rows.filter((r) => r.who.includes('THE STAR')).map((r) => r.what), ['Appears on the map', 'Moves or changes on the map']);
});

test('what happens before the first scene is on the sheet too', () => {
    const parts = partsOf({
        lanes: [{ label: 'ENGINE 1', type: 'engine', from: 0, air: false, heights: [], orders: [], circling: [], alerts: [[9000, 12000]], kinds: ['911'] }],
        events: [], messages: [{ t: 1000, from: 'DISPATCH', text: 'Go' }, { t: 60000, from: 'DISPATCH', text: 'Stop' }],
        scenes: [{ t: 30000, title: 'Later', note: '', focus: [] }],
    }, 90000, named);
    assert.deepEqual(parts.map((p) => [p.scene?.title ?? '', p.from, p.to, p.rows.map((r) => r.what)]), [['', 0, 30000, ['Go', 'alert 911']], ['Later', 30000, 90000, ['Stop']]]);
});
