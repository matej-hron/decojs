/**
 * Dives for the DCS risk experiment (lab/risk.html) and their two views: Bühlmann's ceiling and the
 * statistical risk models. All calculations are in the Rust library; this module only asks and reshapes.
 */

import { getDiveSetupPressurePerMeter, getDiveSetupSurfacePressure } from '../diveSetup.js';
import { waterOf } from '../deco/library.js';
import { risk, simulate } from '../deco/library/start.js';

/** Trial schedules are in feet of sea water, 33 to an atmosphere; the library takes metres of 0.1 bar. */
export const METRES_PER_FSW = 10.1325 / 33;

export const RISK_MODELS = ['parker1992', 'howle2017'];

const AIR = { id: 'air', name: 'Air', o2: 0.21, n2: 0.79 };

/**
 * The dive that explains the model to a reader without their own: 30 m, 40 min on air, as the site's planner
 * gives it for GF 60/90 (tests compare them). On all its stops Parker's middle tissue is on the straight line.
 */
export const EXAMPLE_DIVE = {
    waypoints: [[0, 0], [1.5, 30], [40, 30], [42.1, 9], [45.1, 9], [45.4, 6], [52.4, 6], [52.7, 3], [68.7, 3], [69, 0]]
        .map(([time, depth]) => ({ time, depth })),
    gases: [AIR],
    gfLow: 60,
    gfHigh: 90
};

/**
 * The two schedules the US Navy compared in NEDU TR 11-06: 170 fsw for 30 minutes on air and the same
 * 174 minutes of stops, once shallow and once deep. Stops are [fsw, minutes]. The trial was stopped at 11 DCS
 * on the deep stops; the report's review excluded one and counts 10.
 */
export const NEDU_TRIAL = {
    shallow: { stops: [[40, 9], [30, 20], [20, 52], [10, 93]], divers: 192, dcs: 3 },
    deep: { stops: [[70, 12], [60, 17], [50, 15], [40, 18], [30, 23], [20, 17], [10, 72]], divers: 198, dcs: 10 }
};

/** @param {'shallow'|'deep'} which */
export function neduDive(which) {
    const depth = 170, bottomTime = 30, down = 60, up = 30;
    const points = [[0, 0], [depth / down, depth], [bottomTime, depth]];
    let time = bottomTime;
    let from = depth;
    for (const [level, minutes] of NEDU_TRIAL[which].stops) {
        time += (from - level) / up;
        points.push([time, level], [time + minutes, level]);
        time += minutes;
        from = level;
    }
    points.push([time + from / up, 0]);
    return {
        waypoints: points.map(([t, fsw]) => ({ time: t, depth: fsw * METRES_PER_FSW })),
        gases: [AIR],
        gfLow: 100,
        gfHigh: 100
    };
}

/** The risk models know only nitrogen and oxygen. */
export const hasHelium = setup => setup.gases.some(gas => gas.he > 0);

/** The first dive of a setup from DiveSetupEditor, with `extraStop` more minutes at the last stop. */
export function setupDive({ gases, dives, gfLow, gfHigh, algorithm, environment }, extraStop = 0) {
    return {
        waypoints: lengthenLastStop(dives[0].waypoints, extraStop),
        gases: gases.map(({ id, name, o2, n2 }) => ({ id, name, o2, n2 })),
        gfLow,
        gfHigh,
        variant: algorithm?.at(-1),
        environment: {
            surfacePressure: getDiveSetupSurfacePressure({ environment }),
            ...waterOf(getDiveSetupPressurePerMeter({ environment }))
        }
    };
}

/** Partial pressure of oxygen in the first gas at the deepest point, bar. */
export function oxygenAtDepth(setup) {
    const depth = Math.max(...setup.dives[0].waypoints.map(point => point.depth));
    return setup.gases[0].o2 * (getDiveSetupSurfacePressure(setup) + depth * getDiveSetupPressurePerMeter(setup));
}

/** @returns {Array} the same waypoints when there is no stop to lengthen */
export function lengthenLastStop(waypoints, minutes) {
    const leaving = waypoints.length - 2;
    const isStop = leaving > 2 && waypoints[leaving].depth === waypoints[leaving - 1].depth;
    if (!isStop || !(minutes > 0)) return waypoints;
    return waypoints.map((point, i) => (i >= leaving ? { ...point, time: point.time + minutes } : point));
}

/** Probability of DCS by each model, 0 to 1. */
export function riskEstimate({ waypoints, gases, environment }) {
    const answer = risk({ waypoints, gases, environment });
    return Object.fromEntries(RISK_MODELS.map(id => [id, answer[id].probability]));
}

/** Everything the page draws about one dive. Probabilities from 0 to 1, rates in percent per hour. */
export function analyseDive({ waypoints, gases, gfLow, gfHigh, variant, environment }) {
    const buhlmann = simulate({ waypoints, gases, settings: { gfLow, gfHigh, variant, environment } });
    const answer = risk({ waypoints, gases, environment });
    const surfacing = waypoints.at(-1).time;
    // In a series of dives the surface intervals count as after surfacing too
    const atSurface = answer.times.map(time => waypoints.some((point, i) =>
        i > 0 && !point.depth && !waypoints[i - 1].depth && time > waypoints[i - 1].time + 1e-9 && time <= point.time + 1e-9) || time > surfacing + 1e-9);
    return {
        surfacing,
        profile: { times: buhlmann.times, depths: buhlmann.depths, ceilings: buhlmann.ceilings },
        peakGf: buhlmann.summary.peakGf?.value ?? 0,
        times: answer.times,
        models: Object.fromEntries(RISK_MODELS.map(id => [id, modelView(answer[id], atSurface)]))
    };
}

function modelView({ probability, compartments }, atSurface) {
    const count = compartments[0].hazards.length;
    const sum = key => Array.from({ length: count }, (_, i) => compartments.reduce((total, c) => total + c[key][i], 0));
    const accumulated = sum('accumulated');
    const total = accumulated.at(-1);
    return {
        probability,
        /** Probability that DCS has shown up by each moment. */
        probabilities: accumulated.map(hazard => 1 - Math.exp(-hazard)),
        /** How much of the whole risk comes after surfacing, 0 to 1. */
        shareAfterSurfacing: total > 0 ? accumulated.reduce((sum, hazard, i) => (atSurface[i] ? sum + hazard - accumulated[i - 1] : sum), 0) / total : 0,
        tissues: compartments.map(c => ({
            halfTime: c.halfTime,
            rates: c.hazards.map(hazard => hazard * 6000),
            share: total > 0 ? c.accumulated.at(-1) / total : 0
        })),
        rates: sum('hazards').map(hazard => hazard * 6000)
    };
}

/**
 * Top of the rate chart. The fastest tissue peaks for about a minute after an ascent, many times higher
 * than anything else, so the chart follows the slower tissues and cuts that peak off.
 * `step` is the height of one square of the grid and `max` is a whole number of them.
 * @returns {{max: number, step: number, peak: number, cut: boolean}} percent per hour
 */
export function rateScale({ tissues, rates }) {
    const highest = values => values.reduce((a, b) => Math.max(a, b), 0);
    const slower = highest(rates.map((_, i) => tissues[1].rates[i] + tissues[2].rates[i]));
    const peak = highest(rates);
    const limit = Math.max(Math.min(slower * 1.6, peak * 1.1), 0.1);
    const step = gridStep(limit, 5);
    const max = Math.ceil(limit / step - 1e-9) * step;
    return { max, step, peak, cut: peak > max };
}

/** The smallest of 1, 2, 5, 10, 20, 50... (and 0.5, 0.2...) that divides `length` into at most `count` parts. */
export function gridStep(length, count) {
    const power = 10 ** Math.floor(Math.log10(length / count));
    return [1, 2, 5, 10].map(n => (power < 1 ? n / Math.round(1 / power) : n * power)).find(step => length / step <= count + 1e-9);
}

/** Linear value at `time` of a curve with increasing `times`. */
export function valueAt(times, values, time) {
    let low = 0;
    let high = times.length - 1;
    if (time <= times[0]) return values[0];
    if (time >= times[high]) return values[high];
    while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (times[middle] <= time) low = middle; else high = middle;
    }
    const span = times[high] - times[low];
    return span > 0 ? values[low] + (values[high] - values[low]) * (time - times[low]) / span : values[high];
}
