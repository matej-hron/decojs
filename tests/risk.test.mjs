import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    analyseDive, lengthenLastStop, neduDive, plannedDive, RISK_MODELS, rateScale, valueAt
} from '../js/risk/riskDive.js';
import { NAV_ITEMS } from '../js/nav.js';

const own = (changes = {}) => plannedDive({ depth: 40, bottomTime: 30, gas: 'air', decoGas: '', gfLow: 30, gfHigh: 70, ...changes });
const near = (a, b, tolerance) => assert.ok(Math.abs(a - b) <= tolerance, `${a} is not ${b} ± ${tolerance}`);

describe('NEDU trial dives', () => {
    const shallow = analyseDive(neduDive('shallow'));
    const deep = analyseDive(neduDive('deep'));

    it('have the same 174 minutes of stops', () => {
        near(shallow.surfacing, deep.surfacing, 1e-9);
        near(shallow.surfacing, 30 + 174 + 170 / 30, 1e-9);
    });

    it('rank the other way by gradient factor and by risk', () => {
        assert.ok(shallow.peakGf > deep.peakGf);
        for (const id of RISK_MODELS) assert.ok(shallow.models[id].probability < deep.models[id].probability, id);
    });

    it('give the percentages the Rust tests check', () => {
        near(shallow.models.parker1992.probability * 100, 6.20, 0.02);
        near(deep.models.howle2017.probability * 100, 10.45, 0.02);
    });
});

describe('analyseDive', () => {
    const dive = analyseDive(own());

    it('ends at the probability of the whole dive, a day after surfacing', () => {
        near(dive.times.at(-1), dive.surfacing + 1440, 1e-9);
        for (const model of Object.values(dive.models)) {
            near(model.probabilities.at(-1), model.probability, 1e-12);
            near(model.tissues.reduce((sum, t) => sum + t.share, 0), 1, 1e-12);
            assert.ok(model.shareAfterSurfacing > 0 && model.shareAfterSurfacing < 1);
        }
    });

    it('the area under the rates is the risk that adds up', () => {
        const { rates, probability } = dive.models.parker1992;
        const area = dive.times.slice(1).reduce((sum, t, i) => sum + (rates[i] + rates[i + 1]) / 2 * (t - dive.times[i]), 0);
        near(1 - Math.exp(-area / 6000), probability, 1e-9);
    });

    it('a longer last stop and a decompression gas lower the risk', () => {
        for (const changes of [{ extraStop: 30 }, { decoGas: 'ean50' }]) {
            const safer = analyseDive(own(changes));
            for (const id of RISK_MODELS) assert.ok(safer.models[id].probability < dive.models[id].probability, id);
        }
    });
});

it('lengthenLastStop moves only the end of the dive', () => {
    const before = own().waypoints;
    const after = lengthenLastStop(before, 10);
    assert.deepEqual(after.slice(0, -2), before.slice(0, -2));
    near(after.at(-1).time, before.at(-1).time + 10, 1e-9);
    const direct = [{ time: 0, depth: 0 }, { time: 1, depth: 6 }, { time: 20, depth: 6 }, { time: 21, depth: 0 }];
    assert.equal(lengthenLastStop(direct, 10), direct);
});

it('rateScale cuts off the peak of the fast tissue and says how high it was', () => {
    const tissues = [{ rates: [0, 8, 0] }, { rates: [0, 1, 1] }, { rates: [0, 0, 0] }];
    const scale = rateScale({ tissues, rates: [0, 9, 1] });
    assert.deepEqual(scale, { max: 1.6, peak: 9, cut: true });
    assert.equal(rateScale({ tissues: [{ rates: [0] }, { rates: [1] }, { rates: [1] }], rates: [2] }).cut, false);
});

it('valueAt reads between two points and stays inside the curve', () => {
    assert.equal(valueAt([0, 10, 20], [0, 5, 0], 15), 2.5);
    assert.equal(valueAt([0, 10], [1, 2], 99), 2);
});

it('dives the library refuses throw a named error', () => {
    assert.throws(() => own({ depth: 70, bottomTime: 180, gfLow: 10, gfHigh: 20 }), { name: 'StopTooLong' });
});

describe('texts', () => {
    const locale = lang => JSON.parse(readFileSync(new URL(`../locales/${lang}.json`, import.meta.url), 'utf8'));
    const keys = (value, path = '') => (typeof value === 'string'
        ? [path] : Object.entries(value).flatMap(([key, inner]) => keys(inner, `${path}.${key}`)));

    it('exist in every language with the same placeholders', () => {
        const english = locale('en').risk;
        const at = (object, path) => path.split('.').slice(1).reduce((value, key) => value[key], object);
        const holes = text => (text.match(/\{\w+\}/g) ?? []).sort();
        for (const lang of ['cs', 'es']) {
            const other = locale(lang).risk;
            assert.deepEqual(keys(other), keys(english));
            for (const path of keys(english)) assert.deepEqual(holes(at(other, path)), holes(at(english, path)), path);
        }
    });

    it('every key the page names exists', () => {
        const html = readFileSync(new URL('../lab/risk.html', import.meta.url), 'utf8');
        const english = locale('en');
        for (const [, key] of html.matchAll(/data-i18n(?:-title|-title-context)?="([^"]+)"/g)) {
            assert.equal(typeof key.split('.').reduce((value, part) => value?.[part], english), 'string', key);
        }
    });
});

it('Experiments are in the menu right after the Sandbox', () => {
    const labels = NAV_ITEMS.map(item => item.labelKey);
    assert.equal(labels.indexOf('nav.experiments.label'), labels.indexOf('nav.sandbox.label') + 1);
});
