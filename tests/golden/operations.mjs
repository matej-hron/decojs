/**
 * The operations the golden files record: a plain name, JSON arguments in, JSON out.
 *
 * Any implementation of the engine (this JavaScript, the Rust library) can replay the
 * golden files by providing the same operations. Units: metres, minutes, bar; gradient
 * factors in percent for whole tasks and as fractions for formulas. Tissue states are
 * arrays of 16 N₂ pressures, compartment 1 first. "unlimited" stands for an endless NDL.
 */

import { readFileSync } from 'node:fs';
import {
    COMPARTMENTS, ZHL16_VARIANTS, getCompartmentsForVariant, getZHL16Variant, setZHL16Variant
} from '../../js/tissueCompartments.js';
import * as deco from '../../js/decoModel.js';
import {
    calculateEND, calculateMOD, calculateOTU, calculatePartialPressure, computeGasConsumption,
    generateDecoProfile, getCNSPerMinute
} from '../../js/diveSetup.js';
import { planTrip } from '../../js/tripPlanner.js';
import { preSaturation } from '../../js/preSaturation.js';
import { boyleVolume } from '../../js/physics/boyle.js';
import { equalizedPressureMany } from '../../js/physics/transfill.js';
import { pressureAfterTemperatureChange } from '../../js/physics/gasLaw.js';
import { parseDivesoftDLF } from '../../js/import/divesoftDlf.js';
import { prepareRecordedSetup } from '../../js/import/recordedDive.js';
import { analyzeRecordedDive, summarizeRecordedDive } from '../../js/import/recordedDiveSummary.js';
import { startStateFor } from '../../js/import/diveChain.js';
import { calculateChartGFAnchor } from '../../js/charts/chartTypes.js';

const FIXTURES = new URL('../fixtures/divesoft/', import.meta.url);

const toMap = list => Object.fromEntries(COMPARTMENTS.map((comp, i) => [comp.id, list[i]]));
const toList = map => COMPARTMENTS.map(comp => map[comp.id]);
const limit = minutes => (Number.isFinite(minutes) ? minutes : 'unlimited');
const environmentOf = environment => ({
    surfacePressure: deco.getSurfacePressure(environment),
    pressurePerMeter: deco.getPressurePerMeter(environment)
});

function withVariant(variant, run) {
    const previous = getZHL16Variant();
    setZHL16Variant(ZHL16_VARIANTS[variant ?? 'C']);
    try {
        return run();
    } finally {
        setZHL16Variant(previous);
    }
}

function plan({ depth, bottomTime, gases, gfLow, gfHigh, safetyStop = false, mode, gasSwitchTime, startTissues, environment, wholeMinutes }, audit = false) {
    const options = { ...environmentOf(environment), decoMode: mode ?? 'standard' };
    if (gasSwitchTime !== undefined) options.gasSwitchTime = gasSwitchTime;
    if (wholeMinutes) options.alignRuntimeDepartures = true;
    if (audit) options.audit = true;
    if (startTissues) options.initialTissuePressures = toMap(startTissues);
    const stop = { enabled: safetyStop, depth: 5, time: 3 };
    try {
        return generateDecoProfile(depth, bottomTime, gases, gfLow, gfHigh, stop, options);
    } catch (error) {
        if (error.name !== 'DecoCapExceededError') throw error;
        return { error: 'stop-too-long', depth: error.depth, stopsSoFar: error.stopsSoFar };
    }
}

function describePlan(result) {
    if (result.error) return result;
    return {
        ndl: limit(result.ndl),
        requiresDeco: result.requiresDeco,
        decoStops: result.decoStops,
        totalDecoTime: result.totalDecoTime,
        controllingCompartment: result.controllingCompartment,
        pAnchor: result.pAnchor ?? null,
        anchorDepth: result.anchorDepth ?? null,
        waypoints: result.waypoints
    };
}

function loadRecorded(id) {
    return parseDivesoftDLF(
        new Uint8Array(readFileSync(new URL(`${id}.DLF`, FIXTURES))), { fileName: `${id}.DLF` }
    );
}

export const OPERATIONS = {
    // Physics
    surfacePressure: ({ altitude }) => deco.getSurfacePressure({ altitude }),
    pressurePerMeter: ({ waterType }) => deco.getPressurePerMeter({ waterType }),
    ambientPressure: ({ depth, environment }) => {
        const { surfacePressure, pressurePerMeter } = environmentOf(environment);
        return deco.getAmbientPressure(depth, surfacePressure, pressurePerMeter);
    },
    partialPressure: ({ depth, fraction }) => calculatePartialPressure(depth, fraction),
    alveolarN2: ({ ambient, n2 }) => deco.getAlveolarN2Pressure(ambient, n2),
    haldane: ({ start, alveolar, time, halfTime }) => deco.haldaneEquation(start, alveolar, time, halfTime),
    schreiner: ({ start, alveolar, rate, time, halfTime }) =>
        deco.schreinerEquation(start, alveolar, rate, time, halfTime),
    mod: ({ o2, maxPpO2 }) => calculateMOD(o2, maxPpO2),
    end: ({ depth, he }) => calculateEND(depth, he),
    cnsPerMinute: ({ ppO2 }) => getCNSPerMinute(ppO2),
    otu: ({ ppO2, time }) => calculateOTU(ppO2, time),
    boyleVolume: ({ volume, from, to }) => boyleVolume(volume, from, to),
    equalizedPressure: ({ cylinders }) => equalizedPressureMany(cylinders),
    pressureAfterTemperatureChange: ({ pressure, fromC, toC }) =>
        pressureAfterTemperatureChange(pressure, fromC, toC),

    // Model
    compartments: ({ variant }) => getCompartmentsForVariant(ZHL16_VARIANTS[variant])
        .map(({ id, halfTime, aN2, bN2 }) => ({ id, halfTime, a: aN2, b: bN2 })),
    surfaceSaturation: ({ environment }) => deco.getInitialTissueN2(undefined, environmentOf(environment).surfacePressure),
    mValue: ({ ambient, a, b, gf }) => deco.getAdjustedMValue(ambient, a, b, gf),
    compartmentCeiling: ({ tissue, a, b, gf }) => deco.getCompartmentCeiling(tissue, a, b, gf),
    diveCeiling: ({ tissues, gf }) => deco.getDiveCeiling(toMap(tissues), gf),
    maxGF: ({ tissues, ambient }) => {
        const { gfMax, leadingCompartment } = deco.calculateMaxGF(toMap(tissues), ambient);
        return { gfMax, leadingCompartment };
    },
    interpolateGF: ({ ambient, pAnchor, gfLow, gfHigh }) => deco.interpolateGF(ambient, pAnchor, gfLow, gfHigh),
    preSaturation: ({ tissues }) => preSaturation(toMap(tissues)),

    // Algorithms and whole tasks
    ndl: ({ depth, n2, gfHigh, variant, startTissues, environment }) => withVariant(variant, () => {
        const { surfacePressure, pressurePerMeter } = environmentOf(environment);
        const result = deco.calculateNDL(
            depth, n2, gfHigh / 100, startTissues ? toMap(startTissues) : null, surfacePressure, pressurePerMeter
        );
        return { ndl: limit(result.ndl), controllingCompartment: result.controllingCompartment };
    }),
    plan: args => withVariant(args.variant, () => describePlan(plan(args))),
    audit: args => withVariant(args.variant, () => {
        const result = plan(args, true);
        return result.error ? result : { ...describePlan(result), decisionAudit: result.decisionAudit };
    }),
    simulate: args => withVariant(args.variant, () => {
        const waypoints = args.waypoints ?? plan(args).waypoints;
        const { surfacePressure, pressurePerMeter } = environmentOf(args.environment);
        const loading = deco.calculateTissueLoading(waypoints, args.surfaceInterval ?? 0, {
            gases: args.gases, surfacePressure, pressurePerMeter,
            initialTissuePressures: args.startTissues ? toMap(args.startTissues) : undefined
        });
        const setup = {
            gases: args.gases, gfLow: args.gfLow, gfHigh: args.gfHigh, decoMode: args.mode ?? 'standard',
            environment: args.environment, dives: [{ waypoints }]
        };
        const { pAnchor } = calculateChartGFAnchor(setup, loading);
        const ceilings = deco.calculateCeilingTimeSeries(loading, args.gfLow / 100, args.gfHigh / 100, pAnchor);
        const consumption = computeGasConsumption(loading, args.gases, 20, 15);
        // Every 6th point: one sample a minute from the 10 s series, plus the last one
        const last = loading.timePoints.length - 1;
        const samples = loading.timePoints
            .map((time, i) => ({
                time, depth: loading.depthPoints[i], ceiling: ceilings[i],
                tissues: toList(loading.compartments).map(comp => comp.pressures[i])
            }))
            .filter((_, i) => i % 6 === 0 || i === last);
        const summary = summarizeRecordedDive({ results: loading, ceilingDepths: ceilings });
        return { pAnchor, gasUsedLitres: consumption.consumedByGasId, summary, samples };
    }),
    trip: ({ gases, gfLow, gfHigh, dives, environment }) => {
        const trip = planTrip({ gases, gfLow, gfHigh, dives, environment });
        return {
            conflicts: trip.conflicts,
            dives: trip.dives.map(dive => ({
                id: dive.id, bottomTime: dive.bottomTime, surfaceIntervalBefore: dive.surfaceIntervalBefore,
                endDateTime: dive.endDateTime, invalidReason: dive.invalidReason,
                startTissues: toList(dive.startingTissue), endTissues: toList(dive.endTissue),
                plan: describePlan(dive.profile)
            }))
        };
    },
    // What the engine needs from a dive computer log, so 'recorded' can be replayed without a DLF parser
    recordedDive: ({ id }) => {
        const dive = loadRecorded(id);
        return {
            startSeconds: Date.parse(`${dive.start.local}Z`) / 1000,
            durationSeconds: dive.duration,
            mode: dive.mode,
            warnings: dive.warnings,
            environment: dive.environment,
            gases: dive.gases,
            gasSwitches: dive.events.filter(event => event.type === 'gasSwitch').map(({ t, gasId }) => ({ t, gasId })),
            samples: dive.samples.map(({ t, depth }) => [t, depth])
        };
    },
    recorded: ({ id, earlier, gfLow, gfHigh }) => {
        const target = loadRecorded(id);
        const earlierDives = earlier.map(loadRecorded);
        const start = startStateFor(target, [...earlierDives, target]);
        const { setup } = prepareRecordedSetup(target);
        const summary = summarizeRecordedDive(analyzeRecordedDive({
            ...setup, gfLow, gfHigh, initialTissuePressures: start.initialTissuePressures
        }));
        return {
            startReason: start.reason,
            previousGapMin: start.previousGapMin,
            chain: start.chain.map(({ dive, surfaceIntervalMin }) => ({ id: earlier[earlierDives.indexOf(dive)], surfaceIntervalMin })),
            preload: start.preload,
            startTissues: start.initialTissuePressures ? toList(start.initialTissuePressures) : null,
            ...summary
        };
    }
};
