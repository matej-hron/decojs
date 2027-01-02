/**
 * „Jak funguje model rizika“ (lab/risk-model.html): the risk models of lab/risk.html explained on the reader's
 * own dive, the trial dives behind them and how the constants were learned.
 * Texts: `riskModel` in locales/, redrawn when the language changes.
 * Equations: js/risk/riskModel.js. Trial dives: data/risk-trials.json.
 */

import {
    errorOf, expectedCases, followDive, forecastError, FSW, learningStep, MODELS, probabilityOf, squareDiveDoses, tissueAfter
} from '../risk/riskModel.js';
import { EXAMPLE_DIVE, hasHelium, METRES_PER_FSW, neduDive, setupDive, valueAt } from '../risk/riskDive.js';
import { decodeTablePlan, encodeTablePlan, tableDives } from '../risk/tableDives.js';
import { getDiveSetupPressurePerMeter } from '../diveSetup.js';
import { WATER_VAPOR_PRESSURE } from '../deco/constants.js';
import { loadCurrentProfile, loadProfiles } from '../sandboxProfiles.js';
import { currentLang, fmtNum } from '../format.js';
import { translate } from '../i18n.js';

const NBSP = '\u00a0';
const METRES_PER_FOOT = 0.3048;
/** Minutes after surfacing that the charts show. */
const SHOWN_AFTER = 240;
const TISSUES = ['fast', 'middle', 'slow'];
const COLORS = ['var(--risk-fast)', 'var(--risk-middle)', 'var(--risk-slow)'];
/** Metabolic gases in the tissues as the US Navy counted them, in fsw (DTIC ADA443070); it took water vapour as zero. */
const METABOLIC = { oxygen: 2.0, carbonDioxide: 2.3 };
const SATURATION = ['ASATEDU', 'ASATNSM', 'ASATNMR'];

/** The 14 data sets of Parker 1992 in the order of the page. What the reports say about them is in locales/. */
const TRIALS = [
    'EDU885A', 'DC4W', 'SUBX87', 'NMRNSW', 'EDU885AR', 'DC4WR', 'NMR8697', 'EDU885M', 'EDU885S', 'EDU1180S', 'EDU184', ...SATURATION
];

/** Text of the page in the current language, with {names} filled in. */
const t = (key, values = {}) => translate(`riskModel.${key}`, key).replace(/\{(\w+)\}/g, (gap, name) => values[name] ?? gap);
/** The form of a counted noun: `persons.one`, `persons.few`... */
const counted = (key, n) => {
    const form = new Intl.PluralRules(currentLang()).select(n);
    return t(`${key}.${['one', 'few'].includes(form) ? form : 'other'}`, { n });
};
const tissueName = i => t(`tissue.${TISSUES[i]}`);
const tissueShort = i => t(`short.${TISSUES[i]}`);
const num = (value, decimals = 1) => fmtNum(value, decimals);
const percent = (share, decimals = 1) => `${num(share * 100, decimals)}${NBSP}%`;
/** Two significant digits, for the small gains. */
const significant = value => num(value, 1 - Math.floor(Math.log10(value)));
const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
/** A number stays with its unit, and no line of Czech may end with a one-letter preposition. */
function tidy(text) {
    const units = text.replace(/(\d) (?=(m|min|h|bar)\b)/g, `$1${NBSP}`);
    return currentLang() === 'cs' ? units.replace(/(?<=[\s(>„]|^)([kKsSvVzZoOuUaAiI]) /g, `$1${NBSP}`) : units;
}

function duration(minutes) {
    const whole = Math.round(minutes);
    if (whole < 120) return `${whole}${NBSP}min`;
    if (whole >= 2880) return t('days', { n: num(whole / 1440, 1) });
    return `${Math.floor(whole / 60)}${NBSP}h${whole % 60 ? `${NBSP}${whole % 60}${NBSP}min` : ''}`;
}

/** Smallest of 1, 2, 5, 10... that cuts `length` into at most `parts`. */
function niceStep(length, parts) {
    const raw = length / parts;
    const power = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 5, 10].map(n => n * power).find(step => step >= raw * 0.999);
}

// ---- Drawing ------------------------------------------------------------------------------------------------

/** SVG coordinates: a decimal comma would be invalid there, so they don't go through format.js. */
const px = value => Math.round(value * 10) / 10;
const path = points => `M${points.map(([x, y]) => `${px(x)} ${px(y)}`).join('L')}`;
const label = (x, y, text, anchor = 'middle') => `<text x="${px(x)}" y="${px(y)}" text-anchor="${anchor}">${text}</text>`;
const ruler = (x1, y1, x2, y2, more = 'opacity="0.5"') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--border-strong)" ${more}/>`;

/** Plot area of an svg, with a scale for each axis. */
function plot(svg, { x: [x0, x1], y: [y0, y1], left = 56, bottom = 40, top = 12, right = 12, log = false }) {
    const width = svg.clientWidth || 340;
    const height = Number(svg.getAttribute('height'));
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const area = { left, right: width - right, top, bottom: height - bottom };
    const along = log ? Math.log : value => value;
    return {
        ...area,
        x: value => area.left + (area.right - area.left) * (along(value) - along(x0)) / (along(x1) - along(x0)),
        y: value => area.top + (area.bottom - area.top) * (value - y0) / (y1 - y0),
        invert: (px, py) => {
            const part = (px - area.left) / (area.right - area.left);
            return [log ? x0 * (x1 / x0) ** part : x0 + (x1 - x0) * part, y0 + (y1 - y0) * (py - area.top) / (area.bottom - area.top)];
        }
    };
}

/** Grid, numbers and the name of each axis. Ticks are [value, text]. */
function axes(p, xTicks, yTicks, xTitle, yTitle) {
    const middle = (p.top + p.bottom) / 2;
    const edge = p.right + 12; // a label that would be cut off there ends at it instead
    const under = (x, text) => (x + `${text}`.length * 3.8 > edge ? label(edge, p.bottom + 17, text, 'end') : label(x, p.bottom + 17, text));
    return xTicks.map(([value, text]) => ruler(p.x(value), p.top, p.x(value), p.bottom) + under(p.x(value), text)).join('')
        + yTicks.map(([value, text]) => ruler(p.left, p.y(value), p.right, p.y(value)) + label(p.left - 7, p.y(value) + 4, text, 'end')).join('')
        + label((p.left + p.right) / 2, p.bottom + 35, xTitle)
        + `<g class="y-title" transform="rotate(-90 12 ${middle})">${label(12, middle + 4, yTitle)}</g>`;
}

const ticks = (from, to, step, text) => Array.from({ length: Math.floor((to - from) / step + 1e-6) + 1 }, (_, i) => from + i * step).map(value => [value, text(value)]);
const hourTicks = (max, narrow) => ticks(0, max, max > 720 ? 240 : narrow && max > 300 ? 120 : 60, value => `${value / 60}${NBSP}h`);
/** Puts the handle of a slider under the place in the plot that it points to. The handle is 16 pixels wide. */
function alignSlider(input, p) {
    input.style.marginLeft = `${p.left - 8}px`;
    input.style.width = `${p.right - p.left + 16}px`;
}

const pointer = (x, p) => `<line x1="${x}" x2="${x}" y1="${p.top - 6}" y2="${p.bottom + 5}" stroke="var(--text)" stroke-width="2"/>`;
const dot = (x, y, color, radius = 7) => `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}" stroke="var(--surface)" stroke-width="2"/>`;

// ---- The page -----------------------------------------------------------------------------------------------

/**
 * @param {HTMLElement} root
 * @param {Promise<Object>} trialsLoading - data/risk-trials.json
 */
export function initRiskExplainer(root, trialsLoading) {
    const $ = id => root.querySelector(`#${id}`);
    const asked = new URLSearchParams(window.location.search);
    const own = readOwnDive(Number(asked.get('stop')) || 0, asked.get('dive') === 'own');
    const plan = decodeTablePlan(asked.get('table'));
    const single = plan?.length === 1 ? plan : null; // this page follows one dive, not a series
    const dives = { ...(single ? { table: tableDive(single) } : {}), example: exampleDive(), shallow: fixedDive('shallow'), deep: fixedDive('deep'), ...(own.dive ? { own: own.dive } : {}) };
    const state = {
        dive: dives[asked.get('dive')] ? asked.get('dive') : own.dive ? 'own' : 'example',
        model: MODELS[asked.get('model')] ? asked.get('model') : 'parker1992',
        curve: 'line', map: 'parker', parts: '3', dose: 1, time: 0, metabolic: 0, depth: 0, bottomTime: 0, record: 0
    };
    const atStart = () => t('learningNow.start');
    state.learning = atStart;
    const parker = MODELS.parker1992;
    let gains = [...parker.gains];
    let model;
    let run;
    let guesses;
    let trials;

    const at = time => {
        let low = 0;
        let high = run.times.length - 1;
        while (low < high) {
            const middle = (low + high + 1) >> 1;
            if (run.times[middle] <= time + 1e-9) low = middle; else high = middle - 1;
        }
        return low;
    };
    const shownUntil = () => run.surfacing + SHOWN_AFTER;
    const write = (id, text) => { $(id).innerHTML = tidy(text); };

    function open() {
        model = MODELS[state.model];
        const dive = dives[state.dive];
        run = followDive(dive, model);
        state.time = run.surfacing;
        // The first stop on the straight line: its slope then changes at every stop that follows
        state.slopeTime = (restingPlaces().find(({ time }) => slopeAt(at(time)).straight) ?? restingPlaces()[0]).time;
        state.metabolic = model.metabolic;
        [state.depth, state.bottomTime] = [dive.depth, dive.bottomTime];
        guesses = Array.from({ length: 25 }, (_, i) => [i / 4, followDive(dive, model, i / 4).probability]);
        drawChoices();
        drawTexts();
        drawAll();
    }

    function nameCharts() {
        for (const element of root.querySelectorAll('[data-aria]')) element.setAttribute('aria-label', t(`aria.${element.dataset.aria}`));
    }

    /** Everything again in another language. */
    function translatePage() {
        nameCharts();
        drawChoices();
        drawTexts();
        if (trials) drawTrials();
        if (state.failed) write('recordFact', t('record.failed'));
        drawAll();
    }

    function drawAll() {
        drawMoment();
        drawParts();
        drawSlope();
        drawWashout();
        drawGuess();
        drawPenalty();
        if (trials) {
            drawRecord();
            drawOnset();
            drawValley();
            drawMap();
        }
    }

    function drawChoices() {
        const options = {
            dive: [...(own.dive ? [['own', t('choice.own')]] : []), ...(single ? [['table', t('choice.table')]] : []), ['example', t('choice.example')], ['shallow', t('choice.shallow')], ['deep', t('choice.deep')]],
            model: Object.entries(MODELS).map(([id, { name }]) => [id, name]),
            curve: [['line', t('choice.line')], ['curve', t('choice.curve')]],
            map: [['parker', t('choice.parker')], ['noStop', t('choice.noStop')]],
            parts: ['1', '3', '10', '1000'].map(count => [count, t(`parts.${count}`)])
        };
        for (const row of root.querySelectorAll('[data-choices]')) {
            const name = row.dataset.choices;
            row.innerHTML = options[name].map(([value, text]) => `<button type="button" data-set="${name}" data-value="${value}" aria-pressed="${state[name] === value}">${text}</button>`).join('');
        }
    }

    // ---- Texts that depend on the dive and the model ---------------------------------------------------------

    function drawTexts() {
        $('ownError').hidden = !own.error;
        $('ownError').textContent = own.error ? t(own.error) : '';
        $('trialNote').hidden = !['shallow', 'deep'].includes(state.dive);
        drawLineFormula();
        drawRiskFormula();
        const dive = dives[state.dive];
        const last = run.accumulated.at(-1);
        const total = last[0] + last[1] + last[2];
        const share = i => percent(last[i] / total * run.probability, 2);
        const chip = (text, tissue) => `<span class="chip" style="--key: ${tissue === undefined ? 'var(--border-strong)' : COLORS[tissue]}">${text}</span>`;
        $('total').textContent = percent(run.probability);
        write('totalText', t('total.text', { model: model.name, name: t(dive.name), text: dive.text() }));
        write('barText', `<b>${percent(run.probability)}</b> ${t(dive.name)}: ${t('dive.short', { depth: num(dive.depth, 0), time: num(dive.bottomTime, 0) })}`);
        const from = state.dive === 'own' ? [t('dive.ownFrom'), ...(own.longer ? [t('dive.ownLonger', { minutes: num(own.longer, 0) })] : [])]
            : state.dive === 'example' && !own.dive ? [t('dive.setOwn')] : [];
        $('diveFrom').hidden = !from.length;
        write('diveFrom', from.join(' '));
        const back = new URLSearchParams({ ...(state.dive === 'example' ? {} : { dive: state.dive }), model: state.model, ...(single ? { table: encodeTablePlan(single) } : {}) });
        $('back').href = `risk.html?${back}`;
        $('jumps').innerHTML = [
            ['soucet', t('jump.total'), t('jump.totalAsk')],
            ...TISSUES.map((_, i) => [i === 1 ? 'primka' : 'tkane', `<span class="swatch" style="--key: ${COLORS[i]}"></span>${tissueName(i)}: ${share(i)}`, t(i === 1 ? 'jump.lineAsk' : 'jump.tissueAsk')]),
            ['konstanty', t('jump.numbers'), t('jump.numbersAsk')],
            ['data', t('jump.trials'), t('jump.trialsAsk')],
            ['chyba', t('jump.error'), t('jump.errorAsk')],
            ['mapa', t('jump.similar'), t('jump.similarAsk')],
            ['nevi', t('jump.certainty'), t('jump.certaintyAsk')]
        ].map(([id, what, question]) => `<li><a href="#${id}"><span>${what}</span><span>${question}</span></a></li>`).join('');

        write('longestTissue', longestAnswer());
        const before = run.accumulated[at(run.surfacing)];
        const after = total > 0 ? 1 - (before[0] + before[1] + before[2]) / total : 0;
        write('afterSurfacing', t('after', { share: percent(after, 0) }));

        $('learned').textContent = t('origin.numbers', { n: model.learned });
        const threshold = model.thresholds[2];
        const lineEnds = `${num(model.crossover * FSW, 3)}${NBSP}bar`;
        for (const element of root.querySelectorAll('[data-line-ends]')) element.textContent = lineEnds;
        write('fitted', t('origin.fitted', { model: model.name, dives: model.dives, cases: model.cases }));
        $('origin').innerHTML = [
            ['halfTimes', model.timeConstants.map((constant, i) => chip(duration(constant * Math.LN2), i))],
            ['crossover', [chip(lineEnds, 1)]],
            ['weights', model.gains.map((gain, i) => chip(num(gain * 1e4, 1), i))],
            ...(threshold ? [['threshold', [chip(`${num(threshold * FSW, 3)}${NBSP}bar`, 2)]]] : [])
        ].map(([key, chips]) => `<li><div><b>${t(`origin.${key}`)}</b><br>${tidy(t(`origin.${key}Text`))}</div><div>${chips.join('')}</div></li>`).join('');
        write('trainedOn', t(state.model === 'howle2017' ? 'trained.howle' : 'trained.parker'));
    }

    /** Minutes after surfacing for which a tissue stays above ambient pressure. */
    function timeAbove(tissue, crossover) {
        const { surfacePressure } = dives[state.dive];
        let gas = run.pressures[at(run.surfacing)][tissue];
        let minutes = 0;
        while (gas > surfacePressure && minutes < 2880) {
            gas = tissueAfter(gas, breathedAtSurface(), surfacePressure, 1, model.timeConstants[tissue], crossover);
            minutes += 1;
        }
        return minutes;
    }

    const breathedAtSurface = () => 0.7902 * dives[state.dive].surfacePressure + model.metabolic * FSW;

    /** Time constant = half-time / ln 2. */
    const ln2 = () => num(Math.LN2, 3);
    const pressure = (index, more = '') => `<var>p</var><sub>${t(`index.${index}`)}${more}</sub>`;
    const terms = (id, rows) => { $(id).innerHTML = rows.map(([symbol, meaning]) => `<dt>${symbol}</dt><dd>${tidy(meaning)}</dd>`).join(''); };

    /** Gas pressure along the line and along the curve, with the numbers of this dive at the surface. */
    function drawLineFormula() {
        const { surfacePressure } = dives[state.dive];
        const start = run.pressures[at(run.surfacing)][1];
        const breathed = breathedAtSurface();
        const crossover = model.crossover * FSW;
        const boundary = surfacePressure + crossover;
        const constant = model.timeConstants[1];
        const perMinute = (boundary - breathed) / constant;
        terms('lineTerms', [
            [pressure('tissue', ',0'), t('lineTerm.start', { value: num(start, 2) })],
            [pressure('breathed'), t('lineTerm.breathed', { value: num(breathed, 3) })],
            [pressure('crossover'), t('lineTerm.crossover', { value: num(boundary, 3) })],
            ['<var>τ</var>', t('lineTerm.constant', { halfTime: num(constant * Math.LN2, 0), ln2: ln2(), value: num(constant, 1) })],
            ['<var>t</var>', t('lineTerm.time')]
        ]);
        const hour = limit => num(tissueAfter(start, breathed, surfacePressure, 60, constant, limit), 2);
        write('lineExample', start > boundary ? t('lineExample.line', {
            formula: `${pressure('tissue')} = ${num(start, 2)} − ${num(perMinute, 5)} · <var>t</var>`, line: hour(crossover), curve: hour(null),
            sum: `(${num(start, 2)} − ${num(boundary, 3)}) / ${num(perMinute, 5)}`, time: duration((start - boundary) / perMinute)
        }) : t('lineExample.curve'));
    }

    /** From gas pressure to the percentage, with the middle tissue after surfacing worked out. */
    function drawRiskFormula() {
        const { surfacePressure } = dives[state.dive];
        const threshold = model.thresholds[2] * FSW;
        const term = index => `<span class="term">${pressure(index)}</span>`;
        $('rateFormula').innerHTML = `<var>r</var> = <var>w</var> · (${term('tissue')} − ${term('ambient')}${threshold ? ` − ${term('threshold')}` : ''}) / ${term('ambient')}`;
        terms('riskTerms', [
            ['<var>r</var>', t('riskTerm.rate')],
            [pressure('tissue'), t('riskTerm.tissue')],
            [pressure('ambient'), t('riskTerm.ambient')],
            ...(threshold ? [[pressure('threshold'), t('riskTerm.threshold', { value: num(threshold, 3) })]] : []),
            ['<var>R</var>', t('riskTerm.sum')],
            ['<var>w</var>', t('riskTerm.weight', { list: model.gains.map((gain, i) => `${tissueShort(i)} ${significant(gain)}`).join(', ') })]
        ]);
        const surfaced = at(run.surfacing);
        const last = run.accumulated.at(-1);
        const summed = last[1] - run.accumulated[surfaced][1];
        const area = summed * surfacePressure / model.gains[1];
        const over = run.pressures[surfaced][1] - surfacePressure;
        const gone = timeAbove(1, model.crossover * FSW);
        const triangle = over * gone / 2;
        const shape = Math.abs(triangle / area - 1) < 0.02
            ? t('riskExample.triangle', { over: num(over, 2), minutes: num(gone, 0), area: num(area, 0) }) : t('riskExample.area', { area: num(area, 0) });
        write('riskExample', area < 1 ? t('riskExample.nothing') : t('riskExample.text', {
            shape, formula: `<var>R</var> = ${significant(model.gains[1])} · ${num(area, 0)} / ${num(surfacePressure, 3)} ≈ ${num(summed, 4)}`, risk: percent(-Math.expm1(-summed), 2)
        }));
        const total = num(last[0] + last[1] + last[2], 4);
        write('riskTotal', t('riskExample.total', {
            formula: `<var>R</var> = ${last.map(value => num(value, 4)).join(' + ')} ≈ ${total}`, share: `1 − e<sup>−${total}</sup> ≈ ${num(run.probability, 4)}`, risk: percent(run.probability)
        }));
    }

    /** Where the e in the formula comes from: the same dose split into more and more parts. */
    function drawParts() {
        const count = Number(state.parts);
        const { dose } = state;
        const stay = 1 - dose / count;
        const all = stay ** count;
        const p = plot($('parts'), { x: [0, 100], y: [100, 0] });
        const marks = Math.min(count, 100);
        const ends = Array.from({ length: marks + 1 }, (_, i) => [p.x(i / marks * 100), p.y(100 * stay ** (i / marks * count))]);
        const smooth = Array.from({ length: 51 }, (_, i) => [p.x(i * 2), p.y(100 * Math.exp(-dose * i / 50))]);
        const hundred = ticks(0, 100, 25, value => num(value, 0));
        $('parts').innerHTML = axes(p, hundred, hundred, t('axis.doseShare'), t('axis.withoutDcs'))
            + `<path d="${path(ends)}" fill="none" stroke="var(--brand)" stroke-width="3"/>`
            + (count <= 10 ? ends.map(([x, y]) => dot(x, y, 'var(--brand)', 5)).join('') : '')
            + `<path d="${path(smooth)}" fill="none" stroke="var(--text)" stroke-width="2" stroke-dasharray="6 5"/>`;
        $('dose').value = dose;
        $('doseValue').textContent = num(dose, 2);
        const risk = percent(1 - all, 2);
        write('partsFact', t('compound.fact', { risk }));
        const decimals = { 1: 2, 3: 4, 10: 3, 1000: 5 }[count];
        const value = num(dose / count, decimals);
        write('partsText', count === 1 ? t('compound.one', { dose: num(dose, 2) }) : t('compound.many', {
            part: `${num(dose, 2)} / ${count} ${count === 3 ? '≈' : '='} ${value}`, value, stay: num(stay, decimals),
            power: `${num(stay, decimals)}<sup>${count}</sup>`, all: num(all, 4), risk
        }));
        write('partsExact', t('compound.exact', { formula: `1 − e<sup>−${num(dose, 2)}</sup> ≈ ${num(-Math.expm1(-dose), 4)}`, risk: percent(-Math.expm1(-dose), 2) }));
    }

    /** Which tissue stays above ambient pressure the longest, and how much of that is the straight line. */
    function longestAnswer() {
        const times = [timeAbove(0, null), timeAbove(1, model.crossover * FSW), timeAbove(2, null)];
        const curve = timeAbove(1, null);
        const longest = times.indexOf(Math.max(...times));
        if (!times[longest]) return t('longest.none');
        const answer = [t('longest.first', { tissue: tissueShort(longest), time: duration(times[longest]) })];
        if (times[1] > curve && longest === 1) {
            const next = times[2] > times[0] ? 2 : 0;
            answer.push(times[next] > curve
                ? t('longest.reasonNext', { curve: duration(curve), next: tissueShort(next), time: duration(times[next]) })
                : t('longest.reasonStill', { curve: duration(curve) }));
        } else if (times[1] > curve) answer.push(t('longest.reasonMiddle', { time: duration(times[1]), curve: duration(curve) }));
        return [...answer, t('longest.caution')].join(' ');
    }

    // ---- One moment of the dive ------------------------------------------------------------------------------

    function drawMoment() {
        const dive = dives[state.dive];
        const moment = at(state.time);
        const max = shownUntil();
        const until = state.time <= run.surfacing + 0.05 ? t('moment.fromStart', { time: duration(state.time) }) : t('moment.afterSurfacing', { time: duration(state.time - run.surfacing) });
        for (const element of root.querySelectorAll('[data-moment]')) element.textContent = until;
        for (const input of root.querySelectorAll('[data-time]')) {
            input.value = state.time / max * 1000;
            input.setAttribute('aria-valuetext', until);
        }

        const deepest = Math.max(...dive.waypoints.map(point => point.depth));
        const p = plot($('profile'), { x: [0, max], y: [0, deepest] });
        for (const input of root.querySelectorAll('[data-time]')) alignSlider(input, p);
        const points = dive.waypoints.map(({ time, depth }) => [p.x(time), p.y(depth)]);
        const depthNow = (run.ambient[moment] - dive.surfacePressure) / dive.pressurePerMetre;
        $('profile').innerHTML = `${axes(p, hourTicks(max, p.right < 480), [0, deepest].map(depth => [depth, `${Math.round(depth)}`]), t('axis.fromStart'), t('axis.depth'))}<path d="${path(points)}Z" fill="var(--risk-middle)" opacity="0.16"/>
            <path d="${path([...points, [p.right, p.y(0)]])}" fill="none" stroke="var(--brand)" stroke-width="2"/>
            ${ruler(p.x(run.surfacing), p.top, p.x(run.surfacing), p.bottom, 'stroke-dasharray="4 4"')}${label(p.x(run.surfacing) + 6, p.bottom - 8, t('surfacing'), 'start')}
            ${pointer(p.x(state.time), p)}${dot(p.x(state.time), p.y(depthNow), 'var(--text)', 6)}`;

        const ambient = run.ambient[moment];
        const pressures = run.pressures[moment];
        // Near the surface the whole range would squeeze the overpressure into a sliver
        const highest = ambient > dive.surfacePressure * 1.6
            ? Math.max(...run.ambient) + 0.3 : Math.max(dive.surfacePressure * 1.6, ambient * 1.2, ...pressures.map(value => value * 1.03));
        const width = value => `${clamp(value / highest * 100, 0, 100)}%`;
        $('tubes').innerHTML = `${TISSUES.map((_, i) => {
            const over = pressures[i] - ambient;
            return `<div class="tube" style="--key: ${COLORS[i]}"><div><span class="swatch"></span>${tissueName(i)}<br><span class="why-note">${t('tube.halfTime', { time: duration(model.timeConstants[i] * Math.LN2) })}</span></div>
                <div class="tube-gas"><i style="width: ${width(Math.min(pressures[i], ambient))}"></i><i style="left: ${width(ambient)}; width: ${width(Math.max(over, 0))}"></i><b style="left: ${width(ambient)}"></b></div>
                <div class="tube-over">${over > 0.0005 ? `<strong>${tidy(t('tube.over', { value: num(over, 2) }))}</strong>` : t('tube.under')}</div></div>`;
        }).join('')}<p class="why-note">${t('tube.note', { ambient: num(ambient, 2), highest: num(highest, 1) })}</p>`;

        drawRate(max);
        const now = Math.round(probabilityOf(run.accumulated[moment]) * 1000);
        $('people').innerHTML = Array.from({ length: 1000 }, (_, i) => `<i${i < now ? ' class="ill"' : ''}></i>`).join('');
        write('peopleText', t('people', { now, all: Math.round(run.probability * 1000), risk: percent(run.probability) }));
    }

    function drawRate(max) {
        const end = at(max);
        const perHour = run.hazards.slice(0, end + 1).map(hazard => hazard.map(value => value * 6000));
        const slower = perHour.reduce((high, [, middle, slow]) => Math.max(high, middle + slow), 0.05);
        const step = niceStep(slower * 1.5, 4);
        const top = step * 4;
        const p = plot($('rate'), { x: [0, max], y: [top, 0] });
        const y = value => p.y(Math.min(value, top));
        let floor = perHour.map(() => 0);
        const areas = [2, 1, 0].map(tissue => {
            const ceiling = floor.map((value, i) => value + perHour[i][tissue]);
            const area = until => {
                const range = run.times.slice(0, at(until) + 1);
                const edge = values => {
                    const points = range.map((time, i) => [p.x(time), y(values[i])]);
                    return until > range.at(-1) ? [...points, [p.x(until), y(valueAt(run.times, values, until))]] : points;
                };
                return `${path([...edge(ceiling), ...edge(floor).reverse()])}Z`;
            };
            const shapes = `<path d="${area(run.times[end])}" fill="${COLORS[tissue]}" opacity="0.22"/><path d="${area(Math.min(state.time, run.times[end]))}" fill="${COLORS[tissue]}"/>`;
            floor = ceiling;
            return shapes;
        });
        $('rate').innerHTML = areas.join('')
            + axes(p, hourTicks(max, p.right < 480), ticks(0, top, step, value => num(value, step < 0.1 ? 2 : 1)), t('axis.fromStart'), t('axis.rate'))
            + ruler(p.x(run.surfacing), p.top, p.x(run.surfacing), p.bottom, 'stroke-dasharray="4 4"') + pointer(p.x(state.time), p);
    }

    // ---- The middle tissue during the dive -------------------------------------------------------------------

    /** The trial's stops were whole feet (40 fsw is 12.28 m), so its depths are shown in whole metres. */
    const metres = depth => num(depth, dives[state.dive].inFeet || Math.abs(depth - Math.round(depth)) < 0.05 ? 0 : 1);
    const withFeet = depth => `${metres(depth)}${NBSP}m${dives[state.dive].inFeet ? ` (${t('dive.feet', { feet: num(depth / METRES_PER_FSW, 0) })})` : ''}`;

    /** Stops on the way up and the surface, with the last moment of each. */
    function restingPlaces() {
        const { waypoints, gases } = dives[state.dive];
        const deepest = Math.max(...waypoints.map(({ depth }) => depth));
        const leaves = waypoints.findLastIndex(({ depth }) => depth === deepest);
        const places = [];
        let gas = gases[0];
        waypoints.forEach((point, i) => {
            const next = waypoints[i + 1];
            gas = gases.find(({ id }) => id === point.gasId) ?? gas;
            if (i < leaves || next?.depth !== point.depth || !(next.time > point.time) || !point.depth) return;
            const last = places.at(-1);
            if (last?.depth === point.depth && last.gas === gasName(gas)) last.time = next.time;
            else places.push({ depth: point.depth, gas: gasName(gas), time: next.time });
        });
        return [...places, { depth: 0, gas: t('dive.air'), time: run.surfacing + 1 }];
    }

    /** What decides the slope at a moment of the dive: boundary, breathed pressure and the gas in the tissue. */
    function slopeAt(moment) {
        const boundary = run.ambient[moment] + model.crossover * FSW;
        const breathed = run.breathed[moment];
        const gas = run.pressures[moment][1];
        const perMinute = (boundary - breathed) / model.timeConstants[1];
        const straight = gas > boundary && breathed < boundary;
        return { boundary, breathed, gas, perMinute, straight, change: straight ? -perMinute : (breathed - gas) / model.timeConstants[1] };
    }

    /** The whole dive and a part of the time after it, so that the ascent isn't squeezed. */
    const slopeUntil = () => run.surfacing + clamp(run.surfacing * 0.5, 30, 90);

    function drawSlope() {
        const dive = dives[state.dive];
        const max = slopeUntil();
        const moment = at(state.slopeTime);
        const times = run.times.slice(0, at(max) + 1);
        const all = times.map((_, i) => slopeAt(i));
        const highest = Math.max(...all.map(({ gas }) => gas));
        // The axis starts just under the lowest pressure: from zero, the slopes of the stops look all the same
        const lowest = Math.max(Math.min(...all.map(({ gas, breathed }) => Math.min(gas, breathed))), 0);
        const step = niceStep((highest - lowest) * 1.05, 6);
        const top = Math.ceil((highest + (highest - lowest) * 0.05) / step) * step;
        const bottom = Math.floor(lowest / step) * step;
        const p = plot($('slope'), { x: [0, max], y: [top, bottom] });
        alignSlider($('slopeTime'), p);
        const points = key => all.map((values, i) => [p.x(times[i]), p.y(values[key])]);
        const gas = points('gas');
        const straight = [];
        all.forEach((values, i) => {
            if (!values.straight) return;
            if (all[i - 1]?.straight) straight.at(-1).push(gas[i]); else straight.push([gas[i]]);
        });
        const stroke = (line, look) => `<path d="${path(line)}" fill="none" ${look}/>`;
        const scale = value => num(value, step < 0.1 ? 2 : step < 1 ? 1 : 0);
        const now = all[Math.min(moment, all.length - 1)];
        const steady = [[p.x(state.slopeTime), p.y(now.gas)], [p.x(max), p.y(now.gas + now.change * (max - state.slopeTime))]];
        $('slope').innerHTML = axes(p, hourTicks(max, p.right < 480).length > 2 ? hourTicks(max, p.right < 480) : ticks(0, max, 20, value => `${value}${NBSP}min`), ticks(bottom, top, step, scale), t('axis.fromStart'), t('axis.pressure'))
            + `<clipPath id="slopeClip"><rect x="${px(p.left)}" y="${px(p.top)}" width="${px(p.right - p.left)}" height="${px(p.bottom - p.top)}"/></clipPath><g clip-path="url(#slopeClip)">
            <path d="${path([...points('boundary'), ...points('breathed').reverse()])}Z" fill="var(--soft)" opacity="0.2"/>`
            + stroke(points('breathed'), 'stroke="var(--soft)" stroke-width="2" stroke-dasharray="5 4"') + stroke(points('boundary'), 'stroke="var(--text)" stroke-width="2"')
            + stroke(steady, 'stroke="var(--risk-middle)" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round"') + '</g>'
            + stroke(gas, 'stroke="var(--risk-middle)" stroke-width="3" stroke-dasharray="6 5"') + straight.map(line => stroke(line, 'stroke="var(--risk-middle)" stroke-width="3"')).join('')
            + ruler(p.x(run.surfacing), p.top, p.x(run.surfacing), p.bottom, 'stroke-dasharray="4 4"') + label(p.x(run.surfacing) + 6, p.bottom - 8, t('surfacing'), 'start')
            + pointer(p.x(state.slopeTime), p) + dot(p.x(state.slopeTime), p.y(now.gas), 'var(--risk-middle)');

        const depth = (run.ambient[moment] - dive.surfacePressure) / dive.pressurePerMetre;
        const where = depth < 0.05 ? t('slope.surface') : t('slope.depth', { depth: metres(depth) });
        $('slopeMoment').textContent = `${duration(state.slopeTime)}, ${where}`;
        $('slopeTime').value = state.slopeTime / max * 1000;
        $('slopeTime').setAttribute('aria-valuetext', $('slopeMoment').textContent);
        const sum = `(${num(now.boundary, 3)} − ${num(now.breathed, 3)})${NBSP}bar / ${num(model.timeConstants[1], 1)}${NBSP}min`;
        if (now.straight) {
            write('slopeFact', t('slope.lineFact', { rate: num(now.perMinute * 60, 2) }));
            write('slopeText', t('slope.lineText', { sum, rate: num(now.perMinute, 4), gas: num(now.gas, 2) }));
        } else {
            write('slopeFact', t(now.change > 0 ? 'slope.riseFact' : 'slope.fallFact', { rate: num(Math.abs(now.change) * 60, 2) }));
            write('slopeText', t('slope.curveText', { gas: num(now.gas, 2), boundary: num(now.boundary, 2) }));
        }
        const peak = Math.max(...all.map(({ boundary }) => boundary));
        write('slopeTerms', t('slope.terms', { constant: num(model.timeConstants[1], 1), ln2: ln2(), alveolar: '<var>p</var><sub>alv</sub>' }));
        drawGap();
        write('slopeNote', [bottom ? t('slope.axisNote', { bottom: scale(bottom) }) : '', peak > top ? t('slope.peakNote', { peak: num(peak, 2) }) : ''].join(' ').trim());
        $('slopeTable').innerHTML = `<table><thead><tr><th scope="col">${t('table.place')}</th><th scope="col">${t('table.gap')}</th><th scope="col">${t('table.loss')}</th></tr></thead><tbody>${restingPlaces().map(({ depth: level, gas: name, time }) => {
            const { boundary, breathed, perMinute, straight: applies } = slopeAt(at(time));
            return `<tr><td>${level ? `${metres(level)}${NBSP}m` : t('table.surface')}, ${name}</td><td>${num(boundary - breathed, 2)}${NBSP}bar</td><td>${applies ? `${num(perMinute * 60, 2)}${NBSP}bar` : t('table.under')}</td></tr>`;
        }).join('')}</tbody></table>`;
    }

    /** The gap as boundary minus breathed pressure, so that the share of ambient pressure left in it is seen. */
    function drawGap() {
        const { surfacePressure, pressurePerMetre, gases } = dives[state.dive];
        const [crossover, metabolic] = [model.crossover * FSW, model.metabolic * FSW];
        const around = pressure('ambient');
        const signed = value => `${value < 0 ? '−' : '+'} ${num(Math.abs(value), 3)}`;
        const row = (name, share, constant) => `<span>${name}</span><span>= ${num(share, 2)} · ${around}</span><span>${signed(constant)}</span>`;
        $('gapSum').innerHTML = row(pressure('crossover'), 1, crossover) + row(pressure('breathed'), 0.79, metabolic) + row(t('gap'), 0.21, crossover - metabolic);
        const fsw = value => num(value * FSW, 3);
        const inLungs = METABOLIC.oxygen + METABOLIC.carbonDioxide - model.metabolic;
        write('gapConstants', t('gapText.constants', {
            crossover: num(crossover, 3), metabolic: num(metabolic, 3),
            sum: t(inLungs > 0.01 ? 'gapText.lungs' : 'gapText.gases', { oxygen: fsw(METABOLIC.oxygen), carbon: fsw(METABOLIC.carbonDioxide), lungs: fsw(inLungs) })
        }));
        const water = WATER_VAPOR_PRESSURE;
        write('gapWater', `${t('gapText.water', {
            alveolar: `<var>p</var><sub>alv</sub> = (${num(surfacePressure, 3)} − ${num(water, 3)}) · ${num(0.79, 2)} = ${num((surfacePressure - water) * 0.7902, 2)} bar`,
            breathed: `${pressure('breathed')} = ${num(0.79, 2)} · ${num(surfacePressure, 3)} + ${num(metabolic, 3)} = ${num(breathedAtSurface(), 2)} bar`
        })} ${t('gapText.waterZero', { sum: `${num(0.21, 2)} · ${num(water, 3)} = ${num(0.2098 * water, 3)} bar` })}`);

        const worked = (depth, n2) => {
            const ambient = surfacePressure + depth * pressurePerMetre;
            return `${num(1 - n2, 2)} · ${num(ambient, 2)} ${signed(crossover - metabolic)} = ${num((1 - n2) * ambient + crossover - metabolic, 2)} bar`;
        };
        const nitrogenOf = name => gases.find(gas => gasName(gas) === name)?.n2 ?? 0.7902;
        const stops = restingPlaces().slice(0, -1);
        const nitrogen = '<var>f</var><sub>N₂</sub>';
        const surface = worked(0, 0.7902);
        write('gapText', `${t('gapText.why', { n2: num(0.79, 2), symbol: nitrogen, rest: num(0.21, 2), sum: `${num(1, 2)} − ${num(0.79, 2)}` })} ${stops.length
            ? t('gapText.stop', { dive: t(dives[state.dive].name), depth: withFeet(stops[0].depth), gas: stops[0].gas, stop: worked(stops[0].depth, nitrogenOf(stops[0].gas)), surface })
            : t('gapText.surface', { surface })}`);
        const other = [...new Set(stops.map(({ gas }) => gas))].filter(name => name !== t('dive.air')).map(name => [name, nitrogenOf(name)]);
        const atSix = n2 => num((1 - n2) * (surfacePressure + 6 * pressurePerMetre) + crossover - metabolic, 2);
        write('gapGas', [
            t('gapText.formula', { formula: `${t('gap')} = (1 − ${nitrogen}) · ${around} ${signed(crossover - metabolic)}` }),
            ...(other.length ? other : [['EAN50', 0.5]]).map(([gas, n2]) => t('gapText.gas', { gas, symbol: nitrogen, n2: num(n2, 2), value: atSix(n2), air: atSix(0.7902) }))
        ].join(' '));
    }

    // ---- The middle tissue after surfacing -------------------------------------------------------------------

    function drawWashout() {
        const { surfacePressure } = dives[state.dive];
        const start = run.pressures[at(run.surfacing)][1];
        const breathed = breathedAtSurface();
        const follow = crossover => {
            let gas = start;
            let risk = 0;
            const over = [Math.max(gas - surfacePressure, 0)];
            for (let time = 2; time <= 1440; time += 2) {
                gas = tissueAfter(gas, breathed, surfacePressure, 2, model.timeConstants[1], crossover);
                over.push(Math.max(gas - surfacePressure, 0));
                risk += model.gains[1] * (over.at(-1) + over.at(-2)) / surfacePressure;
            }
            return { over, risk: -Math.expm1(-risk), gone: timeAbove(1, crossover) };
        };
        const line = follow(model.crossover * FSW);
        const curve = follow(null);
        const nothing = line.over[0] <= model.crossover * FSW;
        $('washout').style.display = nothing ? 'none' : '';
        $('washoutFact').hidden = $('washoutSwap').hidden = nothing;
        if (nothing) {
            write('washoutNote', t('washout.nothing'));
            return;
        }
        const max = Math.min(Math.ceil((line.gone + 60) / 60) * 60, 1440);
        const top = Math.ceil(line.over[0] * 10 + 0.2) / 10;
        const p = plot($('washout'), { x: [0, max], y: [top, 0] });
        const points = ({ over }) => over.slice(0, max / 2 + 1).map((value, i) => [p.x(i * 2), p.y(value)]);
        const chosen = state.curve === 'line' ? line : curve;
        const overAt = ({ over }, part) => over[Math.round(max * part / 2)];
        $('washout').innerHTML = axes(p, hourTicks(max, p.right < 480), ticks(0, top, niceStep(top, 5), value => num(value, top < 0.3 ? 2 : 1)), t('axis.fromSurfacing'), t('axis.supersaturation'))
            + `<path d="${path([[p.left, p.y(0)], ...points(chosen), [p.right, p.y(0)]])}Z" fill="var(--risk-middle)" opacity="0.26"/>
            <path d="${path(points(curve))}" fill="none" stroke="var(--risk-middle)" stroke-width="2.5" stroke-dasharray="6 5"/>
            <path d="${path(points(line))}" fill="none" stroke="var(--risk-middle)" stroke-width="3"/>`
            + label(p.x(max * 0.42) + 6, p.y(overAt(line, 0.42)) - 10, t('washout.line'), 'start') + label(p.x(max * 0.13) + 8, p.y(overAt(curve, 0.13)) - 2, t('washout.curve'), 'start');
        write('washoutFact', t(state.curve === 'line' ? 'washout.lineFact' : 'washout.curveFact', { risk: percent(chosen.risk, 2) }));
        write('washoutNote', t('washout.note', { total: percent(run.probability), line: duration(line.gone), curve: duration(curve.gone) }));
        write('washoutSwap', t('washout.swap'));
    }

    // ---- Trial dives ------------------------------------------------------------------------------------------

    function readTrials({ parker: known, noStop }) {
        const records = known.rows.map(([set, depth, bottomTime, surfacing, divers, outcome, fine, ill]) => ({
            set: known.sets[set], depth: depth * METRES_PER_FOOT, bottomTime, surfacing, divers, outcome, fine, ill, cases: outcome === 1 ? divers : 0
        }));
        const squares = noStop.rows.map(([, depth, bottomTime, ascentRate, descentRate, divers, cases]) => ({
            depth: depth * METRES_PER_FOOT, bottomTime, divers, cases, doses: squareDiveDoses({ depth, bottomTime, ascentRate, descentRate }, parker)
        }));
        return { records, squares };
    }

    const total = (rows, key) => rows.reduce((sum, row) => sum + row[key], 0);

    function drawTrials() {
        const sets = TRIALS.map(code => {
            const rows = trials.records.filter(record => record.set === code);
            return { code, text: t(`trial.${code}`), divers: total(rows, 'divers'), cases: total(rows, 'cases') };
        });
        const largest = Math.max(...sets.map(({ divers }) => divers));
        $('trials').innerHTML = sets.map(({ code, text, divers, cases }) => `<div class="trial">
            <div>${tidy(text)} <span class="why-note">${code}</span></div>
            <div class="trial-size"><i style="width: ${cases / largest * 100}%"></i><i style="width: ${(divers - cases) / largest * 100}%"></i></div>
            <div class="trial-cases"><strong>${t('trialCases', { cases, divers })}</strong><br><span class="why-note">${percent(cases / divers, 0)}</span></div></div>`).join('');
        const saturated = sets.filter(({ code }) => SATURATION.includes(code));
        const share = key => percent(total(saturated, key) / total(sets, key), 0);
        write('saturationText', t('saturation', { divers: share('divers'), cases: share('cases') }));
    }

    function nextRecord(onlyCases) {
        // A step without a common divisor with the length visits all records in a mixed order
        do state.record = (state.record + 311) % trials.records.length;
        while (onlyCases && trials.records[state.record].outcome !== 1);
        drawRecord();
    }

    function drawRecord() {
        const { set, depth, bottomTime, surfacing, divers, outcome, fine, ill } = trials.records[state.record];
        const max = Math.max(surfacing * 1.15, ill ?? 0) * 1.05;
        const p = plot($('record'), { x: [0, max], y: [0, depth], top: 26 });
        const step = niceStep(max, 5);
        const hours = max >= 150 ? 60 * Math.max(Math.round(niceStep(max / 60, 5)), 1) : 0;
        const timeTicks = hours ? ticks(0, max, hours, value => `${value / 60}`) : ticks(0, max, step, value => num(value, step < 1 ? 1 : 0));
        const band = outcome === 1 ? `<rect x="${p.x(fine)}" y="${p.top - 8}" width="${Math.max(p.x(ill) - p.x(fine), 3)}" height="${p.bottom - p.top + 8}" fill="var(--case)" opacity="0.3"/>` : '';
        $('record').innerHTML = `${axes(p, timeTicks, [0, depth].map(value => [value, `${Math.round(value)}`]), t('axis.fromStartIn', { unit: hours ? 'h' : 'min' }), t('axis.depth'))}${band}<path d="${path([[p.x(0), p.y(0)], [p.x(0), p.y(depth)], [p.x(bottomTime), p.y(depth)]])}" fill="none" stroke="var(--brand)" stroke-width="3"/>
            <path d="${path([[p.x(bottomTime), p.y(depth)], [p.x(surfacing), p.y(0)]])}" fill="none" stroke="var(--brand)" stroke-width="2" stroke-dasharray="5 5"/>
            <path d="${path([[p.x(surfacing), p.y(0)], [p.right, p.y(0)]])}" fill="none" stroke="var(--brand)" stroke-width="3"/>
            ${outcome === 1 ? label(clamp((p.x(fine) + p.x(ill)) / 2, p.left + 30, p.right - 30), 12, t('record.symptoms')) : ''}`;
        write('recordFact', t('record.fact', { people: counted('persons', divers), outcome: t(`record.${['none', 'dcs', 'marginal'][outcome]}`) }));
        const time = minutes => (surfacing < 5 ? `${num(minutes, 1)}${NBSP}min` : duration(minutes));
        write('recordText', [
            t('record.text', { set, depth: Math.round(depth), bottom: time(bottomTime), surface: time(surfacing) }),
            ...(outcome === 1 ? [t('record.onset', { fine: time(fine), ill: time(ill) })] : [])
        ].join(' '));
    }

    function drawOnset() {
        const cases = trials.records.filter(({ outcome }) => outcome === 1)
            .map(({ fine, ill, surfacing, divers }) => ({ from: fine - surfacing, to: ill - surfacing, divers }))
            .sort((a, b) => a.to - b.to);
        const narrow = $('onset').clientWidth < 480;
        const p = plot($('onset'), { x: [-720, 1440], y: [0, cases.length], left: 38, right: 26 });
        $('onset').innerHTML = axes(p, ticks(-720, 1440, narrow ? 720 : 360, value => `${value / 60}${NBSP}h`.replace('-', '−')), [], t('axis.aroundSurfacing'), t('axis.records'))
            + cases.map(({ from, to }, i) => `<line x1="${px(p.x(clamp(from, -720, 1440)))}" x2="${px(Math.max(p.x(clamp(to, -720, 1440)), p.x(clamp(from, -720, 1440)) + 2))}" y1="${px(p.y(i + 0.5))}" y2="${px(p.y(i + 0.5))}" stroke="var(--case)" stroke-width="1.6"/>`).join('')
            + `<line x1="${p.x(0)}" x2="${p.x(0)}" y1="${p.top - 6}" y2="${p.bottom}" stroke="var(--text)" stroke-width="2"/>` + label(p.x(0) - 6, p.bottom - 8, t('surfacing'), 'end');
        const sick = total(cases, 'divers');
        const under = total(cases.filter(({ to }) => to <= 0), 'divers');
        let passed = 0;
        const half = cases.find(({ divers }) => (passed += divers) >= sick / 2).to;
        write('onsetText', t('onsetText', { under, sick, half: duration(half) }));
    }

    // ---- Error and learning ------------------------------------------------------------------------------------

    /** One real record: NEDU trial of 2008, 130 fsw for 20 minutes. */
    const FORECAST = { divers: 84, cases: 2 };
    /** The slider runs from 0.1 to 50 percent, evenly in the logarithm. */
    const forecastAt = part => 0.001 * 500 ** (part / 100);

    function drawPenalty() {
        const { divers, cases } = FORECAST;
        const probability = forecastAt(Number($('forecast').value));
        const top = 62;
        const p = plot($('penalty'), { x: [0.001, 0.5], y: [top, 0], log: true });
        alignSlider($('forecast'), p);
        const points = Array.from({ length: 101 }, (_, i) => forecastAt(i)).map(value => [p.x(value), p.y(forecastError(value, divers, cases))]);
        const now = forecastError(probability, divers, cases);
        const well = -Math.log1p(-probability);
        const ill = -Math.log(probability);
        $('penalty').innerHTML = axes(p, [0.001, 0.003, 0.01, 0.03, 0.1, 0.3].map(value => [value, percent(value, value < 0.01 ? 1 : 0)]), ticks(0, 60, 20, value => `${value}`), t('axis.forecast'), t('axis.error'))
            + `<path d="${path(points)}" fill="none" stroke="var(--brand)" stroke-width="3"/>` + dot(p.x(probability), p.y(now), 'var(--case)');
        $('forecastValue').textContent = percent(probability);
        $('forecast').setAttribute('aria-valuetext', percent(probability));
        write('penaltyFact', t('penalty.fact', { error: num(now, 1) }));
        write('penaltyText', t('penalty.text', {
            well: divers - cases, perWell: num(well, 3), sumWell: num((divers - cases) * well, 1), ill: cases, perIll: num(ill, 2), sumIll: num(cases * ill, 1), error: num(now, 1)
        }));
    }

    const weightText = value => num(value * 1e4, 2);

    function drawValley() {
        const max = 4e-4;
        const valley = Array.from({ length: 61 }, (_, i) => max * i / 60).map(weight => [weight, errorOf(trials.squares, [gains[0], weight, gains[2]])]);
        const lowest = Math.min(...valley.map(([, error]) => error));
        const base = Math.floor((lowest - 4) / 10) * 10;
        const top = base + 50;
        const p = plot($('valley'), { x: [0, max], y: [top, base] });
        alignSlider($('weight'), p);
        const now = errorOf(trials.squares, gains);
        const inside = valley.filter(([, error]) => error <= top);
        $('valley').innerHTML = axes(p, ticks(0, max, 1e-4, value => num(value * 1e4, 0)), ticks(base, top, 10, value => `${value}`), t('axis.weight'), t('axis.errors'))
            + `<path d="${path(inside.map(([weight, error]) => [p.x(weight), p.y(error)]))}" fill="none" stroke="var(--brand)" stroke-width="3"/>`
            + dot(p.x(Math.min(gains[1], max)), clamp(p.y(now), p.top, p.bottom), 'var(--case)');
        $('weight').value = gains[1] * 1e6;
        $('weightValue').textContent = weightText(gains[1]);
        write('learningFact', t('learningNow.fact', { error: num(now, 1) }));
        write('learningText', `${t('learningNow.text', { cases: num(expectedCases(trials.squares, gains), 0) })} ${state.learning()}`);
        $('weights').innerHTML = TISSUES.map((_, i) => `<span class="chip" style="--key: ${COLORS[i]}">${tissueShort(i).replace(/^./, first => first.toUpperCase())} ${weightText(gains[i])} <span class="why-note">Parker ${weightText(parker.gains[i])}</span></span>`).join(' ');
    }

    function learn(free, limit) {
        let steps = 0;
        const before = errorOf(trials.squares, gains);
        while (steps < limit) {
            const next = learningStep(trials.squares, gains, free);
            const gained = errorOf(trials.squares, gains) - errorOf(trials.squares, next);
            if (gained < 0.001) break;
            gains = next;
            steps += 1;
        }
        const now = errorOf(trials.squares, gains);
        // Kept as functions: the sentence is written again when the language changes
        if (!steps) state.learning = () => t('learningNow.done');
        else if (limit === 1) state.learning = () => t('learningNow.step', { value: num(before - now, 2) });
        else state.learning = () => [counted('steps', steps), ...(free.length > 1 ? [t('learningNow.fast')] : [])].join(' ');
        drawValley();
    }

    // ---- Map of the trial dives -------------------------------------------------------------------------------

    function drawMap() {
        const wide = state.map === 'parker';
        const from = 4;
        const to = wide ? 12000 : 420;
        // Escapes from a submarine take seconds and reach 184 m, they would squeeze the rest
        const all = wide ? trials.records : trials.squares;
        // One circle for everyone who did the same depth and time, whatever the outcome
        const places = new Map();
        for (const { depth, bottomTime, divers, cases } of all) {
            if (bottomTime < from || depth > 90) continue;
            const key = `${depth} ${bottomTime}`;
            const place = places.get(key) ?? { depth, bottomTime, divers: 0, cases: 0 };
            places.set(key, { ...place, divers: place.divers + divers, cases: place.cases + cases });
        }
        const rows = [...places.values()];
        const p = plot($('map'), { x: [from, to], y: [0, 90], log: true });
        const disc = (x, y, people, look) => `<circle cx="${px(x)}" cy="${px(y)}" r="${px(Math.sqrt(people) * 1.7)}" ${look}/>`; // area = people
        const circle = (row, people, look) => disc(p.x(row.bottomTime), p.y(row.depth), people, look);
        const everyone = 'fill="var(--soft)" fill-opacity="0.14" stroke="var(--soft)" stroke-opacity="0.7"';
        const ill = 'fill="var(--case)"';
        $('mapLegend').innerHTML = [['people', 40, everyone], ['ill', 4, ill]]
            .map(([key, n, look]) => `<li><svg viewBox="0 0 24 24" aria-hidden="true">${disc(12, 12, n, look)}</svg><span>${tidy(t(`mapNow.${key}`, { n }))}</span></li>`).join('');
        const times = wide ? [[5, 5], [15, 15], [60, '1 h'], [240, '4 h'], [1440, t('mapNow.day')], [7200, t('mapNow.days')]] : [5, 10, 20, 40, 90, 180, 360].map(value => [value, value]);
        const box = [p.x(Math.max(state.bottomTime * 0.8, from)), p.x(state.bottomTime * 1.2)];
        $('map').innerHTML = axes(p, times.map(([value, text]) => [value, `${text}`.replace(' ', NBSP)]), ticks(0, 80, 20, value => `${value}`), t(wide ? 'axis.bottomTimeLong' : 'axis.bottomTime'), t('axis.depth'))
            + label(p.left + 8, p.y(5) + 4, t('mapNow.emptyOne'), 'start') + label(p.left + 8, p.y(5) + 21, t('mapNow.emptyTwo'), 'start')
            + rows.map(row => circle(row, row.divers, everyone)).join('')
            + rows.filter(({ cases }) => cases).map(row => circle(row, row.cases, ill)).join('')
            + `<rect x="${box[0]}" y="${p.y(state.depth - 3)}" width="${Math.max(box[1] - box[0], 4)}" height="${p.y(6) - p.y(0)}" rx="4" fill="var(--risk-middle)" fill-opacity="0.2" stroke="var(--text)" stroke-width="2.5"/>`;
        $('map').onclick = event => {
            const frame = $('map').getBoundingClientRect();
            const [time, depth] = p.invert(event.clientX - frame.left, event.clientY - frame.top);
            [state.bottomTime, state.depth] = [clamp(time, 5, 360), clamp(depth, 6, 80)];
            drawMap();
        };

        const near = all.filter(row => Math.abs(row.depth - state.depth) <= 3 && Math.abs(row.bottomTime / state.bottomTime - 1) <= 0.2);
        const divers = total(near, 'divers');
        const cases = total(near, 'cases');
        $('mapDepth').value = state.depth;
        $('mapDepthValue').textContent = `${Math.round(state.depth)}${NBSP}m ± 3`;
        $('mapTime').value = Math.log(state.bottomTime / 5) / Math.log(72) * 100;
        $('mapTimeValue').textContent = `${Math.round(state.bottomTime)}${NBSP}min ± 20${NBSP}%`;
        write('nearFact', divers ? t('mapNow.fact', { cases, divers }) : t('mapNow.none'));
        const [low, high] = divers ? shareRange(cases, divers) : [];
        write('nearText', [
            ...(divers ? [...(divers < 30 ? [t('mapNow.few')] : []), t('mapNow.range', { low: percent(low), high: percent(high) })] : [t('mapNow.noneText')]),
            t(wide ? 'mapNow.parkerNote' : stopsOf(dives[state.dive]).length ? 'mapNow.noStopDiffers' : 'mapNow.noStopNote')
        ].join(' '));
        write('mapText', `${t(wide ? 'mapNow.parker' : 'mapNow.noStop')} ${t('mapNow.how')}`);
    }

    // ---- The guessed pressure ---------------------------------------------------------------------------------

    function drawGuess() {
        const dive = dives[state.dive];
        const now = followDive(dive, model, state.metabolic).probability;
        const top = Math.max(...guesses.map(([, probability]) => probability)) * 1.06;
        const p = plot($('guess'), { x: [0, 6], y: [top, 0] });
        alignSlider($('metabolic'), p);
        const step = niceStep(top * 100, 4);
        const band = [p.x(model.metabolic - 1.5), p.x(Math.min(model.metabolic + 1.5, 6))];
        $('guess').innerHTML = `<rect x="${band[0]}" y="${p.top}" width="${band[1] - band[0]}" height="${p.bottom - p.top}" fill="var(--risk-middle)" opacity="0.14"/>`
            + axes(p, [0, 0.05, 0.1, 0.15].map(value => [value / FSW, num(value, 2)]), ticks(0, top * 100, step, value => num(value, step < 0.1 ? 2 : step < 1 ? 1 : 0)).map(([value, text]) => [value / 100, text]), t('axis.filledIn'), t('axis.risk'))
            + `<path d="${path(guesses.map(([value, probability]) => [p.x(value), p.y(probability)]))}" fill="none" stroke="var(--brand)" stroke-width="3"/>`
            + `<circle cx="${p.x(model.metabolic)}" cy="${p.y(run.probability)}" r="6" fill="var(--surface)" stroke="var(--brand)" stroke-width="2.5"/>`
            + label(p.x(model.metabolic) - 10, p.y(run.probability) - 10, t('guess.choice'), 'end') + label(band[0] + 8, p.top + 16, t('guess.bandOne'), 'start') + label(band[0] + 8, p.top + 33, t('guess.bandTwo'), 'start')
                + dot(p.x(state.metabolic), p.y(now), 'var(--case)');
        const around = [-1.5, 1.5].map(change => percent(followDive(dive, model, model.metabolic + change).probability));
        $('metabolic').value = state.metabolic;
        $('metabolicValue').textContent = `${num(state.metabolic * FSW, 3)}${NBSP}bar`;
        write('guessFact', t('guess.fact', { risk: percent(now), low: around[0], high: around[1] }));
    }

    // ---- Events ------------------------------------------------------------------------------------------------

    // Chrome draws the focus outline after a click too, once Shift is pressed (a screenshot shortcut, say).
    // So the outline is left out until a key that can move around the page or change a control is pressed.
    document.addEventListener('pointerdown', () => { root.dataset.pointer = ''; }, true);
    document.addEventListener('keydown', ({ key, metaKey, ctrlKey, altKey }) => {
        if (!['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(key) && !metaKey && !ctrlKey && !altKey) delete root.dataset.pointer;
    }, true);

    root.addEventListener('click', event => {
        const button = event.target.closest('[data-set]');
        if (!button) return;
        const { set, value } = button.dataset;
        state[set] = value;
        if (set === 'dive' || set === 'model') open();
        else {
            drawChoices();
            if (set === 'curve') drawWashout(); else if (set === 'parts') drawParts(); else if (trials) drawMap();
        }
        root.querySelector(`[data-set="${set}"][data-value="${value}"]`).focus();
    });
    for (const input of root.querySelectorAll('[data-time]')) {
        input.addEventListener('input', () => {
            state.time = input.value / 1000 * shownUntil();
            drawMoment();
        });
    }
    const onInput = (id, change) => $(id).addEventListener('input', event => change(Number(event.target.value)));
    onInput('slopeTime', value => { state.slopeTime = value / 1000 * slopeUntil(); drawSlope(); });
    onInput('dose', value => { state.dose = value; drawParts(); });
    $('compound').addEventListener('toggle', drawParts); // closed, it has no width to draw for
    onInput('forecast', drawPenalty);
    onInput('metabolic', value => { state.metabolic = value; drawGuess(); });

    const slowly = ['weight', 'mapDepth', 'mapTime', 'nextRecord', 'nextCase', 'oneStep', 'toBottom', 'allWeights', 'parkerWeights'];
    for (const id of slowly) $(id).disabled = true;
    const ready = trialsLoading.then(data => {
        trials = readTrials(data);
        for (const id of slowly) $(id).disabled = false;
        onInput('weight', value => { gains[1] = value / 1e6; state.learning = () => ''; drawValley(); });
        onInput('mapDepth', value => { state.depth = value; drawMap(); });
        onInput('mapTime', value => { state.bottomTime = 5 * 72 ** (value / 100); drawMap(); });
        $('nextRecord').addEventListener('click', () => nextRecord(false));
        $('nextCase').addEventListener('click', () => nextRecord(true));
        $('oneStep').addEventListener('click', () => learn([1], 1));
        $('toBottom').addEventListener('click', () => learn([1], 50));
        $('allWeights').addEventListener('click', () => learn([0, 1, 2], 50));
        $('parkerWeights').addEventListener('click', () => { gains = [...parker.gains]; state.learning = atStart; drawValley(); });
        // Opens on the first record with DCS
        state.record = trials.records.findIndex(({ outcome }) => outcome === 1);
        drawTrials();
        drawAll();
    }).catch(error => {
        console.error(error);
        state.failed = true;
        write('recordFact', t('record.failed'));
    });

    $('forecast').value = 37; // 1 %
    nameCharts();
    open();
    document.addEventListener('languagechange', translatePage);
    let width = root.clientWidth;
    new ResizeObserver(() => {
        if (root.clientWidth === width) return;
        width = root.clientWidth;
        drawAll();
    }).observe(root);
    // The page is taller now than when the browser looked for the section in the address
    const jump = () => window.location.hash.length > 1 && $(window.location.hash.slice(1))?.scrollIntoView();
    jump();
    return ready.then(jump);
}

/** Wilson's 95% interval of a share. */
function shareRange(cases, all) {
    const z2 = 1.96 ** 2;
    const share = cases / all;
    const middle = (share + z2 / 2 / all) / (1 + z2 / all);
    const half = 1.96 * Math.sqrt(share * (1 - share) / all + z2 / 4 / all ** 2) / (1 + z2 / all);
    return [Math.max(middle - half, 0), middle + half];
}

const gasName = ({ name, o2 }) => (Math.abs(o2 - 0.21) < 0.005 ? t('dive.air') : name);

function describe(dive) {
    const deepest = Math.max(...dive.waypoints.map(({ depth }) => depth));
    return { ...dive, depth: deepest, bottomTime: dive.waypoints.findLast(({ depth }) => depth === deepest).time };
}

/** Depth and minutes of every level on the way up; a change of gas at one depth is still one stop. */
function stopsOf({ waypoints, depth: deepest }) {
    const stops = [];
    for (let i = waypoints.findLastIndex(({ depth }) => depth === deepest) + 1; i < waypoints.length - 1; i++) {
        const { depth, time } = waypoints[i];
        if (!depth || waypoints[i + 1].depth !== depth) continue;
        const minutes = waypoints[i + 1].time - time;
        if (stops.at(-1)?.depth === depth) stops.at(-1).minutes += minutes;
        else stops.push({ depth, minutes });
    }
    return stops.filter(({ minutes }) => minutes > 0);
}

/** A dive planned with gradient factors, with its stops. */
function planText(dive) {
    const short = value => num(value, Math.abs(value - Math.round(value)) < 0.05 ? 0 : 1);
    const all = stopsOf(dive);
    const list = all.map(({ depth, minutes }) => t('dive.stop', { depth: short(depth), time: short(minutes) })).join(', ');
    return t('dive.ownText', {
        depth: num(dive.depth, 0), time: num(dive.bottomTime, 0), gases: dive.gases.map(gasName).join(t('dive.and')),
        low: dive.gfLow, high: dive.gfHigh, stops: t(all.length > 1 ? 'dive.stops' : all.length ? 'dive.oneStop' : 'dive.noStops', { list })
    });
}

/** `name` and the texts that `text()` uses are keys of locales/. */
function fixedDive(which) {
    return describe({
        ...neduDive(which), surfacePressure: 1.01325, pressurePerMetre: 0.1, inFeet: true,
        name: `dive.${which}`, text: () => t('dive.trialText')
    });
}

function exampleDive() {
    const dive = describe({ ...EXAMPLE_DIVE, surfacePressure: 1.01325, pressurePerMetre: 0.1, name: 'dive.example' });
    return { ...dive, text: () => planText(dive) };
}

/** @param {Array} plan - one dive from the decompression tables */
function tableDive(plan) {
    const [{ depth, time, stop }] = plan;
    return describe({
        ...tableDives(plan), surfacePressure: 1.01325, pressurePerMetre: 0.1,
        name: 'dive.table', text: () => t(stop ? 'dive.tableText' : 'dive.tableNoStop', { depth, time, stop })
    });
}

/**
 * The dive open in the sandbox, or why it can't be used; neither when the reader hasn't set any.
 * @param {boolean} linked - the risk page sent its dive here, which can be the sandbox's first one
 */
function readOwnDive(extraStop, linked) {
    const setup = loadCurrentProfile() ?? (linked ? loadProfiles()[0] : null);
    if (!setup) return {};
    if (hasHelium(setup)) return { error: 'dive.helium' };
    try {
        const { waypoints, gases, gfLow, gfHigh, environment } = setupDive(setup, extraStop);
        const dive = describe({
            waypoints, gases, gfLow, gfHigh, surfacePressure: environment.surfacePressure, pressurePerMetre: getDiveSetupPressurePerMeter(setup), name: 'dive.own'
        });
        if (!(dive.depth > 0 && waypoints.at(-1).depth === 0)) throw new Error('not a dive');
        // The risk page can lengthen the last stop, so the dive differs from the one in the sandbox
        const longer = waypoints.at(-1).time - setup.dives[0].waypoints.at(-1).time;
        return { dive: { ...dive, text: () => planText(dive) }, longer };
    } catch (error) {
        console.warn('Own dive not used:', error);
        return { error: 'dive.unreadable' };
    }
}
