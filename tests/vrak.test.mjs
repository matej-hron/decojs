/**
 * The wreck game (vrak/) has its own small deco core so that it runs every frame without the library.
 * Its dive plans must equal the plans of the site, stop by stop.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getInitialTissueN2, simulateDepthChange, simulateDepthTime, generateDecoSchedule } from '../js/decoModel.js';
import { plan, MODELS, AIR_N2, DESC } from '../vrak/deko.js';

for (const [gas, n2, depths] of [['air', AIR_N2, [18, 21, 24, 27, 30, 33, 36, 39]], ['EAN32', 0.68, [18, 24, 30, 33]]]) {
    for (const [gfl, gfh] of MODELS) {
        test(`game plans equal the site: ${gas}, GF ${gfl}/${gfh}`, () => {
            for (const depth of depths) for (const time of [15, 20, 25, 30, 40, 50]) {
                const p0 = getInitialTissueN2();
                let tissues = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [i + 1, p0]));
                tissues = simulateDepthChange(tissues, 0, depth, depth / DESC, n2);
                tissues = simulateDepthTime(tissues, depth, time - depth / DESC, n2);
                const site = generateDecoSchedule(tissues, depth, n2, gfl, gfh);
                const game = plan(depth, time, { gfl, gfh, n2 });
                assert.deepEqual(game.stops.map(s => [s.d, s.t]), site.stops.map(s => [s.depth, s.time]), `${depth} m, ${time} min`);
                assert.ok(Math.abs(game.tts - site.totalTime) < 1e-6);
            }
        });
    }
}
