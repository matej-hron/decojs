import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import {
    analyseDive, gridStep, hasHelium, lengthenLastStop, NEDU_TRIAL, neduDive, oxygenAtDepth, RISK_MODELS, rateScale, riskEstimate, setupDive, valueAt
} from '../js/risk/riskDive.js';
import { decodeTablePlan, encodeTablePlan, tableDives, tablePlan } from '../js/risk/tableDives.js';
import { followDive, MODELS } from '../js/risk/riskModel.js';
import { renderSetupRisk, renderTableRisk } from '../js/components/RiskEstimate.js';
import { lookupDive } from '../js/cmasTables.js';
import { generateDecoProfile } from '../js/diveSetup.js';
import { NAV_ITEMS } from '../js/nav.js';

const AIR = { id: 'air', name: 'Air', o2: 0.2098, n2: 0.7902, he: 0 };
const EAN50 = { id: 'ean50', name: 'EAN50', o2: 0.5, n2: 0.5, he: 0 };
/** What DiveSetupEditor hands over for 40 m and 30 minutes. */
const setup = (changes = {}) => {
    const { gases, gfLow, gfHigh, ...rest } = { gases: [AIR], gfLow: 30, gfHigh: 70, ...changes };
    const { waypoints } = generateDecoProfile(40, 30, gases, gfLow, gfHigh, { enabled: true, depth: 5, time: 3 });
    return { gases, gfLow, gfHigh, dives: [{ waypoints }], algorithm: 'ZH-L16C', environment: { altitude: 0, waterType: 'standard' }, ...rest };
};
const own = ({ extraStop, ...changes } = {}) => setupDive(setup(changes), extraStop);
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
        for (const changes of [{ extraStop: 30 }, { gases: [AIR, EAN50] }]) {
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
    assert.deepEqual(scale, { max: 2, step: 0.5, peak: 9, cut: true });
    assert.equal(rateScale({ tissues: [{ rates: [0] }, { rates: [1] }, { rates: [1] }], rates: [2] }).cut, false);
});

it('gridStep picks round steps', () => {
    assert.deepEqual([0.1, 0.9, 1.6, 7, 48, 250].map(length => gridStep(length, 5)), [0.02, 0.2, 0.5, 2, 10, 50]);
});

it('valueAt reads between two points and stays inside the curve', () => {
    assert.equal(valueAt([0, 10, 20], [0, 5, 0], 15), 2.5);
    assert.equal(valueAt([0, 10], [1, 2], 99), 2);
});

describe('setup from the dive editor', () => {
    const highestGf = changes => analyseDive(own(changes)).peakGf;

    it('keeps its algorithm variant, water and altitude', () => {
        assert.notEqual(highestGf({ algorithm: 'ZH-L16A' }), highestGf());
        for (const environment of [{ altitude: 2000, waterType: 'standard' }, { altitude: 0, waterType: 'sea' }]) {
            const changed = analyseDive(own({ environment }));
            for (const id of RISK_MODELS) {
                assert.notEqual(changed.models[id].probability, analyseDive(own()).models[id].probability, `${id} ${environment.waterType}`);
            }
        }
    });

    it('with helium is recognised, and the library refuses it too', () => {
        const trimix = { id: 'tx', name: 'Tx 21/35', o2: 0.21, n2: 0.44, he: 0.35 };
        assert.equal(hasHelium(setup()), false);
        const dive = { ...setup(), gases: [trimix] };
        assert.equal(hasHelium(dive), true);
        assert.throws(() => analyseDive(setupDive(dive)), { name: 'InvalidRequest' });
    });

    it('gives the oxygen pressure of the bottom gas', () => {
        near(oxygenAtDepth(setup()), 0.2098 * 5.01325, 0.01);
    });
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

    it('say the same DCS counts as the page about gradient factors', () => {
        const { shallow, deep } = NEDU_TRIAL;
        for (const lang of ['cs', 'en', 'es']) {
            const { gradientFactors: { controversy: { nedu } }, risk } = locale(lang);
            for (const text of [nedu.shallowValue + nedu.deepValue, nedu.result, risk.compare.text]) {
                const counts = text.replace(/<[^>]+>/g, '').match(/\d+/g).map(Number).sort((a, b) => a - b);
                assert.deepEqual(counts, [shallow.dcs, deep.dcs, shallow.divers, deep.divers], `${lang}: ${text}`);
            }
        }
    });

    it('the table of stops on the gradient factors page is the trial the charts draw', () => {
        const html = readFileSync(new URL('../gradient-factors.html', import.meta.url), 'utf8');
        const table = html.match(/<table[^>]*id="nedu-stops">[\s\S]*?<\/table>/)[0];
        const rows = [...table.matchAll(/<tr><td>(\d+)&nbsp;fsw \((\d+)&nbsp;m\)<\/td><td>(\d+|–)<\/td><td>(\d+|–)<\/td><\/tr>/g)]
            .map(([, ...cells]) => cells);
        const column = index => rows.filter(row => row[index] !== '–').map(row => [Number(row[0]), Number(row[index])]);
        assert.deepEqual(column(2), NEDU_TRIAL.shallow.stops);
        assert.deepEqual(column(3), NEDU_TRIAL.deep.stops);
        const total = ({ stops }) => stops.reduce((sum, [, minutes]) => sum + minutes, 0);
        assert.deepEqual([...table.matchAll(/<strong>(\d+)<\/strong>/g)].map(match => Number(match[1])),
            [total(NEDU_TRIAL.shallow), total(NEDU_TRIAL.deep)]);
        const { shallow, deep } = NEDU_TRIAL;
        assert.match(table, new RegExp(`<td>${shallow.divers}</td><td>${deep.divers}</td>`));
        for (const lang of ['cs', 'en', 'es']) {
            const { nedu } = locale(lang).gradientFactors.controversy;
            for (const [text, { dcs, divers }] of [[nedu.shallowCases, shallow], [nedu.deepCases, deep]]) {
                const percent = (100 * dcs / divers).toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
                assert.equal(text, `${dcs} (${percent}\u00a0%)`, lang);
            }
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

describe('where the risk pages are', () => {
    const submenu = key => NAV_ITEMS.find(item => item.labelKey === key).submenu;

    it('the menu has the calculator in the Sandbox and the explanation in Theory', () => {
        assert.ok(submenu('nav.sandbox.label').some(sub => sub.href === 'lab/risk.html'));
        assert.ok(submenu('nav.theory.label').some(sub => sub.href === 'lab/risk-model.html'));
    });

    it('every menu label exists in every language', () => {
        const keys = NAV_ITEMS.flatMap(item => [item, ...(item.submenu ?? [])]).map(item => item.labelKey);
        for (const language of ['cs', 'en', 'es']) {
            const texts = JSON.parse(readFileSync(new URL(`../locales/${language}.json`, import.meta.url), 'utf8'));
            for (const key of keys) {
                assert.equal(typeof key.split('.').reduce((value, part) => value?.[part], texts), 'string', `${language} ${key}`);
            }
        }
    });

    it('both pages say they are an experiment', () => {
        for (const page of ['risk', 'risk-model']) {
            const html = readFileSync(new URL(`../lab/${page}.html`, import.meta.url), 'utf8');
            assert.match(html, /class="disclaimer-banner" data-i18n="risk\.disclaimer"/, page);
        }
    });
});

describe('dives from the decompression tables', () => {
    const tables = JSON.parse(readFileSync(new URL('../data/cmas-deco-tables.json', import.meta.url), 'utf8'));
    const planned = (...dives) => tablePlan(dives.map(dive => ({ ...dive, result: lookupDive(tables, dive) })));

    it('have the stop of the table, or the safety stop, and ascend at 10 m/min', () => {
        const ends = plan => tableDives(plan).waypoints.map(({ time, depth }) => [Math.round(time * 100) / 100, depth]);
        assert.deepEqual(ends(planned({ depth: 24, time: 45 })), [[0, 0], [1.2, 24], [45, 24], [46.9, 5], [56.9, 5], [57.4, 0]]);
        assert.equal(planned({ depth: 30, time: 20 })[0].stop, 3);
        assert.deepEqual(ends(planned({ depth: 4, time: 20 })), [[0, 0], [0.2, 4], [20, 4], [20.4, 0]]);
    });

    it('survive the link, and nonsense in it is refused', () => {
        const plan = [...planned({ depth: 30, time: 20 }), { depth: 18, time: 20, stop: 3, interval: 60 }];
        assert.deepEqual(decodeTablePlan(encodeTablePlan(plan)), plan);
        for (const text of [null, '', '30-20', '30-20-3_18-20-3', '41-20-3', '30-0-3', '30-20-0', '4-20-3', '<b>']) assert.equal(decodeTablePlan(text), null, text);
    });

    it('a series gives the same risk in the library and in the equations of the explaining page', () => {
        const series = tableDives(decodeTablePlan('30-20-3_60-18-50-3'));
        const estimate = riskEstimate(series);
        const first = riskEstimate(tableDives(decodeTablePlan('30-20-3')));
        for (const id of RISK_MODELS) {
            near(estimate[id], followDive(series, MODELS[id]).probability, 1e-3);
            assert.ok(estimate[id] > first[id]);
        }
    });

    it('surface intervals count as after surfacing', () => {
        const share = text => analyseDive(tableDives(decodeTablePlan(text))).models.parker1992.shareAfterSurfacing;
        near(share('30-20-3_1440-30-20-3'), share('30-20-3'), 0.02);
    });
});

describe('the estimate under a plan', () => {
    const container = () => new JSDOM('<div hidden></div>').window.document.querySelector('div');

    it('shows both models and the links', () => {
        const box = container();
        renderSetupRisk(box, setup());
        const expected = riskEstimate(own());
        for (const id of RISK_MODELS) assert.ok(box.textContent.includes(`${(expected[id] * 100).toFixed(1)}\u00a0%`), box.textContent);
        assert.equal(box.hidden, false);
        assert.equal(box.querySelectorAll('.risk-estimate-links a').length, 2);
    });

    it('is closed at first and stays as the reader left it', () => {
        const box = container();
        const details = () => box.querySelector('details');
        renderSetupRisk(box, setup());
        assert.equal(details().open, false);
        assert.ok(!details().querySelector('summary').textContent.includes('%'));
        details().open = true;
        renderSetupRisk(box, setup({ gfHigh: 85 }));
        assert.equal(details().open, true);
        renderSetupRisk(box, setup(), false);
        renderSetupRisk(box, setup());
        assert.equal(details().open, true);
        details().open = false;
        renderSetupRisk(box, setup());
        assert.equal(details().open, false);
    });

    it('a series from the tables says that the number is for all the dives', () => {
        const box = container();
        renderTableRisk(box, decodeTablePlan('30-20-3_60-18-20-3'));
        assert.match(box.textContent, /All the dives together/);
        const [chart, explain] = [...box.querySelectorAll('.risk-estimate-links a')].map(link => link.getAttribute('href'));
        assert.equal(chart, '../lab/risk.html?dive=table&table=30-20-3_60-18-20-3');
        assert.equal(explain, '../lab/risk-model.html');
    });

    it('has no percentage for helium or an invalid plan', () => {
        const box = container();
        renderSetupRisk(box, { ...setup(), gases: [{ id: 'tx', name: 'Tx', o2: 0.21, n2: 0.44, he: 0.35 }] });
        assert.ok(!box.hidden && !box.textContent.includes('%'));
        renderSetupRisk(box, setup(), false);
        assert.ok(box.hidden && !box.textContent);
    });

    it('its texts exist in every language', () => {
        const keys = ['title', 'series', 'origin', 'table', 'helium', 'chart', 'explain'];
        for (const language of ['cs', 'en', 'es']) {
            const texts = JSON.parse(readFileSync(new URL(`../locales/${language}.json`, import.meta.url), 'utf8'));
            assert.deepEqual(Object.keys(texts.riskEstimate), keys, language);
        }
    });
});

describe('the page', () => {
    const withPage = async (stored, check, query = '') => {
        const html = readFileSync(new URL('../lab/risk.html', import.meta.url), 'utf8');
        const dom = new JSDOM(html, { url: 'https://example.test/lab/risk.html' + query });
        const { window } = dom;
        window.HTMLCanvasElement.prototype.getContext = () => ({});
        window.matchMedia = () => ({ matches: false, addEventListener() {} });
        if (stored) window.localStorage.setItem('sandbox-current-profile', JSON.stringify(stored));
        const settings = () => new Proxy({}, { get: (known, key) => (key in known ? known[key] : (known[key] = settings())) });
        class Chart { static defaults = settings(); update() {} draw() {} }
        const globals = {
            window, document: window.document, localStorage: window.localStorage,
            getComputedStyle: window.getComputedStyle.bind(window), matchMedia: window.matchMedia,
            MutationObserver: window.MutationObserver, Chart
        };
        const before = Object.fromEntries(Object.keys(globals).map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
        for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
        try {
            const { initRiskLab } = await import('../js/components/RiskLab.js');
            initRiskLab(window.document.getElementById('risk'));
            await check(window);
        } finally {
            // The editor plans once more a quarter of a second after it opens a dive
            await new Promise(resolve => setTimeout(resolve, 300));
            for (const [name, descriptor] of Object.entries(before)) {
                if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name];
            }
        }
    };
    const change = async (window, selector, value) => {
        const input = window.document.querySelector(selector);
        input.value = value;
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
        await new Promise(resolve => setTimeout(resolve, 300));
    };
    const shown = (window, selector) => !window.document.querySelector(selector).hidden;

    it('opens the dive from the sandbox and saves changes back to it', () => withPage(setup(), async window => {
        assert.equal(window.document.querySelector('.dse-quick-depth').value, '40');
        const total = () => window.document.querySelector('[data-total=parker1992]').textContent;
        const before = total();
        await change(window, '.dse-quick-depth', '45');
        assert.notEqual(total(), before);
        const saved = JSON.parse(window.localStorage.getItem('sandbox-current-profile'));
        assert.equal(Math.max(...saved.dives[0].waypoints.map(point => point.depth)), 45);
    }));

    it('the tissues and the text under the rate chart add up to the whole risk', () => withPage(setup(), window => {
        const number = text => Number(text.match(/([\d.,]+)\u00a0%(?!.*\u00a0%)/)[1].replace(',', '.'));
        const tissues = [...window.document.querySelectorAll('[data-tissue]')].map(item => number(item.textContent));
        const area = window.document.querySelector('.risk-area').textContent;
        const [, total, later] = area.match(/about ([\d.]+)\u00a0%\. ([\d.]+)\u00a0%/).map(Number);
        near(tissues.reduce((sum, risk) => sum + risk, 0), total, 0.016);
        assert.ok(later > 0 && later < total, area);
        assert.match(area, /1\u00a0h ×/);
    }));

    it('links to the explaining page with the same dive and model', () => withPage(setup(), window => {
        const links = () => [...window.document.querySelectorAll('[data-explain]')].map(link => new URL(link.href));
        assert.ok(links().length > 5);
        window.document.querySelector('[data-value=howle2017]').click();
        for (const { pathname, searchParams, hash } of links()) {
            assert.equal(pathname, '/lab/risk-model.html');
            assert.deepEqual([searchParams.get('dive'), searchParams.get('model')], ['own', 'howle2017']);
            assert.ok(hash.length > 1);
        }
        window.document.querySelector('[data-value=deep]').click();
        for (const { searchParams } of links()) assert.equal(searchParams.get('dive'), 'deep');
    }));

    it('shows no old result when the inputs give no dive', () => withPage(setup(), async window => {
        assert.ok(shown(window, '.risk-results'));
        await change(window, '.dse-quick-depth', '150');
        assert.ok(!shown(window, '.risk-results') && shown(window, '.risk-error'));
        await change(window, '.dse-quick-depth', '30');
        assert.ok(shown(window, '.risk-results') && !shown(window, '.risk-error'));
    }));

    it('shows the dives found in the tables, and the explaining page gets them only when there is one', async () => {
        const open = table => `?dive=table&table=${table}`;
        const explain = window => new URL(window.document.querySelector('[data-explain=data]').href).searchParams;
        await withPage(setup(), window => {
            assert.ok(shown(window, '.risk-from-table') && !shown(window, '.risk-setup') && !shown(window, '.risk-trial'));
            assert.match(window.document.querySelector('.risk-from-table-dives').textContent, /24\u00a0m.*45\u00a0min.*10\u00a0min/);
            assert.deepEqual([explain(window).get('dive'), explain(window).get('table')], ['table', '24-45-10']);
        }, open('24-45-10'));
        await withPage(setup(), window => assert.ok(!explain(window).has('dive') && !explain(window).has('table')), open('30-20-3_60-18-20-3'));
        await withPage(setup(), window => assert.ok(shown(window, '.risk-setup') && !shown(window, '[data-value=table]')), open('90-20-3'));
    });

    it('explains helium instead of giving a percentage', () => {
        const trimix = { id: 'tx', name: 'Tx 21/35', o2: 0.21, n2: 0.44, he: 0.35 };
        return withPage({ ...setup(), gases: [trimix] }, async window => {
            assert.ok(!shown(window, '.risk-results') && shown(window, '.risk-error'));
            window.document.querySelector('[data-value=shallow]').click();
            assert.ok(shown(window, '.risk-results') && !shown(window, '.risk-setup'));
        });
    });
});
