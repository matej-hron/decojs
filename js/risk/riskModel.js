/**
 * The DCS risk models written out step by step, for the page that explains them (lab/risk-model.html).
 *
 * The site's results come from the `risk` function of the Rust library. This module repeats its equations
 * (`src/risk.rs`) because the page changes what the library keeps fixed: the gas pressure missing in the
 * papers, the kinetics of one tissue and the gains. Tests hold the two together.
 */

/** Bar in a foot of sea water: the reports count 33 to an atmosphere. */
export const FSW = 1.01325 / 33;
const AIR_N2 = 0.7902;
/** Minutes after surfacing for which the models count risk. */
const COUNTED_AFTER = 1440;

/**
 * Published constants. Tissues go from the fastest. `crossover` belongs to the middle tissue: above ambient
 * pressure plus this it empties along a straight line. Pressures in fsw, times in minutes, gains per minute.
 */
export const MODELS = {
    parker1992: {
        name: 'Parker 1992', metabolic: 4.3, timeConstants: [1.47, 50.8, 487.6], gains: [4.3e-3, 1.1e-4, 1.0e-3],
        crossover: 1.06, thresholds: [0, 0, 1.75], learned: 8, dives: 2383, cases: 131
    },
    howle2017: {
        name: 'Howle 2017', metabolic: 2.8, timeConstants: [1.593, 184.1, 535.7], gains: [3.290e-3, 3.908e-4, 2.727e-4],
        crossover: 0.259, thresholds: [0, 0, 0], learned: 7, dives: 3322, cases: 190
    }
};

/**
 * Gas in a tissue after `minutes`.
 * @param {number|null} crossover - bar above ambient, null for a tissue that always empties exponentially
 */
export function tissueAfter(before, breathed, ambient, minutes, timeConstant, crossover) {
    const fraction = minutes / timeConstant;
    const exponential = (from, part) => breathed + (from - breathed) * Math.exp(-part);
    if (crossover === null) return exponential(before, fraction);
    const limit = ambient + crossover;
    if (before <= limit || breathed >= limit) return exponential(before, fraction);
    const straight = before - (limit - breathed) * fraction;
    return straight >= limit ? straight : exponential(limit, fraction - (before - limit) / (limit - breathed));
}

/**
 * Follows a dive and the day after it. Every list of the result has one entry per moment (`breathed` is the
 * pressure the tissues head for: inspired nitrogen plus the metabolic gases), and the last three
 * hold one number per tissue.
 * @param {{waypoints: Array, gases: Array, surfacePressure?: number, pressurePerMetre?: number}} dive
 * @param {number} [metabolic] - fsw of oxygen and carbon dioxide in the tissues
 */
export function followDive({ waypoints, gases, surfacePressure = 1.01325, pressurePerMetre = 0.1 }, model, metabolic = model.metabolic) {
    const surfacing = waypoints.at(-1).time;
    const end = surfacing + COUNTED_AFTER;
    const extra = metabolic * FSW;
    const pressureAt = depth => surfacePressure + depth * pressurePerMetre;
    let reached = 0;
    let gas = gases[0];
    const reach = time => {
        while (reached < waypoints.length && waypoints[reached].time <= time) {
            gas = gases.find(({ id }) => id === waypoints[reached].gasId) ?? gas;
            reached += 1;
        }
    };
    const depthAt = time => {
        if (time > surfacing) return 0;
        let next = reached;
        while (next < waypoints.length && waypoints[next].time <= time) next += 1;
        const from = waypoints[Math.max(next, 1) - 1];
        const to = waypoints[next];
        return to ? from.depth + (to.depth - from.depth) * (time - from.time) / (to.time - from.time) : from.depth;
    };
    reach(0);
    let time = 0;
    let ambient = pressureAt(depthAt(0));
    let pressures = [0, 0, 0].fill(AIR_N2 * surfacePressure + extra);
    let hazards = [0, 0, 0];
    let accumulated = [0, 0, 0];
    const result = { surfacing, times: [0], ambient: [ambient], breathed: [gas.n2 * ambient + extra], pressures: [pressures], hazards: [hazards], accumulated: [accumulated] };
    while (time < end) {
        const next = Math.min(time + (time - surfacing < 15 ? 0.1 : 5), waypoints[reached]?.time ?? Infinity, end);
        const minutes = next - time;
        const ambientNext = pressureAt(depthAt(next));
        const middle = (ambient + ambientNext) / 2;
        const breathed = (time > surfacing ? AIR_N2 : gas.n2) * middle + extra;
        pressures = pressures.map((before, i) => tissueAfter(
            before, breathed, middle, minutes, model.timeConstants[i], i === 1 ? model.crossover * FSW : null
        ));
        const now = pressures.map((gasNow, i) => model.gains[i] * Math.max(gasNow - ambientNext - model.thresholds[i] * FSW, 0) / ambientNext);
        accumulated = accumulated.map((sum, i) => sum + (hazards[i] + now[i]) / 2 * minutes);
        hazards = now;
        time = next;
        ambient = ambientNext;
        reach(time);
        result.times.push(time);
        result.ambient.push(ambient);
        result.breathed.push((time > surfacing ? AIR_N2 : gas.n2) * ambient + extra);
        result.pressures.push(pressures);
        result.hazards.push(hazards);
        result.accumulated.push(accumulated);
    }
    result.probability = probabilityOf(accumulated);
    return result;
}

const sum = values => values.reduce((total, value) => total + value, 0);

/** Probability that belongs to a risk summed up in every tissue. */
export const probabilityOf = accumulated => -Math.expm1(-sum(accumulated));

// ---- Learning the gains -------------------------------------------------------------------------------------

/**
 * What the gains multiply in the risk of a no-stop air dive, per tissue. The rest of the model stays, so an
 * attempt with other gains needs no new dive.
 */
export function squareDiveDoses({ depth, bottomTime, ascentRate, descentRate }, model) {
    const metres = depth * FSW / 0.1;
    const down = Math.min(depth / descentRate, bottomTime);
    const { accumulated } = followDive({
        waypoints: [
            { time: 0, depth: 0 }, { time: down, depth: metres }, { time: bottomTime, depth: metres },
            { time: bottomTime + depth / ascentRate, depth: 0 }
        ],
        gases: [{ id: 'air', n2: AIR_N2 }]
    }, model);
    return accumulated.at(-1).map((risk, i) => risk / model.gains[i]);
}

/** Error of one forecast: minus the logarithm of the probability given to what really happened. */
export const forecastError = (probability, divers, cases) => (divers - cases) * -Math.log1p(-probability)
    + (cases ? cases * -Math.log(probability) : 0);

/** @param {Array<{doses: number[], divers: number, cases: number}>} dives */
export const errorOf = (dives, gains) => sum(dives.map(dive => forecastError(chance(dive, gains), dive.divers, dive.cases)));
export const expectedCases = (dives, gains) => sum(dives.map(dive => dive.divers * chance(dive, gains)));

// A tissue that never had too much gas still can't promise a zero: one case would make the error infinite
const chance = ({ doses }, gains) => -Math.expm1(-Math.max(sum(doses.map((dose, i) => dose * gains[i])), 1e-12));

/**
 * One step downhill by Marquardt's method, the kind Parker used: slope and curvature say where the bottom should be,
 * and the damping shortens the step until the error really falls.
 * @param {number[]} free - indexes of the gains that may move; none falls below zero
 * @returns {number[]} the same array when no step helps
 */
export function learningStep(dives, gains, free) {
    const slope = gains.map(() => 0);
    const curve = gains.map(() => gains.map(() => 0));
    for (const dive of dives) {
        const p = chance(dive, gains);
        for (const i of free) {
            slope[i] += (dive.divers - dive.cases) * dive.doses[i] - dive.cases * dive.doses[i] * (1 - p) / p;
            for (const j of free) curve[i][j] += dive.cases * dive.doses[i] * dive.doses[j] * (1 - p) / p ** 2;
        }
    }
    const moving = free.filter(i => curve[i][i] > 0 && (gains[i] > 0 || slope[i] < 0));
    if (!moving.length) return gains;
    const before = errorOf(dives, gains);
    for (let damping = 0; damping < 1e9; damping = damping ? damping * 10 : 1e-3) {
        const step = solve(moving.map((i, row) => moving.map((j, column) => curve[i][j] * (row === column ? 1 + damping : 1))), moving.map(i => -slope[i]));
        const next = [...gains];
        moving.forEach((i, k) => { next[i] = Math.max(gains[i] + step[k], 0); });
        if (errorOf(dives, next) < before - 1e-9) return next;
    }
    return gains;
}

/** Gaussian elimination. */
function solve(matrix, right) {
    const rows = matrix.map((row, i) => [...row, right[i]]);
    const size = rows.length;
    for (let i = 0; i < size; i += 1) {
        for (let j = i + 1; j < size; j += 1) {
            const factor = rows[j][i] / rows[i][i];
            for (let k = i; k <= size; k += 1) rows[j][k] -= factor * rows[i][k];
        }
    }
    const result = [];
    for (let i = size - 1; i >= 0; i -= 1) {
        let value = rows[i][size];
        for (let j = i + 1; j < size; j += 1) value -= rows[i][j] * result[j];
        result[i] = value / rows[i][i];
    }
    return result;
}
