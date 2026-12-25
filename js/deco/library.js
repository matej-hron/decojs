/**
 * The Rust decompression library (github.com/matej-hron/deco), compiled to WebAssembly.
 *
 * It starts while this module loads, so everything that imports it can calculate right away. The other
 * modules of js/deco/ translate between the site's shapes and the library's.
 */

import { getZHL16Variant } from '../tissueCompartments.js';
import { PRESSURE_PER_METER, STANDARD_GRAVITY, WATER_DENSITIES, WATER_TYPES } from './constants.js';

/** Tissue pressures as the library wants them: a list, fastest compartment first. */
export const toList = tissues => Array.from({ length: 16 }, (_, i) => tissues[i + 1]);

/** The library takes the water, the site passes on what a metre of it weighs. */
export function waterOf(pressurePerMeter) {
    if (pressurePerMeter === PRESSURE_PER_METER) return { waterType: WATER_TYPES.STANDARD };
    const waterType = [WATER_TYPES.FRESH, WATER_TYPES.SEA]
        .find(type => WATER_DENSITIES[type] * STANDARD_GRAVITY / 100000 === pressurePerMeter);
    return waterType ? { waterType } : { waterDensity: pressurePerMeter * 100000 / STANDARD_GRAVITY };
}

/** Settings of a library request. Gradient factors are fractions here, as everywhere in js/deco/. */
export function librarySettings({ surfacePressure, pressurePerMeter, gfLow = 1, gfHigh = 1, ...rest }) {
    return {
        variant: getZHL16Variant().at(-1),
        gfLow: gfLow * 100,
        gfHigh: gfHigh * 100,
        environment: { surfacePressure, ...waterOf(pressurePerMeter) },
        ...rest
    };
}
