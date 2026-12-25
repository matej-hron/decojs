/**
 * Decompression Model — full dive profile tissue loading.
 *
 * Extracted verbatim from js/decoModel.js; js/decoModel.js re-exports the
 * public surface so existing importers are unaffected.
 */

import { COMPARTMENTS } from '../tissueCompartments.js';
import { N2_FRACTION, PRESSURE_PER_METER, SURFACE_PRESSURE } from './constants.js';
import { getAlveolarN2Pressure } from './gasKinetics.js';
import { librarySettings, toList } from './library.js';
import { loading } from './library/start.js';

/**
 * Process a dive profile and calculate tissue loading over time
 * Supports multi-gas diving with gas switches at waypoints
 * 
 * @param {Array<{time: number, depth: number, gasId?: string}>} profile - Dive profile waypoints
 *        time in minutes, depth in meters, optional gasId for gas switches
 * @param {number} surfaceInterval - Additional surface time after dive (minutes)
 * @param {Object} options - Additional options
 * @param {Array<Object>} [options.gases] - Array of available gases with {id, name, o2, n2, he}
 * @param {number} [options.n2Fraction] - Legacy: single N2 fraction (used if gases not provided)
 * @returns {Object} Calculation results with time series data
 */
export function calculateTissueLoading(profile, surfaceInterval = 60, options = {}) {
    if (!profile || profile.length < 2) {
        throw new Error("Profile must have at least 2 waypoints");
    }

    // Handle gas configuration
    const gases = options.gases || null;
    const defaultN2Fraction = options.n2Fraction || N2_FRACTION;
    const surfacePressure = options.surfacePressure ?? SURFACE_PRESSURE;
    const pressurePerMeter =
        options.pressurePerMeter ?? PRESSURE_PER_METER;
    
    // Initialize results
    const results = {
        timePoints: [],       // Time in minutes
        depthPoints: [],      // Depth at each time point
        ambientPressures: [], // Ambient pressure at each time point
        alveolarN2Pressures: [], // Alveolar N2 pressure (what tissues equilibrate towards)
        n2Fractions: [],      // N2 fraction at each time point (for multi-gas)
        gasNames: [],         // Gas name at each time point
        gasSwitches: [],      // Array of {time, depth, gasName} for gas switch events
        compartments: {},     // Tissue pressures per compartment
        surfacePressure,      // Surface pressure used for this calculation
        pressurePerMeter      // Hydrostatic pressure increase per metre
    };

    // Track gas switches - only detect explicit gasId changes
    if (gases && gases.length > 0) {
        let currentGasId = profile[0].gasId || gases[0].id;
        for (let i = 1; i < profile.length; i++) {
            const wp = profile[i];
            // Only trigger switch if gasId is explicitly set AND different
            if (wp.gasId && wp.gasId !== currentGasId) {
                const prevGas = gases.find(g => g.id === currentGasId) || gases[0];
                const newGas = gases.find(g => g.id === wp.gasId) || gases[0];
                results.gasSwitches.push({
                    time: wp.time,
                    depth: wp.depth,
                    fromGasName: prevGas.name,
                    gasName: newGas.name,
                    gasId: wp.gasId
                });
                currentGasId = wp.gasId;
            }
        }
    }

    // Initialize compartment data
    COMPARTMENTS.forEach(comp => {
        results.compartments[comp.id] = {
            halfTime: comp.halfTime,
            label: comp.label,
            color: comp.color,
            pressures: []    // N2 pressure at each time point
        };
    });

    const known = new Set(gases?.map(gas => gas.id));
    const breathed = gases?.length ? gases : [{ id: 'gas', name: 'Air', n2: defaultN2Fraction }];
    const { initialTissuePressures } = options;
    const curves = loading({
        waypoints: inOrder(profile).map(({ time, depth, gasId }) =>
            // A gas that isn't on the list counts as the first one
            ({ time, depth, gasId: gasId && (known.has(gasId) ? gasId : breathed[0].id) })),
        // Only nitrogen loads the tissues, so the rest can count as oxygen
        gases: breathed.map(({ id, name, n2 }) => ({ id, name, o2: 1 - n2, n2 })),
        surfaceInterval,
        // Default: surface saturation on air, whatever the first gas
        startTissues: initialTissuePressures && toList(initialTissuePressures),
        settings: librarySettings({ surfacePressure, pressurePerMeter })
    });

    results.timePoints = curves.times;
    results.depthPoints = curves.depths;
    results.ambientPressures = curves.ambientPressures;
    results.n2Fractions = curves.n2Fractions;
    results.alveolarN2Pressures = curves.ambientPressures
        .map((ambient, i) => getAlveolarN2Pressure(ambient, curves.n2Fractions[i]));
    results.gasNames = gasNamesAt(curves.times, profile, gases);
    COMPARTMENTS.forEach((comp, i) => {
        results.compartments[comp.id].pressures = curves.compartments[i];
    });
    return results;
}

/**
 * A bottom time shorter than the descent, or a half-edited row, puts a waypoint before the previous one.
 * It then happens right after that one.
 */
function inOrder(profile) {
    let latest = 0;
    return profile.map(waypoint => {
        latest = Math.max(latest, waypoint.time);
        return { ...waypoint, time: latest };
    });
}

/** Name of the gas breathed at every time, 'Air' after the dive. */
function gasNamesAt(times, profile, gases) {
    if (!gases?.length) return times.map(() => 'Air');
    const end = profile.at(-1).time;
    let next = 0;
    let gasId = gases[0].id;
    return times.map(time => {
        if (time > end) return 'Air';
        for (; next < profile.length && profile[next].time <= time; next += 1) {
            gasId = profile[next].gasId || gasId;
        }
        return (gases.find(gas => gas.id === gasId) ?? gases[0]).name;
    });
}
