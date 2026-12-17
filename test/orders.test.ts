import { test } from 'node:test';
import assert from 'node:assert/strict';
const { parseOrder } = await import('../plugin/lib/orders.ts');

test('typed orders', () => {
    const cases: Array<[string, unknown]> = [
        ['heading 270', { kind: 'fly', heading: 270 }],
        ['270', { kind: 'fly', heading: 270 }],
        ['Turn left 270', { kind: 'fly', heading: 270, turn: 'left' }],
        ['turn right to heading 090', { kind: 'fly', heading: 90, turn: 'right' }],
        ['turn left 30 degrees', { kind: 'fly', by: 30, turn: 'left' }],
        ['right by 45', { kind: 'fly', by: 45, turn: 'right' }],
        ['turn left 270°, climb 1,500 ft', { kind: 'fly', heading: 270, turn: 'left', alt: 1500 }],
        ['heading 360 at 120 mph', { kind: 'fly', heading: 0, speed: 53.64 }],
        ['descend to 400 and speed 90 knots', { kind: 'fly', alt: 400, speed: 46.3 }],
        ['speed 60', { kind: 'fly', speed: 26.82 }],
        ['lost link', { kind: 'link', behavior: 'home' }],
        ['lost link, hold', { kind: 'link', behavior: 'hold' }],
        ['go silent', { kind: 'link', behavior: 'silent' }],
        ['lost contact', { kind: 'link', behavior: 'silent' }],
        ['RTB', { kind: 'link', behavior: 'home' }],
        ['restore link', { kind: 'restore' }],
        ['back in contact', { kind: 'restore' }],
    ];
    for (const [typed, want] of cases) assert.deepEqual(parseOrder(typed), want, typed);
    for (const bad of ['', 'heading 400', 'turn left 0 degrees', 'climb 90000', 'land now', 'speed 9000 mph']) assert.ok('error' in parseOrder(bad), bad);
});
