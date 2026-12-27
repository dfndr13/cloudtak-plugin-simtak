import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register(`data:text/javascript,${encodeURIComponent(`export async function resolve(s, c, n) {
  return n(s.startsWith('./') && s.endsWith('.js') ? s.slice(0, -3) + '.ts' : s, c); }`)}`);
const { ICONS, MARKS, tak } = await import('../server/icons.ts');
const { SCENARIOS, TYPES } = await import('../server/bundle.ts');
const { applyEdits, previewOf, unitPlans } = await import('../server/timeline.ts');
const { asOwn, chosen, ownScenario } = await import('../server/own.ts');
const { Exercises } = await import('../server/exercises.ts');
const { Live } = await import('../server/live.ts');
type Action = import('../server/timeline.ts').Action;

const story = () => { const s = chosen({ scenario: 'xmas-01' }); assert.ok(s); return s; };
const of = (actions: Action[], name: string) => actions.find((a) => a.action === 'spawn' && a.callsign === name);
const edit = (actions: Action[], name: string, more = {}) => {
    const p = unitPlans(actions).find((u) => u.callsign === name);
    assert.ok(p);
    return { item: p.item, callsign: p.callsign, type: p.type, heights: p.heights.map((h) => h[1]), ...more };
};
const all = new Exercises();
after(() => { all.close(); });

test('every icon that is used exists, and its path is one TAK apps can look up', () => {
    for (const [id, i] of Object.entries(ICONS)) assert.match(i.path, /^[0-9a-f-]{36,37}\/[^/]+\/[^/]+\.png$/, id);
    for (const id of [...Object.values(MARKS), ...Object.values(TYPES).map((t) => t.icon).filter(Boolean)]) assert.ok(ICONS[id], id);
    for (const s of SCENARIOS) for (const a of JSON.parse(s.actions) as Action[]) if (a.icon) assert.ok(ICONS[a.icon], `${s.id} ${a.icon}`);
    // Every type has a picture or a military symbol
    for (const [id, t] of Object.entries(TYPES)) assert.ok(t.icon || t.sidc, id);
});

test('a preview says what everything looks like', () => {
    const s = story(), donkey = s.preview.find((i) => i.label === 'The donkey'), star = s.preview.find((i) => i.label === 'THE STAR');
    assert.deepEqual([donkey?.type, donkey?.icon, donkey?.side], ['animal', 'donkey', 'friend']);
    assert.deepEqual([star?.type, star?.icon], ['', 'star']);
});

test('an icon can be chosen, and a unit that becomes something else looks like it', () => {
    const { actions } = story();
    assert.equal(of(applyEdits(actions, [edit(actions, 'The donkey', { icon: 'horse' })], TYPES), 'The donkey')?.icon, 'horse');
    assert.equal(of(applyEdits(actions, [edit(actions, 'The donkey', { icon: '' })], TYPES), 'The donkey')?.icon, undefined);
    assert.equal(of(applyEdits(actions, [edit(actions, 'The donkey')], TYPES), 'The donkey')?.icon, 'donkey');
    assert.equal(of(applyEdits(actions, [edit(actions, 'The donkey', { type: 'ambulance' })], TYPES), 'The donkey')?.icon, undefined);
    const item = actions.findIndex((a) => a.id === 'inn');
    const now = applyEdits(actions, [{ item, callsign: 'THE INN', type: '', heights: [], icon: 'tent' }], TYPES);
    assert.equal(previewOf(now, [0, 0]).find((i) => i.item === item)?.icon, 'tent');
});

test('a copy keeps its icons; an unknown one is left out', () => {
    const s = story(), own = asOwn(s, { lat: 40, lon: -96, turn: 0, moves: [], edits: [edit(s.actions, 'Innkeeper', { icon: 'woman' })] });
    assert.equal(own.units.find((u) => u.callsign === 'Flock 1')?.icon, 'sheep');
    assert.equal(own.units.find((u) => u.callsign === 'Innkeeper')?.icon, 'woman');
    assert.equal(own.areas.find((a) => a.label === 'THE STABLE')?.icon, 'barn');
    const back = ownScenario(own);
    assert.equal(back.preview.find((i) => i.label === 'Flock 1')?.icon, 'sheep');
    assert.equal(back.preview.find((i) => i.label === 'THE STABLE')?.icon, 'barn');
    own.units[0].icon = 'from-a-newer-version';
    assert.equal(ownScenario(own).preview.find((i) => i.label === own.units[0].callsign)?.icon, '');
});

test('it plays with its icons, and the types that have no choice use their own', async () => {
    const { actions } = story();
    const e = await all.start('a@example.com', { scenario: 'xmas-01', lat: 31.7, lon: 35.2, turn: 0, moves: [], edits: [edit(actions, 'Innkeeper', { type: 'ambulance' })] } as never);
    for (let i = 0; i < 100 && !(all.get('a@example.com')?.units.length); i++) await new Promise((r) => setTimeout(r, 50));
    const units = all.get('a@example.com')?.units ?? [], look = (n: string) => units.find((u) => u.callsign === n)?.icon;
    assert.ok(e);
    assert.deepEqual([look('Census clerk'), look('Innkeeper'), look('Flock 1'), look('Family from the hills')], ['clerk', 'ambulance', 'sheep', 'walking']);
    assert.equal(all.get('a@example.com')?.hazards.find((h) => h.label === 'THE STABLE')?.icon, 'barn');
    all.stop('a@example.com');
});

test('a TAK app gets the icon and its color, and a marker without one stays a dot', async () => {
    const shown: Array<{ properties: Record<string, unknown> }> = [];
    const live = new Live({
        exercise: 'x', channel: 'Simulation', ground: { hae: () => 0, ready: async () => {} }, now: () => 1_000_000, wait: async () => {}, allowed: async () => true,
        send: async (show: never[]) => { shown.push(...show); },
    } as never);
    const unit = { uid: 'S', callsign: 'Flock 1', type: 'animal', label: 'Animals', cot: 'a-n-G', lat: 1, lon: 2, alt: 0, air: false, moving: false, course: 0, speed: 0, link: null, color: '#e8e2d0', icon: 'sheep' };
    const mark = { id: 'm', kind: 'incident', label: 'THE STABLE', lat: 1, lon: 2, color: '#ffd23f', icon: 'barn', ring: [] };
    live.update({ status: 'playing', jumping: null, lat: 1, lon: 2, units: [unit, { ...unit, uid: 'H', callsign: 'Helo', cot: 'a-f-A-M-H', icon: '' }], hazards: [mark, { ...mark, id: 'n', kind: 'other', icon: '' }], lines: [] } as never);
    await new Promise((r) => setTimeout(r, 20));
    const p = shown.map((f) => f.properties);
    assert.deepEqual([p[0].type, p[0].icon, p[0]['marker-color'], p[0]['marker-opacity']], ['a-n-G', ICONS.sheep.path, '#e8e2d0', 1]);
    assert.deepEqual([p[1].type, p[1].icon, p[1]['marker-color']], ['a-f-A-M-H', undefined, undefined]);
    assert.deepEqual([p[2].type, p[2].icon, p[2]['marker-color']], ['a-u-G', ICONS.barn.path, '#ffd23f']);
    assert.equal(p[3].type, 'b-m-p-s-m');
    assert.equal(tak('fire', '#ff7a38')['marker-color'], '#ffffff');
});
