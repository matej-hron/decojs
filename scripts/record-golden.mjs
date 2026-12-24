/**
 * Record the engine's current answers to tests/golden/*.json.
 * Run only when a change is meant to alter the results. See tests/golden/README.md.
 *
 * Usage: node scripts/record-golden.mjs
 */

import { writeFileSync } from 'node:fs';
import { GOLDEN_FILES } from '../tests/golden/inputs.mjs';
import { OPERATIONS } from '../tests/golden/operations.mjs';

/** JSON has no Infinity or NaN; writing null instead would hide a wrong answer. */
function assertFinite(key, value) {
    if (typeof value === 'number' && !Number.isFinite(value)) throw new Error(`${key} is ${value}`);
    return value;
}

for (const [name, inputs] of Object.entries(GOLDEN_FILES)) {
    const lines = inputs().map(({ op, args }) =>
        JSON.stringify({ op, args, out: OPERATIONS[op](args) }, assertFinite)
    );
    writeFileSync(new URL(`../tests/golden/${name}.json`, import.meta.url), `[\n${lines.join(',\n')}\n]\n`);
    console.log(`${name}.json: ${lines.length} cases`);
}
