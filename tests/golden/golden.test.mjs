/**
 * Replay the golden files: every recorded answer must still come out the same.
 * Run: node --test tests/golden/golden.test.mjs
 */

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GOLDEN_FILES } from './inputs.mjs';
import { OPERATIONS } from './operations.mjs';

const RELATIVE_TOLERANCE = 1e-9;

/** Path of the first difference between two JSON values, or null when they match. */
export function firstDifference(actual, expected, path = 'out') {
    if (typeof actual === 'number' && typeof expected === 'number') {
        const exact = Number.isInteger(expected) && Number.isInteger(actual);
        const allowed = exact ? 0 : RELATIVE_TOLERANCE * Math.max(1, Math.abs(expected));
        return Math.abs(actual - expected) <= allowed ? null : `${path}: ${actual}, recorded ${expected}`;
    }
    if (actual === null || expected === null || typeof actual !== 'object' || typeof expected !== 'object') {
        return actual === expected ? null : `${path}: ${JSON.stringify(actual)}, recorded ${JSON.stringify(expected)}`;
    }
    for (const key of new Set([...Object.keys(expected), ...Object.keys(actual)])) {
        const difference = firstDifference(actual[key], expected[key], `${path}.${key}`);
        if (difference) return difference;
    }
    return null;
}

const readGolden = name => JSON.parse(readFileSync(new URL(`./${name}.json`, import.meta.url), 'utf8'));

describe('golden files', () => {
    for (const [name, inputs] of Object.entries(GOLDEN_FILES)) {
        const golden = readGolden(name);

        test(`${name}.json covers the current inputs`, () => {
            const recorded = golden.map(({ op, args }) => ({ op, args }));
            assert.deepEqual(recorded, JSON.parse(JSON.stringify(inputs())), 'run node scripts/record-golden.mjs');
        });

        test(`${name}.json: ${golden.length} answers are unchanged`, () => {
            const changed = golden.flatMap(({ op, args, out }) => {
                const actual = JSON.parse(JSON.stringify(OPERATIONS[op](args)));
                const difference = firstDifference(actual, out);
                return difference ? [`${op} ${JSON.stringify(args)}\n    ${difference}`] : [];
            });
            assert.equal(changed.length, 0, `${changed.length} of ${golden.length} changed:\n  ${changed.slice(0, 5).join('\n  ')}`);
        });
    }
});

describe('firstDifference', () => {
    test('allows rounding noise but not a changed minute, stop or word', () => {
        assert.equal(firstDifference({ p: 1.5 + 1e-12 }, { p: 1.5 }), null);
        assert.match(firstDifference({ p: 1.5001 }, { p: 1.5 }), /out\.p/);
        assert.match(firstDifference({ ndl: 16 }, { ndl: 15 }), /out\.ndl/);
        assert.match(firstDifference({ stops: [1, 2] }, { stops: [1] }), /out\.stops\.1/);
        assert.match(firstDifference({ ndl: 'unlimited' }, { ndl: 300 }), /out\.ndl/);
    });
});
