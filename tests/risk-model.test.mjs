import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { analyseDive, EXAMPLE_DIVE, neduDive, setupDive } from '../js/risk/riskDive.js';
import { generateDecoProfile, getDiveSetupPressurePerMeter } from '../js/diveSetup.js';
import {
    errorOf, expectedCases, followDive, forecastError, learningStep, MODELS, squareDiveDoses
} from '../js/risk/riskModel.js';

const AIR = { id: 'air', name: 'Air', o2: 0.2098, n2: 0.7902, he: 0 };
const EAN50 = { id: 'ean50', name: 'EAN50', o2: 0.5, n2: 0.5, he: 0 };
const setup = ({ gases = [AIR], altitude = 0 } = {}) => {
    const { waypoints } = generateDecoProfile(40, 30, gases, 30, 70, { enabled: true, depth: 5, time: 3 });
    return { gases, gfLow: 30, gfHigh: 70, dives: [{ waypoints }], algorithm: 'ZH-L16C', environment: { altitude, waterType: 'standard' } };
};
const near = (a, b, tolerance) => assert.ok(Math.abs(a - b) <= tolerance, `${a} is not ${b} ± ${tolerance}`);
const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const trials = JSON.parse(read('data/risk-trials.json'));
const sum = (rows, pick) => rows.reduce((total, row) => total + pick(row), 0);

describe('the equations of the page', () => {
    const agree = (dive, environment) => {
        const library = analyseDive(dive);
        for (const [id, model] of Object.entries(MODELS)) {
            const page = followDive({ ...dive, ...environment }, model);
            near(page.probability, library.models[id].probability, 1e-9);
        }
    };

    it('give what the library gives for the trial dives', () => {
        agree(neduDive('shallow'));
        agree(neduDive('deep'));
    });

    it('and for the reader\'s dive, with a decompression gas and at altitude', () => {
        for (const changes of [{}, { gases: [AIR, EAN50] }, { altitude: 2000 }]) {
            const dive = setupDive(setup(changes));
            agree(dive, { surfacePressure: dive.environment.surfacePressure, pressurePerMetre: getDiveSetupPressurePerMeter(setup(changes)) });
        }
    });
});

describe('the trial dives', () => {
    it('of Parker have the counts of table 1 in the report', () => {
        const { sets, rows } = trials.parker;
        assert.equal(sets.length, 14);
        assert.equal(sum(rows, row => row[4]), 2383);
        assert.equal(sum(rows, row => (row[5] === 1 ? row[4] : 0)), 131);
        for (const [, , , , , outcome, fine, ill] of rows) if (outcome === 1) assert.ok(fine <= ill);
    });

    it('without stops have the counts of the NEDU report', () => {
        assert.equal(sum(trials.noStop.rows, row => row[5]), 1629);
        assert.equal(sum(trials.noStop.rows, row => row[6]), 55);
    });
});

describe('learning', () => {
    const model = MODELS.parker1992;
    const dives = trials.noStop.rows.map(([, depth, bottomTime, ascentRate, descentRate, divers, cases]) => ({
        divers, cases, doses: squareDiveDoses({ depth, bottomTime, ascentRate, descentRate }, model)
    }));
    const learn = free => {
        let gains = model.gains;
        for (let step = 0; step < 50; step += 1) {
            const next = learningStep(dives, gains, free);
            assert.ok(errorOf(dives, next) <= errorOf(dives, gains));
            if (next === gains) break;
            gains = next;
        }
        return gains;
    };

    it('the error of one forecast is smallest at the real share', () => {
        const error = probability => forecastError(probability, 84, 2);
        for (const other of [0.001, 0.02, 0.03, 0.5]) assert.ok(error(2 / 84) < error(other));
        near(error(0.01), 82 * -Math.log(0.99) + 2 * -Math.log(0.01), 1e-12);
    });

    it('one gain ends at the bottom of its valley and the others stay', () => {
        const gains = learn([1]);
        assert.deepEqual([gains[0], gains[2]], [model.gains[0], model.gains[2]]);
        for (const side of [0.97, 1.03]) assert.ok(errorOf(dives, gains) < errorOf(dives, [gains[0], gains[1] * side, gains[2]]));
    });

    it('all three gains get lower than one, and expect as many cases as there were', () => {
        const gains = learn([0, 1, 2]);
        assert.ok(gains.every(gain => gain >= 0));
        near(errorOf(dives, gains), 204.99, 0.02);
        assert.ok(errorOf(dives, gains) < errorOf(dives, learn([1])));
        near(expectedCases(dives, gains), 55, 1);
    });
});

describe('the page', () => {
    const html = read('lab/risk-model.html');

    const withPage = async ({ query = '', stored, data = Promise.resolve(trials), lang = 'cs' }, check) => {
        const { window } = new JSDOM(html, { url: `https://example.test/lab/risk-model.html${query}` });
        const scrolled = [];
        window.Element.prototype.scrollIntoView = function () { scrolled.push(this.id); };
        if (stored) window.localStorage.setItem('sandbox-current-profile', JSON.stringify(stored));
        const fetch = async url => ({ ok: true, json: async () => JSON.parse(read(url.replace('../', ''))) });
        const globals = { window, document: window.document, localStorage: window.localStorage, CustomEvent: window.CustomEvent, ResizeObserver: class { observe() {} }, fetch };
        const before = Object.fromEntries(Object.keys(globals).map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
        for (const [name, value] of Object.entries(globals)) Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
        try {
            const { setLanguage } = await import('../js/i18n.js');
            await setLanguage(lang);
            const { initRiskExplainer } = await import('../js/components/RiskExplainer.js');
            await initRiskExplainer(window.document.getElementById('why'), data);
            const text = id => window.document.getElementById(id).textContent;
            await check({ window, text, scrolled, setLanguage, click: selector => window.document.querySelector(selector).click() });
        } finally {
            for (const [name, descriptor] of Object.entries(before)) {
                if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name];
            }
        }
    };
    const clean = window => assert.doesNotMatch(window.document.getElementById('why').innerHTML, /NaN|undefined|Infinity/);
    const czech = (share, decimals = 1) => `${(share * 100).toFixed(decimals).replace('.', ',')}\u00a0%`;

    it('opens the dive, model and section that the risk page sends', () => withPage(
        { query: '?dive=own&model=howle2017&stop=30#data', stored: setup() }, ({ window, text, scrolled }) => {
            const { models } = analyseDive(setupDive(setup(), 30));
            assert.equal(text('total'), czech(models.howle2017.probability));
            assert.equal(window.document.querySelector('[data-set=model][aria-pressed=true]').dataset.value, 'howle2017');
            assert.match(window.document.getElementById('back').href, /risk\.html\?dive=own&model=howle2017/);
            assert.equal(scrolled.at(-1), 'data');
            clean(window);
        }
    ));

    it('draws every dive and model without a hole', () => withPage({ stored: setup() }, ({ window, click }) => {
        for (const dive of ['own', 'example', 'shallow', 'deep']) {
            for (const model of Object.keys(MODELS)) {
                click(`[data-set=dive][data-value=${dive}]`);
                click(`[data-set=model][data-value=${model}]`);
                clean(window);
                for (const svg of window.document.querySelectorAll('#why svg')) assert.ok(svg.innerHTML.length > 50, `${svg.id} ${dive} ${model}`);
            }
        }
    }));

    it('says at the question that the middle tissue lasts because of the straight line', () => withPage({ query: '?dive=shallow&model=howle2017' }, ({ window, text, click }) => {
        const minutes = duration => duration.match(/(?:(\d+)\u00a0h)?\s*(?:(\d+)\u00a0min)?/).slice(1).reduce((sum, part, i) => sum + Number(part ?? 0) * [60, 1][i], 0);
        // The middle tissue wins, on a curve it would be the slow one
        const [, line] = text('longestTissue').match(/střední tkáň\. Nad okolním tlakem bude ještě (.+?) po vynoření/);
        const [, curve, slow] = text('longestTissue').match(/klesla už za (.+?) a\u00a0nejdéle by vydržela pomalá tkáň, (.+?)\./);
        assert.ok(minutes(curve) < minutes(slow) && minutes(slow) < minutes(line), text('longestTissue'));
        assert.equal(window.document.querySelector('#longestTissue a').hash, '#primka');
        assert.ok(text('washoutNote').includes(`po přímce za ${line}, po křivce za ${curve}`), text('washoutNote'));
        click('[data-set=model][data-value=parker1992]');
        assert.match(text('longestTissue'), /ponoru pomalá tkáň.*Střední vydrží .* po přímce\. Po křivce by to bylo jen/);
    }));

    it('writes out the formulas with the numbers of the dive and model', () => withPage({}, ({ window, text, click }) => {
        const value = string => Number(string.replace(',', '.'));
        const checkDive = () => {
            // Every result equals what the rest of the page shows
            assert.match(text('washoutFact'), /^Střední tkáň přidá po vynoření [\d,]+\s% rizika DCS$/);
            assert.ok(text('washoutNote').includes(`Celý ponor má podle modelu ${text('total')}.`), text('washoutNote'));
            const [, share] = text('washoutFact').match(/([\d,]+)\u00a0%/);
            assert.ok(text('riskExample').endsWith(`pravděpodobnost DCS je ${share}\u00a0%.`), text('riskExample'));
            assert.ok(text('riskTotal').endsWith(`${text('total')}.`), text('riskTotal'));
            const [, total, share4] = text('riskTotal').match(/1 − e−([\d,]+) ≈ ([\d,]+), tedy/).map((part, i) => (i ? value(part) : part));
            near(1 - Math.exp(-total), share4, 0.00011);
            const [, gain, area, ambient, summed] = text('riskExample').match(/R = ([\d,]+) · (\d+) \/ ([\d,]+) ≈ ([\d,]+)/).map((part, i) => (i ? value(part) : part));
            near(gain * area / ambient, summed, summed * 0.02);
            const [, start, slope, hour] = text('lineExample').match(/= ([\d,]+) − ([\d,]+) · t\. Za hodinu klesne na ([\d,]+)/).map((part, i) => (i ? value(part) : part));
            near(start - 60 * slope, hour, 0.011);
        };
        click('[data-set=dive][data-value=shallow]');
        checkDive();
        assert.match(text('rateFormula'), /práh/);
        assert.match(text('origin'), /1\s*práh/);
        assert.match(text('learned'), /^8\s*čísel$/);
        click('[data-set=model][data-value=howle2017]');
        checkDive();
        // Howle has no threshold
        assert.doesNotMatch(text('rateFormula') + text('riskTerms') + text('origin'), /práh/);
        assert.match(text('learned'), /^7\s*čísel$/);
        assert.match(text('fitted'), /3322/);
    }));

    it('says where the straight line of each model ends', () => withPage({}, ({ window, text, click }) => {
        // Parker 1.06 fsw, Howle 0.259 fsw
        for (const [id, pressure] of [['parker1992', '0,033\u00a0bar'], ['howle2017', '0,008\u00a0bar']]) {
            click(`[data-set=model][data-value=${id}]`);
            for (const element of window.document.querySelectorAll('[data-line-ends]')) assert.equal(element.textContent, pressure);
            assert.ok(text('origin').includes(pressure));
        }
    }));

    it('shows how the slope of the line changes with depth and gas', () => withPage({ stored: setup({ gases: [AIR, EAN50] }) }, ({ window, text, click }) => {
        const number = cell => Number(cell.textContent.match(/[\d,]+/)?.[0].replace(',', '.'));
        const rows = () => [...window.document.querySelectorAll('#slopeTable tbody tr')].map(({ cells: [place, gap, loss] }) => ({ place: place.textContent, gap: number(gap), loss: number(loss) }));
        const surface = rows().at(-1);
        assert.match(surface.place, /hladina, vzduch/);
        near(surface.gap, 0.21 * 1.01325 + (1.06 - 4.3) * 1.01325 / 33, 0.006);
        // Why the gap grows with depth and with less nitrogen, next to the chart
        const rowsOfGap = () => text('gapSum').replace(/\s/g, '').match(/=[^=]*?[+−]\d,\d{3}/g);
        assert.deepEqual(rowsOfGap(), ['=1,00·pokol+0,033', '=0,79·pokol+0,132', '=0,21·pokol−0,099']);
        // The worked numbers are those of the table, for air at the surface and the richer gas at the stops
        assert.ok(text('gapText').endsWith(`= ${window.document.querySelector('#slopeTable tr:last-child td:nth-child(2)').textContent}.`), text('gapText'));
        assert.ok(text('gapText').includes(`= ${window.document.querySelector('#slopeTable tbody td:nth-child(2)').textContent},`), text('gapText'));
        assert.match(text('gapGas'), /U\sEAN50\sje\sfN₂\s=\s0,50, a\stak\sje\smezera\sv\s6\sm\s0,71\sbar, na\svzduchu\sjen\s0,24\sbar/);
        // Where the two added numbers come from, and how Bühlmann differs; the parts give the sum
        assert.match(text('gapConstants'), /Číslo\s0,033 je přesycení.*Číslo\s0,132 jsou.*kyslík 0,061 \+ oxid uhličitý 0,071\./);
        assert.match(text('gapWater'), /palv = \(1,013 − 0,063\) · 0,79 = 0,75\sbar.*pdýchaný = 0,79 · 1,013 \+ 0,132 = 0,93\sbar.*0,21 · 0,063 = 0,013\sbar/);
        click('[data-set=model][data-value=howle2017]');
        assert.match(text('gapConstants'), /Číslo\s0,086 jsou.*kyslík 0,061 \+ oxid uhličitý 0,071 − oxid uhličitý v\splicích 0,046/);
        assert.deepEqual(rowsOfGap(), ['=1,00·pokol+0,008', '=0,79·pokol+0,086', '=0,21·pokol−0,078']);
        click('[data-set=model][data-value=parker1992]');
        const enriched = rows().filter(({ place }) => place.includes('EAN50'));
        assert.ok(enriched.length && enriched.every(({ gap }) => gap > 3 * surface.gap));
        // The slope the chart gives is the one the equations follow
        const dive = setupDive(setup({ gases: [AIR, EAN50] }));
        const { times, pressures, surfacing } = followDive({ ...dive, surfacePressure: dive.environment.surfacePressure, pressurePerMetre: getDiveSetupPressurePerMeter(setup()) }, MODELS.parker1992);
        const from = times.findIndex(time => time > surfacing + 1);
        near((pressures[from][1] - pressures[from + 50][1]) / (times[from + 50] - times[from]) * 60, surface.loss, 0.006);
        click('[data-set=dive][data-value=deep]');
        const gaps = rows().map(({ gap }) => gap);
        assert.equal(gaps.length, 8);
        assert.deepEqual(gaps, [...gaps].sort((a, b) => b - a));
        assert.match(window.document.querySelector('#slopeTable tbody tr').textContent, /pod hranicí/);
        assert.ok(rows().slice(-5).every(({ loss }) => loss > 0));
        // Opens on the first stop where the line applies, and the axis is cut so that the next slopes differ visibly
        assert.match(text('slopeFact'), /^Ubývá 0,44.*po přímce/);
        assert.match(text('slopeMoment'), /hloubka 12\u00a0m/);
        assert.match(text('slopeNote'), /^Osa tlaku začíná na 0,\d/);
        const steady = window.document.querySelector('#slope [stroke-dasharray="1 5"]').getAttribute('d').match(/-?[\d.]+/g).map(Number);
        const tissue = window.document.querySelector('#slope [stroke-dasharray="6 5"]').getAttribute('d').match(/-?[\d.]+/g).map(Number);
        assert.ok(steady.at(-1) - tissue.at(-1) > 20, 'the tissue leaves the line of an unchanged rate');
        const slider = window.document.getElementById('slopeTime');
        slider.value = 50;
        slider.dispatchEvent(new window.Event('input'));
        assert.match(text('slopeFact'), /^Přibývá .*po křivce/);
        assert.match(text('slopeText'), /zpomaluje/);
    }));

    it('doesn\'t talk about the straight line when the middle tissue has no overpressure', () => {
        const short = setup();
        short.dives[0].waypoints = [{ time: 0, depth: 0 }, { time: 1, depth: 12 }, { time: 10, depth: 12 }, { time: 11, depth: 0 }];
        return withPage({ query: '?model=howle2017', stored: short }, ({ text }) => {
            assert.match(text('longestTissue'), /ponoru rychlá tkáň/);
            assert.doesNotMatch(text('longestTissue'), /přímce/);
        });
    });

    it('shows that compounding in more parts ends at the formula', () => withPage({}, ({ window, text, click }) => {
        const risk = () => Number(text('partsFact').match(/([\d,]+)\u00a0%/)[1].replace(',', '.'));
        const expected = { 1: 100, 3: 70.37, 10: 65.13, 1000: 63.23 };
        for (const [count, value] of Object.entries(expected)) {
            click(`[data-set=parts][data-value="${count}"]`);
            near(risk(), value, 1e-9);
        }
        assert.match(text('partsText'), /0,99900?1000 ≈\s0,3677/);
        assert.match(text('partsExact'), /1 − e−1,00 ≈ 0,6321, tedy 63,21\s%/);
        const slider = window.document.getElementById('dose');
        slider.value = '0.02';
        slider.dispatchEvent(new window.Event('input'));
        near(risk(), 1.98, 1e-9);
        clean(window);
    }));

    it('names both axes of every chart at the axis itself', () => withPage({}, ({ window }) => {
        for (const svg of window.document.querySelectorAll('#why svg:not([aria-hidden])')) {
            assert.ok(svg.querySelector('.y-title')?.textContent.length > 3, svg.id);
            assert.doesNotMatch(svg.textContent, /Svisle/);
        }
    }));

    it('shows all 14 series and learns step by step', () => withPage({}, ({ window, text, click }) => {
        assert.equal(window.document.querySelectorAll('.trial').length, 14);
        const error = () => Number(text('learningFact').match(/[\d,]+/)[0].replace(',', '.'));
        const start = error();
        click('#oneStep');
        const first = error();
        click('#allWeights');
        assert.ok(start > first && first > error());
        click('#parkerWeights');
        assert.equal(error(), start);
        click('#nextCase');
        assert.match(text('recordFact'), /, DCS$/);
        clean(window);
    }));

    it('uses a trial dive when the reader\'s has helium, and says so', () => {
        const trimix = { id: 'tx', name: 'Tx 21/35', o2: 0.21, n2: 0.44, he: 0.35 };
        return withPage({ query: '?dive=own', stored: { ...setup(), gases: [trimix] } }, ({ window, text }) => {
            assert.match(text('ownError'), /helium/);
            assert.equal(window.document.querySelector('[data-set=dive][aria-pressed=true]').dataset.value, 'example');
        });
    });

    it('spells out the chosen dive, where it comes from and where to change it', async () => {
        await withPage({ stored: setup() }, ({ window, text, click }) => {
            assert.match(text('totalText'), /Tvůj ponor: \d+\u00a0m, \d+\u00a0min na dně, .*GF\u00a0\d+\/\d+, zastávk[ay] \d+\u00a0m \(\d+/);
            assert.match(text('barText'), /Tvůj ponor: \d+\u00a0m, \d+\u00a0min$/);
            const links = [...window.document.querySelectorAll('#diveFrom a')].map(a => a.getAttribute('href'));
            assert.deepEqual(links, ['../sandbox/index.html', 'risk.html?dive=own']);
            click('[data-set=map][data-value=noStop]');
            assert.match(text('nearText'), /Vybraný ponor zastávky má/);
            click('[data-set=dive][data-value=example]');
            assert.ok(window.document.getElementById('diveFrom').hidden);
            assert.match(text('totalText'), /zastávky 9\u00a0m \(3\u00a0min\), 6\u00a0m \(7\u00a0min\), 3\u00a0m \(16\u00a0min\)\./);
        });
        await withPage({ query: '?dive=own&stop=5', stored: setup() }, ({ text }) => assert.match(text('diveFrom'), /o\u00a05\u00a0min delší/));
        await withPage({}, ({ text }) => assert.match(text('diveFrom'), /Vlastní ponor si nastavíš/));
    });

    it('counts everyone who did the same depth and time in one circle of the map', () => withPage({}, ({ window, text, click }) => {
        const area = (selector, pick) => [...window.document.querySelectorAll(selector)].filter(pick).reduce((total, circle) => total + (circle.getAttribute('r') / 1.7) ** 2, 0);
        const red = circle => circle.getAttribute('fill') === 'var(--case)';
        click('[data-set=map][data-value=noStop]');
        near(area('#map circle', circle => !red(circle)), 1629, 30);
        near(area('#map circle', red), 55, 3);
        near(area('#mapLegend circle', circle => !red(circle)), 40, 1);
        near(area('#mapLegend circle', red), 4, 0.3);
        assert.match(text('mapLegend'), /šedá plocha.*40.*červená plocha.*4/);
    }));

    it('outlines the focused control only while the keyboard is used', () => withPage({}, ({ window }) => {
        const page = window.document.querySelector('[data-pointer], .why');
        const fire = (type, init = {}) => window.document.body.dispatchEvent(Object.assign(new window.Event(type, { bubbles: true }), init));
        fire('pointerdown');
        assert.ok('pointer' in page.dataset);
        fire('keydown', { key: 'Shift' });
        fire('keydown', { key: '4', metaKey: true });
        assert.ok('pointer' in page.dataset);
        fire('keydown', { key: 'Tab' });
        assert.ok(!('pointer' in page.dataset));
    }));

    it('explains on an example with round stops when the reader has set no dive', () => withPage({}, ({ window, text }) => {
        const { waypoints } = generateDecoProfile(30, 40, EXAMPLE_DIVE.gases, EXAMPLE_DIVE.gfLow, EXAMPLE_DIVE.gfHigh);
        assert.deepEqual(EXAMPLE_DIVE.waypoints, waypoints.map(({ time, depth }) => ({ time, depth })));
        assert.deepEqual([...window.document.querySelectorAll('[data-set=dive]')].map(button => button.dataset.value), ['example', 'shallow', 'deep']);
        assert.match(text('gapText'), /první zastávka je v\u00a0hloubce 9\u00a0m\./);
        // The middle tissue is above the crossover pressure at every stop, so the table has no empty row
        const losses = [...window.document.querySelectorAll('#slopeTable tbody td:last-child')].map(cell => cell.textContent);
        assert.equal(losses.length, 4);
        for (const loss of losses) assert.match(loss, /bar$/);
    }));

    it('shows the trial stops in whole metres and the feet they were planned in', () => withPage({ query: '?dive=shallow' }, ({ window, text, click }) => {
        assert.match(text('gapText'), /první zastávka je v\u00a0hloubce 12\u00a0m \(40\u00a0stop\)/);
        const places = () => [...window.document.querySelectorAll('#slopeTable tbody td:first-child')].map(cell => cell.textContent.split(',')[0]);
        assert.deepEqual(places(), ['12\u00a0m', '9\u00a0m', '6\u00a0m', '3\u00a0m', 'hladina']);
        click('[data-set=dive][data-value=deep]');
        assert.match(text('gapText'), /21\u00a0m \(70\u00a0stop\)/);
    }));

    it('links the trial dives, not the reader\'s own, to how the trial was run', () => withPage({ stored: setup() }, ({ window, click }) => {
        const note = window.document.getElementById('trialNote');
        assert.equal(note.hidden, true);
        for (const dive of ['shallow', 'deep']) {
            click(`[data-set="dive"][data-value="${dive}"]`);
            assert.equal(note.hidden, false, dive);
        }
        const [page, id] = note.querySelector('a').getAttribute('href').replace('../', '').split('#');
        assert.ok(readFileSync(new URL(`../${page}`, import.meta.url), 'utf8').includes(`id="${id}"`));
    }));

    it('still explains the dive when the trial dives don\'t load', async () => {
        const { error } = console;
        console.error = () => {};
        try {
            await withPage({ data: Promise.reject(new Error('offline')) }, ({ text }) => {
                assert.match(text('total'), /%$/);
                assert.match(text('recordFact'), /nenačetla/);
            });
        } finally {
            console.error = error;
        }
    });

    const LANGS = ['cs', 'en', 'es'];
    const texts = lang => {
        const flat = (value, key = '') => (typeof value === 'string' ? [[key, value]] : Object.entries(value).flatMap(([part, inner]) => flat(inner, key ? `${key}.${part}` : part)));
        return Object.fromEntries(flat(JSON.parse(read(`locales/${lang}.json`)).riskModel));
    };

    it('has the same texts, gaps and tags in every language, and all of them are used', () => {
        const parts = (text, pattern) => [...text.matchAll(pattern)].map(([part]) => part).sort();
        const czechTexts = texts('cs');
        const keys = Object.keys(czechTexts);
        for (const lang of LANGS) {
            const own = texts(lang);
            assert.deepEqual(Object.keys(own), keys, lang);
            for (const key of keys) {
                for (const pattern of [/\{\w+\}/g, /<[^>]+>/g]) assert.deepEqual(parts(own[key], pattern), parts(czechTexts[key], pattern), `${lang} ${key}`);
                if (lang !== 'cs') assert.doesNotMatch(own[key], /[ěščřžýůťďň]/i, `${lang} ${key}`);
            }
        }
        const code = read('js/components/RiskExplainer.js');
        // Keys put together from parts: aria.${...}, trial.${...}
        const built = [...code.matchAll(/`([a-zA-Z]+)\.\$\{/g)].map(([, group]) => group).concat('persons', 'steps');
        for (const key of keys) assert.ok(html.includes(`riskModel.${key}"`) || code.includes(`'${key}'`) || built.includes(key.split('.')[0]), `${key} is not used`);
        for (const [, key] of code.matchAll(/\bt\('([\w.]+)'/g)) assert.ok(key in czechTexts, key);
    });

    it('shows the English texts before the translations load', () => {
        const english = texts('en');
        const { document } = new JSDOM(html).window;
        for (const element of document.querySelectorAll('[data-i18n^="riskModel."]')) {
            assert.equal(element.innerHTML.replaceAll('=""', '').replaceAll('&nbsp;', '\u00a0'), english[element.dataset.i18n.slice('riskModel.'.length)]);
        }
        for (const element of document.querySelectorAll('[data-aria]')) assert.equal(element.getAttribute('aria-label'), english[`aria.${element.dataset.aria}`]);
    });

    it('is whole in every language, with its decimal sign', async () => {
        for (const lang of LANGS) {
            await withPage({ stored: setup({ gases: [AIR, EAN50] }), lang }, ({ window, text, click }) => {
                for (const dive of ['own', 'example', 'shallow']) {
                    click(`[data-set=dive][data-value=${dive}]`);
                    for (const model of Object.keys(MODELS)) {
                        click(`[data-set=model][data-value=${model}]`);
                        for (const button of ['#allWeights', '#nextRecord', '#nextCase', '[data-set=curve][data-value=curve]', '[data-set=map][data-value=noStop]']) click(button);
                        clean(window);
                        const shown = window.document.getElementById('why').textContent;
                        assert.doesNotMatch(shown, lang === 'en' ? /\d,\d/ : /\d\.\d(?!\d*\/)/, lang);
                        // No gap left empty and no key instead of its text
                        assert.doesNotMatch(shown, /[{}]/);
                        for (const key of Object.keys(texts(lang))) if (key.includes('.')) assert.ok(!shown.includes(key), `${lang} ${key}`);
                        if (lang !== 'cs') assert.doesNotMatch(shown, /[ěščřžýůťďň]/i);
                    }
                }
                assert.equal(window.document.querySelector('[data-line-ends]').textContent, text('origin').match(/[\d.,]+\u00a0bar/)[0]);
            });
        }
    });

    it('changes the language and keeps what the reader has set', () => withPage({ query: '?dive=deep&model=howle2017' }, async ({ window, text, click, setLanguage }) => {
        click('#allWeights');
        const czechError = text('learningFact').match(/[\d,]+/)[0];
        await setLanguage('en');
        assert.match(text('totalText'), /Howle.*deep stops/);
        assert.equal(text('learningFact').match(/[\d.]+/)[0], czechError.replace(',', '.'));
        assert.match(text('learningText'), /steps were enough to reach the bottom\. The fast tissue ended at zero/);
        assert.equal(window.document.getElementById('slope').getAttribute('aria-label'), texts('en')['aria.slope']);
        assert.match(text('rateFormula'), /p\s*t − p\s*amb/);
        assert.match(text('learned'), /^\d\snumbers$/);
        assert.match(window.document.title, /^How the risk model works/);
        clean(window);
    }));

    it('has every section and text that is linked to', () => {
        const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id));
        const links = [
            ...read('lab/risk.html').matchAll(/risk-model\.html#(\w+)/g), ...read('lab/risk.html').matchAll(/data-explain="(\w+)"/g),
            ...html.matchAll(/href="#(\w+)"/g)
        ].map(([, id]) => id);
        assert.ok(links.length > 10);
        for (const id of links) assert.ok(ids.has(id), id);
        for (const lang of ['cs', 'en', 'es']) {
            const texts = JSON.parse(read(`locales/${lang}.json`));
            for (const [, key] of html.matchAll(/data-i18n="([^"]+)"/g)) {
                assert.equal(typeof key.split('.').reduce((value, part) => value?.[part], texts), 'string', `${lang} ${key}`);
            }
        }
    });
});
