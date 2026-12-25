/**
 * Decompression Model — first-stop search and ceiling time series.
 *
 * Extracted verbatim from js/decoModel.js; js/decoModel.js re-exports the
 * public surface so existing importers are unaffected.
 */

import { COMPARTMENTS } from '../tissueCompartments.js';
import { DECO_MODES } from './config.js';
import { N2_FRACTION, PRESSURE_PER_METER, SURFACE_PRESSURE } from './constants.js';
import { getAmbientPressure } from './environment.js';
import { getCompartmentCeiling, getDiveCeiling, interpolateGF } from './gradients.js';
import { librarySettings, toList } from './library.js';
import { firstStop } from './library/start.js';

/**
 * Find the first decompression stop per the Baker GF convention.
 *
 * The shallowest 3 m level where the dive ceiling at GF low allows the diver to be AFTER the actual
 * ascent from `currentDepth` on one gas. It is also the GF-ramp anchor: GF = GF_low at and below it,
 * ramping to GF_high at the surface. 0 m when GF high allows a direct ascent.
 *
 * @param {Object} tissuePressures - Map of compartment ID to tissue pressure (bar)
 * @param {number} currentDepth - Depth at which ascent begins (meters)
 * @param {number} n2Fraction - Inert-gas fraction of the breathing gas
 * @param {number} gfLow - GF Low (0-1)
 * @param {number} gfHigh - GF High (0-1)
 * @returns {{anchorDepth: number, pAnchor: number}}
 */
export function findFirstStop(
    tissuePressures, currentDepth, n2Fraction, gfLow, gfHigh,
    surfacePressure = SURFACE_PRESSURE, pressurePerMeter = PRESSURE_PER_METER
) {
    const anchorDepth = firstStop({
        tissues: toList(tissuePressures),
        depth: currentDepth,
        gases: [{ id: 'gas', name: 'gas', o2: 1 - n2Fraction, n2: n2Fraction }],
        settings: librarySettings({
            surfacePressure, pressurePerMeter, gfLow, gfHigh, mode: DECO_MODES.ADAPTIVE
        })
    });
    return { anchorDepth, pAnchor: getAmbientPressure(anchorDepth, surfacePressure, pressurePerMeter) };
}

/**
 * Calculate the first stop depth using constant GF Low (no ramp, no ascent simulation).
 *
 * Static lookup: rounds the current dive ceiling at GF_low up to the stop grid.
 * {@link findFirstStop} is used instead, which simulates
 * the actual ascent so Schreiner-during-ascent loading is accounted for.
 *
 * @param {Object} tissuePressures - Map of compartment ID to tissue pressure (bar)
 * @param {number} gfLow - GF Low value (0-1)
 * @param {number} stopIncrement - Stop depth increment in meters (default 3m)
 * @returns {{depth: number, ambient: number, controllingCompartment: number}}
 */
export function getFirstStopDepth(
    tissuePressures,
    gfLow,
    stopIncrement = 3,
    surfacePressure = SURFACE_PRESSURE,
    pressurePerMeter = PRESSURE_PER_METER
) {
    const { ceilingDepth, controllingCompartment } = getDiveCeiling(
        tissuePressures, gfLow, surfacePressure, pressurePerMeter
    );
    
    // Round up to next stop increment
    const stopDepth = Math.ceil(ceilingDepth / stopIncrement) * stopIncrement;
    
    return {
        depth: stopDepth,
        ambient: getAmbientPressure(
            stopDepth, surfacePressure, pressurePerMeter
        ),
        controllingCompartment
    };
}

/**
 * Calculate ceiling depth at each time point from tissue loading results
 * Uses GF interpolation: GF Low at/below first stop, GF High at surface,
 * linearly interpolated during ascent.
 * 
 * @param {Object} results - Results from calculateTissueLoading()
 * @param {number} gfLow - GF Low value (0-1, where 1 = 100%)
 * @param {number} gfHigh - GF High value (0-1, where 1 = 100%)
 * @param {number|null} [providedPAnchor=null] - Pre-computed scheduler anchor
 * @returns {number[]} Array of ceiling depths in meters at each time point
 */
export function calculateCeilingTimeSeries(
    results, gfLow, gfHigh = gfLow, providedPAnchor = null
) {
    const { ceilingDepths } = calculateCeilingTimeSeriesDetailed(
        results, gfLow, gfHigh, providedPAnchor
    );
    return ceilingDepths;
}

/**
 * Calculate detailed ceiling data at each time point from tissue loading results
 * Returns both overall ceiling and per-compartment ceilings.
 * 
 * Uses pAnchor-based GF interpolation:
 * - Before ascent or when GF_max < GF_low: use GF Low
 * - At pAnchor (where GF_max = GF_low during ascent): begin GF ramp
 * - During ascent above pAnchor: interpolate toward GF High at surface
 * 
 * The pAnchor is computed ONCE (or supplied by the scheduler) and then held
 * fixed for the whole series. The GF is evaluated at the DIVER'S OWN ambient
 * pressure, whereas generateDecoSchedule evaluates it at the NEXT STOP'S
 * ambient pressure — so this series is one stop-step more conservative during
 * ascent, and it does not match the P-P corridor intersection during the
 * bottom phase. Both divergences are intentional and are documented in
 * wiki/Algo-06-Ceiling-Time-Series.md, "Three different ceilings".
 * 
 * @param {Object} results - Results from calculateTissueLoading()
 * @param {number} gfLow - GF Low value (0-1, where 1 = 100%)
 * @param {number} gfHigh - GF High value (0-1, where 1 = 100%)
 * @param {number} [providedPAnchor] - Pre-computed pAnchor from deco schedule (optional)
 * @returns {{ceilingDepths: number[], compartmentCeilings: Object, gfValues: number[], pAnchor: number}}
 *          ceilingDepths: overall ceiling at each time point
 *          compartmentCeilings: {compId: number[]} ceiling depth per compartment at each time point
 *          gfValues: GF used at each time point (for debugging)
 *          pAnchor: the GF Low anchor pressure used (bar)
 */
export function calculateCeilingTimeSeriesDetailed(results, gfLow, gfHigh = gfLow, providedPAnchor = null) {
    const ceilingDepths = [];
    const compartmentCeilings = {};
    const gfValues = [];
    const surfacePressure = results.surfacePressure ?? SURFACE_PRESSURE;
    const pressurePerMeter =
        results.pressurePerMeter ?? PRESSURE_PER_METER;
    
    // Initialize per-compartment ceiling arrays
    for (const compId of Object.keys(results.compartments)) {
        compartmentCeilings[compId] = [];
    }
    
    // Track state for pAnchor detection
    let maxDepthSeen = results.depthPoints[0];
    let previousDepth = results.depthPoints[0];
    let ascentStarted = false;
    let pAnchor = providedPAnchor;
    
    // Find max depth
    for (let i = 0; i < results.timePoints.length; i++) {
        if (results.depthPoints[i] > maxDepthSeen) {
            maxDepthSeen = results.depthPoints[i];
        }
    }
    
    // Find the LAST index where we're at max depth (start of ascent)
    // Use a small tolerance to handle floating point
    let ascentStartIndex = 0;
    const depthTolerance = 0.1; // meters
    for (let i = 0; i < results.timePoints.length; i++) {
        if (Math.abs(results.depthPoints[i] - maxDepthSeen) < depthTolerance) {
            ascentStartIndex = i;
        }
    }
    
    // If pAnchor is not provided, look for the first stop from there
    if (pAnchor === null) {
        const tissuesAtAscentStart = {};
        for (const compId of Object.keys(results.compartments)) {
            tissuesAtAscentStart[compId] = results.compartments[compId].pressures[ascentStartIndex];
        }
        const n2Fraction = results.n2Fractions ? results.n2Fractions[ascentStartIndex] : N2_FRACTION;
        ({ pAnchor } = findFirstStop(
            tissuesAtAscentStart, maxDepthSeen, n2Fraction, gfLow, gfHigh,
            surfacePressure, pressurePerMeter
        ));
    }
    
    // Process each time point
    for (let i = 0; i < results.timePoints.length; i++) {
        const currentDepth = results.depthPoints[i];
        const currentAmbient = results.ambientPressures[i];
        
        // Get tissue pressures at this time point
        const tissuePressures = {};
        for (const compId of Object.keys(results.compartments)) {
            tissuePressures[compId] = results.compartments[compId].pressures[i];
        }
        
        // Detect start of ascent (depth decreasing from maximum)
        const isAscending = currentDepth < previousDepth;
        if (isAscending && !ascentStarted && currentDepth < maxDepthSeen) {
            ascentStarted = true;
        }
        
        // Determine which GF to use (pAnchor-based ramp)
        let gf;
        if (pAnchor <= surfacePressure + 1e-9) {
            gf = gfHigh;
        } else if (!ascentStarted || currentAmbient >= pAnchor) {
            // Not yet ascending or at/deeper than pAnchor: use GF Low
            gf = gfLow;
        } else {
            // During ascent above pAnchor: interpolate GF
            gf = interpolateGF(currentAmbient, pAnchor, gfLow, gfHigh, surfacePressure);
        }
        gfValues.push(gf);
        
        // Calculate ceiling for each compartment using the active GF
        let maxCeilingDepth = 0;
        for (const comp of COMPARTMENTS) {
            const tissueP = tissuePressures[comp.id];
            const ceilingPressure = getCompartmentCeiling(tissueP, comp.aN2, comp.bN2, gf);
            // Convert to depth (0 if can surface)
            const ceilingDepth = Math.max(
                0,
                (ceilingPressure - surfacePressure) / pressurePerMeter
            );
            compartmentCeilings[comp.id].push(ceilingDepth);
            if (ceilingDepth > maxCeilingDepth) {
                maxCeilingDepth = ceilingDepth;
            }
        }
        
        ceilingDepths.push(maxCeilingDepth);
        previousDepth = currentDepth;
    }
    
    return { ceilingDepths, compartmentCeilings, gfValues, pAnchor };
}
