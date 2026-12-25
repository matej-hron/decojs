/**
 * Decompression Model — NDL and decompression schedule generation, answered by the Rust library.
 */

import { ASCENT_SPEED, DESCENT_SPEED, N2_FRACTION, PRESSURE_PER_METER, SURFACE_PRESSURE } from './constants.js';
import { DECISION_AUDIT_VERSION, DECO_MODES, DECO_STOP_MAX_MINUTES, DecoCapExceededError, getDecoMode } from './config.js';
import { librarySettings, toList } from './library.js';
import { ndl, schedule } from './library/start.js';

/**
 * Calculate No-Decompression Limit (NDL) for a given depth
 * NDL is the maximum bottom time where you can ascend directly to surface
 * without required decompression stops.
 * 
 * Uses binary search to find maximum time where ceiling = 0 (surface).
 * A no-decompression ascent is simulated to the surface on the bottom gas and
 * checked there with GF High, matching Decotengu's NDL-ascent convention.
 * 
 * @param {number} depth - Depth in meters
 * @param {number} n2Fraction - N2 fraction in gas (default 0.79 for air)
 * @param {number} gfHigh - GF High as decimal (0-1), applied at the surface
 * @param {Object.<string, number>|null} [initialTissuePressures] - Optional per-compartment
 *   N2 pressure (bar) to seed the descent start from (repetitive-dive pre-saturation);
 *   when null/omitted, starts from surface equilibrium (unchanged behaviour).
 * @returns {{ndl: number, ndlExact: number, ndlAtDepth: number, ndlAtDepthExact: number,
 *   controllingCompartment: number, descentTime: number}} `ndl` is the no-decompression
 *   limit as dive tables report it — the maximum bottom time measured from leaving the
 *   surface, descent included — so it can be compared with (or assigned to) a bottom time
 *   directly. `ndlAtDepth` is the same limit counted only from arrival at depth.
 */
export function calculateNDL(
    depth, n2Fraction = N2_FRACTION, gfHigh = 1.0,
    initialTissuePressures = null, surfacePressure = SURFACE_PRESSURE,
    pressurePerMeter = PRESSURE_PER_METER
) {
    // At the surface there is no limit and no descent
    const descentTime = Math.max(0, depth) / DESCENT_SPEED;
    const answer = ndl({
        depth: Math.max(0, depth),
        n2: n2Fraction,
        startTissues: initialTissuePressures && toList(initialTissuePressures),
        settings: librarySettings({ surfacePressure, pressurePerMeter, gfHigh })
    });
    const ndlExact = answer.ndlExact ?? Infinity;
    const ndlAtDepthExact = Math.max(0, ndlExact - descentTime); // 0 when even the descent is too much
    return {
        ndl: answer.ndl ?? Infinity,
        ndlExact,                       // Exact total, from the start of the dive
        ndlAtDepth: Math.floor(ndlAtDepthExact),
        ndlAtDepthExact,                // Time at depth after the descent
        controllingCompartment: answer.controllingCompartment,
        descentTime
    };
}

/**
 * Generate a decompression schedule from current tissue state
 * Returns the stops needed to safely reach the surface.
 *
 * Gas switch convention:
 * - When deco stops are required: switches occur on arrival at a stop depth,
 *   before waiting begins. The ceiling check during ascent uses the current gas;
 *   after arrival and switch, subsequent waiting uses the new gas.
 * - When no deco stops are required (NDL dive): switches occur mid-ascent at
 *   the gas's MOD (rounded to 3m grid). This allows using richer gases during
 *   ascent even without mandatory stops.
 *
 * GF interpolation (pAnchor-based): The pAnchor is the ambient pressure during
 * ascent where GF_max first equals GF_low. The GF ramp runs from gfLow at pAnchor
 * to gfHigh at the surface. This is the correct Bühlmann + GF implementation.
 *
 * @param {Object} tissuePressures - Current tissue pressures by compartment ID
 * @param {number} currentDepth - Current depth in meters (ascent start)
 * @param {number} n2Fraction - N2 fraction in current gas
 * @param {number} gfLow - GF Low (0-1)
 * @param {number} gfHigh - GF High (0-1)
 * @param {Array} [gases] - Available gases for switching [{id, n2, o2, name, mod}]
 * @param {Object} [options] - Additional options
 * @param {boolean} [options.audit=false] - Include structured decision events
 * @param {boolean} [options.alignRuntimeDepartures=false] - Align Standard-mode departures to whole absolute runtime minutes
 * @param {number} [options.runtimeStart] - Absolute runtime at the start of the ascent
 * @returns {{stops: Array<{depth: number, time: number, gas: string, departureRuntime?: number}>, gasSwitches: Array<{depth: number, gas: string, gasId: string}>, totalTime: number, totalAscentTime: number, pAnchor: number, anchorDepth: number, decisionAudit?: Object}}
 */
export function generateDecoSchedule(
    tissuePressures, currentDepth, n2Fraction, gfLow, gfHigh,
    gases = null, options = {}
) {
    const surfacePressure = options.surfacePressure ?? SURFACE_PRESSURE;
    const pressurePerMeter = options.pressurePerMeter ?? PRESSURE_PER_METER;
    const mode = getDecoMode(options);
    const timed = Number.isFinite(options.runtimeStart);
    const wholeMinutes = mode === DECO_MODES.STANDARD && options.alignRuntimeDepartures === true && timed;
    const departures = stops => (wholeMinutes ? withDepartures(stops, currentDepth, options.runtimeStart) : stops);

    let answer;
    try {
        answer = schedule({
            tissues: toList(tissuePressures),
            depth: currentDepth,
            runTime: timed ? options.runtimeStart : 0,
            gases: [currentGas(gases?.[0], n2Fraction), ...(gases ?? []).slice(1).filter(isUsable)],
            settings: librarySettings({
                surfacePressure, pressurePerMeter, gfLow, gfHigh, mode, wholeMinutes,
                gasSwitchTime: options.gasSwitchTime
            })
        });
    } catch (error) {
        if (error.name !== 'StopTooLong') throw error;
        throw new DecoCapExceededError(error.depth, departures(error.stopsSoFar), DECO_STOP_MAX_MINUTES);
    }

    const { anchorDepth, pAnchor, gasSwitches, decisions } = answer;
    const totalAscentTime = currentDepth / ASCENT_SPEED;
    return {
        stops: departures(answer.stops),
        gasSwitches,
        totalTime: totalAscentTime + answer.stops.reduce((sum, stop) => sum + stop.time, 0),
        totalAscentTime,
        pAnchor,
        anchorDepth,
        ...(options.audit && {
            decisionAudit: {
                version: DECISION_AUDIT_VERSION,
                mode,
                startDepth: currentDepth,
                ...(timed && { runtimeStart: options.runtimeStart }),
                gfLow,
                gfHigh,
                surfacePressure,
                events: decisions.map(({ runtime, ...event }) => (timed ? { ...event, runtime } : event)),
                anchorDepth,
                pAnchor
            }
        })
    };
}

/** The gas breathed at the start: its nitrogen counts, whatever the first gas of the list says. */
function currentGas(first, n2Fraction) {
    const o2 = first && first.o2 + n2Fraction <= 1 ? first.o2 : 1 - n2Fraction;
    return { id: first?.id ?? 'bottom', name: first?.name ?? 'Bottom Gas', o2, n2: n2Fraction };
}

/** Decompression gases with an impossible mix are left out, as if the diver didn't carry them. */
function isUsable({ o2, n2 }) {
    return o2 > 0 && n2 >= 0 && n2 <= 1 && o2 + n2 <= 1.001;
}

/** Adds the run time on leaving to every stop. The clock runs in tenths of a minute. */
function withDepartures(stops, depth, runtime) {
    const toTenths = minutes => Math.round(minutes * 10) / 10;
    return stops.map(stop => {
        runtime = toTenths(toTenths(runtime + (depth - stop.depth) / ASCENT_SPEED) + stop.time);
        depth = stop.depth;
        return { ...stop, departureRuntime: runtime };
    });
}
