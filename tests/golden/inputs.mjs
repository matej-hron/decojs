/**
 * What the golden files cover: for each file, a list of { op, args } (see operations.mjs).
 * Add cases here, then run `node scripts/record-golden.mjs`.
 */

import { COMPARTMENTS } from '../../js/tissueCompartments.js';

const mix = o2 => ({ id: `ean${o2}`, name: o2 === 100 ? 'O2' : `EAN${o2}`, o2: o2 / 100, n2: (100 - o2) / 100, cylinderVolume: 12, startPressure: 200 });
const AIR = { id: 'air', name: 'Air', o2: 0.2098, n2: 0.7902, cylinderVolume: 24, startPressure: 200 };
const [EAN32, EAN36, EAN50, EAN80, O2] = [32, 36, 50, 80, 100].map(mix);

const ALTITUDE = { altitude: 1500, waterType: 'fresh' };
const SEA = { altitude: 0, waterType: 'sea' };
const GF_PAIRS = [[100, 100], [85, 85], [30, 70], [50, 80], [20, 90]];

/** All combinations of the given lists, as objects. */
function grid(lists) {
    return Object.entries(lists).reduce(
        (rows, [key, values]) => rows.flatMap(row => values.map(value => ({ ...row, [key]: value }))), [{}]
    );
}

const cases = (op, rows) => rows.map(args => ({ op, args }));

/** Tissue states with a fast, a slow and an even load. */
const TISSUES = [
    COMPARTMENTS.map(() => 0.7511),
    COMPARTMENTS.map((_, i) => 3.2 - i * 0.15),
    COMPARTMENTS.map((_, i) => 0.8 + i * 0.09)
];

const formulas = () => [
    ...cases('surfacePressure', grid({ altitude: [0, 300, 1000, 1500, 2500, 4000] })),
    ...cases('pressurePerMeter', grid({ waterType: ['standard', 'fresh', 'sea'] })),
    ...cases('ambientPressure', grid({ depth: [0, 0.1, 3, 18, 40, 100], environment: [null, ALTITUDE, SEA] })),
    ...cases('partialPressure', grid({ depth: [0, 21, 40], fraction: [0.2098, 0.32, 1] })),
    ...cases('alveolarN2', grid({ ambient: [0.75, 1.01325, 4, 7], n2: [0, 0.5, 0.68, 0.7902] })),
    ...cases('haldane', grid({ start: [0.75, 3], alveolar: [0, 0.75, 3.1], time: [0, 0.1, 1, 30, 600], halfTime: [4, 5, 27, 635] })),
    ...cases('schreiner', grid({ start: [0.75, 2.5], alveolar: [0.75, 3.1], rate: [-0.8, 0.1, 1.6], time: [0, 0.3, 2], halfTime: [4, 5, 27, 635] })),
    ...cases('mod', grid({ o2: [0.18, 0.2098, 0.21, 0.32, 0.36, 0.5, 0.8, 1], maxPpO2: [1.4, 1.6] })),
    ...cases('end', grid({ depth: [30, 45, 60], he: [0, 0.35] })),
    ...cases('cnsPerMinute', grid({ ppO2: [0.21, 0.5, 0.55, 0.6, 0.61, 1, 1.3, 1.4, 1.41, 1.6, 1.7] })),
    ...cases('otu', grid({ ppO2: [0.4, 0.5, 0.8, 1.4, 1.6], time: [1, 45] })),
    ...cases('boyleVolume', grid({ volume: [0, 6, 12], from: [1, 4], to: [1, 2.5, 5] })),
    ...cases('equalizedPressure', [{ cylinders: [{ p: 200, v: 12 }, { p: 50, v: 10 }] }, { cylinders: [{ p: 230, v: 50 }, { p: 180, v: 50 }, { p: 30, v: 15 }] }]),
    ...cases('pressureAfterTemperatureChange', [{ pressure: 200, fromC: 20, toC: 4 }, { pressure: 230, fromC: 50, toC: 10 }]),
    ...cases('compartments', grid({ variant: ['A', 'B', 'C'] })),
    ...cases('surfaceSaturation', grid({ environment: [null, ALTITUDE] })),
    ...cases('mValue', grid({ ambient: [0.8, 1.01325, 4], a: [0.2327, 1.1696], b: [0.5578, 0.9653], gf: [0.3, 0.85, 1] })),
    ...cases('compartmentCeiling', grid({ tissue: [0.75, 2, 3.5], a: [0.2327, 1.1696], b: [0.5578, 0.9653], gf: [0.3, 0.85, 1] })),
    ...cases('diveCeiling', grid({ tissues: TISSUES, gf: [0.3, 0.85, 1] })),
    ...cases('maxGF', grid({ tissues: TISSUES, ambient: [1.01325, 2.2] })),
    ...cases('interpolateGF', grid({ ambient: [0.9, 1.01325, 1.6, 2.81325, 4], pAnchor: [1.01325, 2.81325], gfLow: [0.3], gfHigh: [0.7] })),
    ...cases('preSaturation', grid({ tissues: TISSUES }))
];

const ndl = () => [
    ...cases('ndl', grid({
        depth: [0, 3, 6, 9, 10, 12, 15, 18, 21, 24, 27, 30, 33, 36, 40, 45, 51, 60],
        n2: [AIR.n2, EAN32.n2, EAN36.n2],
        gfHigh: [70, 85, 100],
        variant: ['C']
    })),
    ...cases('ndl', grid({ depth: [12, 21, 30, 42], n2: [AIR.n2], gfHigh: [85, 100], variant: ['A', 'B'] })),
    ...cases('ndl', grid({ depth: [12, 21, 30, 42], n2: [AIR.n2, EAN32.n2], gfHigh: [85], environment: [ALTITUDE, SEA] })),
    ...cases('ndl', grid({ depth: [12, 21, 30], n2: [AIR.n2, EAN32.n2], gfHigh: [85], startTissues: [TISSUES[2].map(p => Math.min(p, 1.1))] }))
];

const plans = () => {
    const dives = [
        [18, 40], [18, 90], [30, 12], [30, 25], [30, 60], [39, 20], [39, 45], [51, 25], [60, 30]
    ].map(([depth, bottomTime]) => ({ depth, bottomTime }));
    const make = (gases, gfs, extra = {}, only = () => true) => dives.filter(only).flatMap(dive =>
        gfs.map(([gfLow, gfHigh]) => ({ ...dive, gases, gfLow, gfHigh, ...extra }))
    );
    const upTo = max => dive => dive.depth <= max;
    const some = [GF_PAIRS[0], GF_PAIRS[2]];
    return cases('plan', [
        ...make([AIR], GF_PAIRS),
        ...make([AIR, EAN50], GF_PAIRS),
        ...make([AIR, EAN50, O2], some),
        ...make([EAN32], GF_PAIRS, {}, upTo(39)),
        ...make([EAN36], some, {}, upTo(30)),
        ...make([EAN32, EAN80], some, {}, upTo(39)),
        ...make([AIR], some, { safetyStop: true }, upTo(39)),
        ...make([AIR, EAN50], some, { gasSwitchTime: 2 }),
        ...make([AIR, EAN50], some, { mode: 'adaptive' }),
        ...make([AIR, EAN50], some, { mode: 'continuous' }, upTo(39)),
        ...make([AIR, EAN50], some, { environment: ALTITUDE }, upTo(39)),
        ...make([EAN32], some, { environment: SEA }, upTo(39)),
        ...make([AIR], some, { variant: 'A' }, upTo(39)),
        ...make([AIR], some, { variant: 'B' }, upTo(39)),
        ...make([EAN32], some, { startTissues: TISSUES[2].map(p => Math.min(p, 1.1)) }, upTo(39)),
        { depth: 60, bottomTime: 180, gases: [AIR], gfLow: 20, gfHigh: 40 } // a stop over 5 hours
    ]);
};

/** Plans with every decision on the way recorded, with and without departures on whole minutes. */
const audits = () => {
    const seeded = { startTissues: TISSUES[2].map(p => Math.min(p, 1.1)) };
    const standard = [
        { depth: 24, bottomTime: 3, gases: [AIR], gfLow: 30, gfHigh: 80 }, // within the NDL
        { depth: 30, bottomTime: 10, gases: [AIR, EAN50], gfLow: 100, gfHigh: 100, gasSwitchTime: 2 }, // a switch, no stops
        { depth: 33, bottomTime: 13, gases: [AIR], gfLow: 30, gfHigh: 80 },
        { depth: 33, bottomTime: 22.5, gases: [EAN32], gfLow: 30, gfHigh: 80, safetyStop: true },
        { depth: 33, bottomTime: 45, gases: [EAN32, EAN80], gfLow: 50, gfHigh: 80, gasSwitchTime: 1 },
        { depth: 40, bottomTime: 25, gases: [AIR], gfLow: 100, gfHigh: 100 },
        { depth: 42, bottomTime: 15, gases: [AIR, EAN32], gfLow: 30, gfHigh: 70, gasSwitchTime: 2 }, // waits extra at the switch
        { depth: 40, bottomTime: 25, gases: [AIR, EAN50], gfLow: 30, gfHigh: 70 },
        { depth: 51, bottomTime: 30, gases: [AIR, EAN50], gfLow: 20, gfHigh: 90, gasSwitchTime: 2 },
        { depth: 60, bottomTime: 25, gases: [AIR, EAN50, O2], gfLow: 30, gfHigh: 70, gasSwitchTime: 2 },
        { depth: 60, bottomTime: 25, gases: [AIR, EAN50, O2], gfLow: 90, gfHigh: 90, gasSwitchTime: 2 }, // switch below the first stop
        { depth: 60, bottomTime: 180, gases: [AIR], gfLow: 20, gfHigh: 40 }, // a stop over 5 hours
        { depth: 30, bottomTime: 40, gases: [AIR, EAN50], gfLow: 30, gfHigh: 70, gasSwitchTime: 2, environment: ALTITUDE },
        { depth: 30, bottomTime: 40, gases: [AIR], gfLow: 30, gfHigh: 70, environment: SEA },
        { depth: 30, bottomTime: 40, gases: [AIR], gfLow: 30, gfHigh: 70, variant: 'B' },
        { depth: 30, bottomTime: 25, gases: [EAN32], gfLow: 40, gfHigh: 85, ...seeded }
    ];
    const studies = [
        { depth: 40, bottomTime: 25, gases: [AIR, EAN50], gfLow: 30, gfHigh: 70, gasSwitchTime: 2 },
        { depth: 30, bottomTime: 25, gases: [AIR], gfLow: 50, gfHigh: 80 }
    ].flatMap(dive => ['adaptive', 'continuous'].map(mode => ({ ...dive, mode })));
    return cases('audit', [false, true].flatMap(wholeMinutes =>
        [...standard, ...studies].map(dive => ({ ...dive, wholeMinutes }))
    ));
};

const line = (...points) => points.map(([time, depth, gasId]) => ({ time, depth, ...(gasId ? { gasId } : {}) }));

const curves = () => cases('simulate', [
    { depth: 30, bottomTime: 15, gases: [AIR], gfLow: 85, gfHigh: 85, safetyStop: true, surfaceInterval: 15 },
    { depth: 40, bottomTime: 30, gases: [AIR, EAN50], gfLow: 30, gfHigh: 70, surfaceInterval: 30 },
    { depth: 33, bottomTime: 45, gases: [EAN32], gfLow: 40, gfHigh: 85 },
    { depth: 30, bottomTime: 40, gases: [AIR, EAN50], gfLow: 50, gfHigh: 80, mode: 'continuous' },
    { depth: 30, bottomTime: 30, gases: [AIR], gfLow: 40, gfHigh: 80, environment: ALTITUDE },
    // Stops that don't follow the schedule, with a gas switch: the diver ends up above the ceiling
    {
        gases: [AIR, EAN50], gfLow: 30, gfHigh: 70,
        waypoints: line([0, 0], [2, 40], [25, 40], [27, 20, 'ean50'], [28.1, 9], [31.1, 9], [31.5, 5], [36.5, 5], [37, 0])
    },
    // Several levels, up and down, starting with loaded tissues
    {
        gases: [EAN32], gfLow: 20, gfHigh: 85, startTissues: TISSUES[2].map(p => Math.min(p, 1.2)),
        waypoints: line([0, 0], [1.5, 28], [20, 28], [21, 18], [35, 22.5], [36.8, 5], [44, 5], [44.5, 0])
    }
]);

const RECORDED_DIVES = ['00000092', '00000095', '00000098', '00000099', '00000100', '00000101'];

const dives = () => cases('recordedDive', grid({ id: RECORDED_DIVES }));

const trips = () => {
    const day = (list, gases) => list.map(([startDateTime, maxDepth, bottomTime, extra], i) => ({
        id: `d${i + 1}`, startDateTime, maxDepth, bottomTime, ...(gases ? { gases } : {}), ...extra
    }));
    return [
        ...cases('trip', [
            { gases: [AIR], gfLow: 40, gfHigh: 85, dives: day([[0, 30, 25], [120, 24, 40], [1440, 40, 20]]) },
            { gases: [EAN32], gfLow: 40, gfHigh: 85, dives: day([[0, 30, 30], [90, 27, 40], [200, 21, 50]]) },
            { gases: [AIR, EAN50], gfLow: 30, gfHigh: 70, dives: day([[0, 45, 30], [240, 45, 30]]) },
            { gases: [EAN32], gfLow: 85, gfHigh: 85, dives: day([[0, 30, 0, { ndlLocked: true }], [60, 30, 0, { ndlLocked: true }], [150, 6, 0, { ndlLocked: true }]]) },
            { gases: [AIR], gfLow: 85, gfHigh: 85, dives: day([[0, 40, 40], [110, 45, 0, { ndlLocked: true }]]) }, // no NDL left
            { gases: [AIR], gfLow: 85, gfHigh: 85, environment: ALTITUDE, dives: day([[0, 24, 30], [100, 18, 40]]) },
            { gases: [AIR], gfLow: 85, gfHigh: 85, dives: day([[0, 30, 25], [20, 18, 30]]) } // overlapping dives
        ]),
        ...cases('recorded', RECORDED_DIVES.map((id, i, all) => ({
            id, earlier: all.slice(0, i), gfLow: 40, gfHigh: 85
        })))
    ];
};

export const GOLDEN_FILES = { formulas, ndl, plans, audits, curves, dives, trips };
