/**
 * Dives as the SPČR/CMAS 2018 tables prescribe them (sandbox/deco-table.html), in the form the risk models take,
 * and the link that carries them to lab/risk.html.
 *
 * One dive is { depth, time, stop, interval }: real depth (m) and bottom time (min, from leaving the surface to
 * the start of the ascent), minutes at 5 m (0 for a dive that isn't deeper) and, for a repetitive dive, minutes at the surface before it.
 */

const DESCENT = 20; // m/min, as in the sandbox
const ASCENT = 10;  // m/min, prescribed by the guide to the tables
const STOP_DEPTH = 5;
/** Minutes at 5 m after a dive without decompression. */
export const SAFETY_STOP = 3;

const AIR = { id: 'air', name: 'Air', o2: 0.21, n2: 0.79 };

/** The dives of a plan found in the tables: `{ depth, time, si, result }` with `result` from lookupDive(). */
export const tablePlan = dives => dives.map(({ depth, time, si, result }) => ({
    depth, time, interval: si ?? 0,
    stop: depth <= STOP_DEPTH ? 0 : result.isDeco ? result.cell.stop5m : SAFETY_STOP
}));

/** One dive, or a series with the surface intervals in between, for analyseDive() and riskEstimate(). */
export function tableDives(plan) {
    const waypoints = [{ time: 0, depth: 0 }];
    const go = (minutes, depth) => waypoints.push({ time: waypoints.at(-1).time + minutes, depth });
    for (const { depth, time, stop, interval } of plan) {
        if (interval > 0) go(interval, 0);
        const down = Math.min(depth / DESCENT, time);
        go(down, depth);
        if (time > down) go(time - down, depth);
        if (stop > 0) {
            go((depth - STOP_DEPTH) / ASCENT, STOP_DEPTH);
            go(stop, STOP_DEPTH);
        }
        go((stop > 0 ? STOP_DEPTH : depth) / ASCENT, 0);
    }
    return { waypoints, gases: [AIR], gfLow: 100, gfHigh: 100 };
}

/** '30-20-3_60-18-20-3': depth, time and stop of the first dive, then interval, depth, time and stop of each next one. */
export const encodeTablePlan = plan => plan
    .map(({ depth, time, stop, interval }, i) => [...(i ? [interval] : []), depth, time, stop].join('-')).join('_');

/** @returns {Array|null} null when the text isn't a plan the tables could give */
export function decodeTablePlan(text) {
    if (!/^\d+-\d+-\d+(_\d+-\d+-\d+-\d+){0,4}$/.test(text ?? '')) return null;
    const plan = text.split('_').map((part, i) => {
        const numbers = part.split('-').map(Number);
        const [interval, depth, time, stop] = i ? numbers : [0, ...numbers];
        return { depth, time, stop, interval };
    });
    const inTables = ({ depth, time, stop, interval }, i) => depth >= 1 && depth <= 40 && time >= 1 && time <= 200
        && (depth > STOP_DEPTH ? stop >= 1 && stop <= 120 : stop === 0) && (i === 0 || (interval >= 10 && interval <= 1440));
    return plan.every(inTables) ? plan : null;
}
