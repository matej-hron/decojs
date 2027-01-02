/**
 * Experiment „Riziko DCS v čase“ (lab/risk.html): one dive seen by Bühlmann (depth and ceiling) and below it,
 * on the same time axis, by the statistical risk models. Calculations: js/risk/riskDive.js.
 */

import {
    analyseDive, gridStep, hasHelium, lengthenLastStop, NEDU_TRIAL, neduDive, oxygenAtDepth, RISK_MODELS, rateScale, setupDive, valueAt
} from '../risk/riskDive.js';
import { decodeTablePlan, encodeTablePlan, tableDives } from '../risk/tableDives.js';
import { loadCurrentProfile, loadProfiles, saveCurrentProfile } from '../sandboxProfiles.js';
import { DiveSetupEditor } from './DiveSetupEditor.js';
import { applyChartTheme, theme, watchThemeChanges } from '../charts/chartTheme.js';
import { fmtNum } from '../format.js';
import { translate } from '../i18n.js';

const NBSP = '\u00a0';
const AXIS_WIDTH = 64;
const AFTER_DIVE = { dive: 30, hours: 240, day: 1440 };
const MODEL_NAMES = { parker1992: 'Parker 1992', howle2017: 'Howle 2017' };
const TISSUES = ['fast', 'middle', 'slow'];

const text = (key, fallback) => translate(`risk.${key}`, fallback);
const fill = (template, values) => template.replace(/\{(\w+)\}/g, (_, name) => values[name]);
const percent = (share, decimals = 1) => `${fmtNum(share * 100, decimals)}${NBSP}%`;
const cssVar = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Minutes up to two hours, as in dive tables, then hours and minutes. */
function duration(minutes) {
    if (minutes < 120) return `${fmtNum(minutes, 0)}${NBSP}min`;
    const whole = Math.round(minutes);
    return `${Math.floor(whole / 60)}${NBSP}h ${whole % 60}${NBSP}min`;
}

export function initRiskLab(root) {
    const $ = selector => root.querySelector(selector);
    const asked = new URLSearchParams(window.location.search);
    const known = (name, values) => (values.includes(asked.get(name)) ? asked.get(name) : values[0]);
    const plan = decodeTablePlan(asked.get('table'));
    const fromTable = plan && analyseDive(tableDives(plan));
    const state = {
        dive: known('dive', ['own', ...(plan ? ['table'] : []), ...Object.keys(NEDU_TRIAL)]), model: known('model', RISK_MODELS), range: 'hours', hover: null
    };
    const trial = Object.fromEntries(Object.keys(NEDU_TRIAL).map(which => [which, analyseDive(neduDive(which))]));
    let charts = [];
    let own;

    const current = () => ({ own, table: fromTable }[state.dive] ?? trial[state.dive]);
    $('[data-value=table]').hidden = !plan;

    const editor = new DiveSetupEditor($('.risk-editor'), {
        diveSetup: loadCurrentProfile() ?? loadProfiles()[0],
        profiles: loadProfiles(),
        // As in the sandbox, so that the dive they share loses nothing here
        options: {
            showImportExport: false,
            showMultiDive: false, showDescription: false, showSurfaceInterval: false, showDivePlanPreview: false,
            showWaypoints: false, showGenerateButton: false, autoGenerateProfile: true
        }
    });
    const extraStop = $('[name=extraStop]');

    function readOwnDive() {
        const setup = editor.getDiveSetup();
        const { waypoints } = setup.dives[0];
        extraStop.disabled = lengthenLastStop(waypoints, 1) === waypoints;
        if (hasHelium(setup)) return { error: 'helium' };
        if (!editor.validate().valid || !extraStop.checkValidity()) return { error: 'badInput' };
        try {
            return {
                ...analyseDive(setupDive(setup, extraStop.disabled ? 0 : extraStop.valueAsNumber)),
                oxygen: oxygenAtDepth(setup),
                altitude: setup.environment.altitude
            };
        } catch (error) {
            if (error.name === 'InvalidRequest') return { error: 'badInput' };
            throw error;
        }
    }

    function render() {
        const dive = current();
        for (const button of root.querySelectorAll('[data-set]')) {
            button.setAttribute('aria-pressed', String(state[button.dataset.set] === button.dataset.value));
        }
        // The explaining page (lab/risk-model.html) goes on with the same dive
        const series = state.dive === 'table' && plan.length > 1; // that page follows one dive
        const shared = new URLSearchParams({
            ...(series ? {} : { dive: state.dive }), model: state.model,
            ...(plan?.length === 1 ? { table: encodeTablePlan(plan) } : {}),
            ...(extraStop.valueAsNumber > 0 ? { stop: extraStop.value } : {})
        });
        for (const link of root.querySelectorAll('[data-explain]')) link.href = `risk-model.html?${shared}#${link.dataset.explain}`;
        $('.risk-setup').hidden = state.dive !== 'own';
        $('.risk-trial').hidden = !NEDU_TRIAL[state.dive];
        $('.risk-from-table').hidden = state.dive !== 'table';
        $('[data-explain=soucet]').parentElement.hidden = series;
        if (plan) $('.risk-from-table-dives').textContent = plan.map(describeTableDive).join(', ');
        $('.risk-error').hidden = !dive.error;
        $('.risk-results').hidden = Boolean(dive.error);
        if (dive.error) {
            $('.risk-error').textContent = text(`errors.${dive.error}`, 'This dive can’t be calculated.');
        } else {
            renderSummary(dive);
            renderCharts(dive);
            renderReadout();
        }
        renderTable();
    }

    const describeTableDive = ({ depth, time, stop, interval }, i) => (i ? `${fill(text('table.interval', '{time} at the surface'), { time: duration(interval) })}, ` : '')
        + fill(stop ? text('table.dive', '{depth}\u00a0m for {time}\u00a0min with a {stop}\u00a0min stop at 5\u00a0m') : text('table.noStop', '{depth}\u00a0m for {time}\u00a0min without a stop'), { depth, time, stop });

    function renderSummary(dive) {
        for (const id of RISK_MODELS) $(`[data-total=${id}]`).textContent = percent(dive.models[id].probability);
        $('[data-total=gf]').textContent = percent(dive.peakGf, 0);
        $('[data-total=after]').textContent = percent(dive.models[state.model].shareAfterSurfacing, 0);
        const { tissues, probability } = dive.models[state.model];
        TISSUES.forEach((name, i) => {
            $(`[data-tissue=${name}]`).textContent = fill(text('tissue', '{name} (half-time {halfTime}): {risk}'), {
                name: text(`tissues.${name}`, name),
                halfTime: duration(tissues[i].halfTime),
                risk: percent(tissues[i].share * probability, 2)
            });
        });
        $('.risk-altitude').hidden = !(dive.altitude > 0);
        $('.risk-oxygen').hidden = !(dive.oxygen > 1.4);
        $('.risk-oxygen').textContent = fill(text('oxygen', 'Oxygen pressure at depth is {value} bar, above the usual limit of 1.4 bar.'), { value: fmtNum(dive.oxygen, 1) });
    }

    // ---- Charts -----------------------------------------------------------------------------------------

    const line = (times, values, color, extra = {}) => ({
        data: times.map((x, i) => ({ x, y: values[i] })),
        borderColor: color, borderWidth: 2, pointRadius: 0, pointHoverRadius: 0, tension: 0, ...extra
    });

    /** Marks the end of the dive and the moment under the pointer, in all charts at once. */
    const marks = {
        id: 'riskMarks',
        afterDatasetsDraw(chart) {
            const { ctx, chartArea: { top, bottom, left, right }, scales: { x } } = chart;
            const vertical = (time, color, dash) => {
                const px = x.getPixelForValue(time);
                if (px < left || px > right) return;
                ctx.save();
                ctx.strokeStyle = color;
                ctx.setLineDash(dash);
                ctx.beginPath();
                ctx.moveTo(px, top);
                ctx.lineTo(px, bottom);
                ctx.stroke();
                ctx.restore();
            };
            vertical(current().surfacing, cssVar('--text-subtle'), [4, 4]);
            if (state.hover !== null) vertical(state.hover, cssVar('--text'), []);
        }
    };

    /** Right edge of the charts and the distance of their vertical lines, minutes. */
    function timeAxis(dive) {
        const max = Math.ceil(dive.surfacing + AFTER_DIVE[state.range]);
        // A series of dives can last days
        const wide = smallest => [60, 240, 480, 1440].find(step => step >= smallest && max / step <= 13) ?? 1440;
        return { max, step: { dive: gridStep(max, 7), hours: wide(60), day: wide(240) }[state.range] };
    }

    const timeLabel = minutes => (state.range === 'dive' ? `${fmtNum(minutes, 0)}${NBSP}min` : `${fmtNum(minutes / 60, 0)}${NBSP}h`);

    function options(dive, unit, y, last) {
        const time = timeAxis(dive);
        return {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            events: [],
            parsing: false,
            normalized: true,
            layout: { padding: { right: 12, top: 6 } },
            plugins: { legend: { display: false }, tooltip: { enabled: false }, zoom: false },
            scales: {
                x: {
                    type: 'linear',
                    min: 0,
                    max: time.max,
                    grid: { z: unit === 'rate' ? 1 : 0 }, // over the areas, to count the squares
                    title: { display: last, text: text('axis', 'Time since the start of the dive') },
                    ticks: {
                        maxRotation: 0,
                        includeBounds: false,
                        stepSize: time.step,
                        callback: timeLabel
                    }
                },
                y: {
                    stacked: false,
                    beginAtZero: true,
                    title: { display: true, text: text(`units.${unit}`, unit) },
                    afterFit: scale => { scale.width = AXIS_WIDTH; },
                    ...y
                }
            }
        };
    }

    function chartConfigs(dive) {
        const { colors } = theme();
        const { profile, times } = dive;
        const model = dive.models[state.model];
        const other = RISK_MODELS.find(id => id !== state.model);
        const shades = TISSUES.map(name => cssVar(`--risk-${name}`));
        const scale = rateScale(model);

        // Areas stacked by hand, slowest at the bottom: Chart.js can't stack cut-off values
        const order = [2, 1, 0];
        const below = new Array(times.length).fill(0);
        const areas = order.map((tissue, position) => {
            const top = model.tissues[tissue].rates.map((rate, i) => (below[i] += rate));
            return line(times, top, shades[tissue], {
                backgroundColor: shades[tissue], borderWidth: 0, fill: position === 0 ? 'origin' : '-1'
            });
        });
        return [
            {
                data: { datasets: [
                    line(profile.times, profile.ceilings, colors.ceiling, { fill: 'origin', backgroundColor: `${colors.ceiling}22`, borderWidth: 1.5 }),
                    line(profile.times, profile.depths, colors.depth)
                ] },
                options: options(dive, 'depth', { reverse: true, ticks: { callback: v => fmtNum(v, 0) } }, false)
            },
            {
                data: { datasets: areas },
                options: options(dive, 'rate', { max: scale.max, grid: { z: 1 }, ticks: { stepSize: scale.step, callback: v => fmtNum(v, scale.step < 0.1 ? 2 : 1) } }, false)
            },
            {
                data: { datasets: [
                    line(times, model.probabilities.map(p => p * 100), cssVar('--text')),
                    line(times, dive.models[other].probabilities.map(p => p * 100), cssVar('--text-subtle'), { borderDash: [5, 4], borderWidth: 1.5 })
                ] },
                options: options(dive, 'total', { ticks: { maxTicksLimit: 5, callback: v => fmtNum(v, Number.isInteger(v) ? 0 : 1) }, grace: '5%' }, true)
            }
        ];
    }

    function renderCharts(dive) {
        applyChartTheme();
        const scale = rateScale(dive.models[state.model]);
        $('.risk-peak').hidden = !scale.cut;
        $('.risk-peak').textContent = fill(text('peak', 'The fast tissue briefly peaks at {value} % per hour, above the edge of the chart.'), { value: fmtNum(scale.peak, 1) });
        renderArea(dive, scale);
        const other = RISK_MODELS.find(id => id !== state.model);
        $('[data-name=selected]').textContent = MODEL_NAMES[state.model];
        $('[data-name=other]').textContent = MODEL_NAMES[other];
        const configs = chartConfigs(dive);
        if (charts.length) {
            charts.forEach((chart, i) => {
                chart.data = configs[i].data;
                chart.options = configs[i].options;
                chart.update('none');
            });
            return;
        }
        charts = [...root.querySelectorAll('canvas')].map((canvas, i) => new Chart(canvas, { type: 'line', plugins: [marks], ...configs[i] }));
    }

    /** How the area of the rate chart adds up to the risk of the dive, and how much of it the chart leaves out. */
    function renderArea(dive, scale) {
        const time = timeAxis(dive);
        const { probabilities, probability } = dive.models[state.model];
        const square = scale.step * time.step / 60;
        const later = probability - valueAt(dive.times, probabilities, time.max);
        const sentences = [fill(text('area', 'One square is {width} × {height} % per hour = {square} %. The whole area means a probability of DCS of about {total}.'), {
            width: timeLabel(time.step),
            height: fmtNum(scale.step),
            square: fmtNum(Math.round(square * 1000) / 1000),
            total: percent(probability, 2)
        })];
        if (later >= 0.00005) sentences.push(fill(text('areaLater', '{later} of it comes beyond the right edge.'), { later: percent(later, 2) }));
        $('.risk-area').textContent = sentences.join(' ');
    }

    function renderReadout() {
        const dive = current();
        const time = state.hover ?? dive.surfacing;
        const model = dive.models[state.model];
        const { profile } = dive;
        const inDive = time <= dive.surfacing;
        const moment = state.hover === null
            ? text('atSurfacing', 'On surfacing')
            : inDive ? duration(time) : fill(text('afterSurfacing', '{time} after surfacing'), { time: duration(time - dive.surfacing) });
        const values = {
            moment,
            depth: `${fmtNum(inDive ? valueAt(profile.times, profile.depths, time) : 0, 0)}${NBSP}m`,
            ceiling: `${fmtNum(inDive ? valueAt(profile.times, profile.ceilings, time) : 0, 0)}${NBSP}m`,
            rate: `${fmtNum(valueAt(dive.times, model.rates, time), 2)}${NBSP}%/h`,
            total: percent(valueAt(dive.times, model.probabilities, time), 2)
        };
        for (const [name, value] of Object.entries(values)) $(`[data-readout=${name}]`).textContent = value;
    }

    function renderTable() {
        const rows = [...Object.entries(NEDU_TRIAL).map(([which, { divers, dcs }]) => ({
            name: text(`dives.${which}`, which), dive: trial[which],
            real: fill(text('trialResult', '{dcs} of {divers} ({percent})'), { dcs, divers, percent: percent(dcs / divers) })
        }))];
        if (plan) rows.push({ name: text('dives.table', 'Dive from the tables'), dive: fromTable, real: '–' });
        if (!own.error) rows.push({ name: text('dives.own', 'Your dive'), dive: own, real: '–' });
        const body = $('.risk-table tbody');
        body.replaceChildren(...rows.map(({ name, dive, real }) => {
            const row = document.createElement('tr');
            const cells = [name, percent(dive.peakGf, 0), ...RISK_MODELS.map(id => percent(dive.models[id].probability)), real];
            row.append(...cells.map((value, i) => {
                const cell = document.createElement(i ? 'td' : 'th');
                if (!i) cell.scope = 'row';
                cell.textContent = value;
                return cell;
            }));
            return row;
        }));
    }

    // ---- Events -----------------------------------------------------------------------------------------

    function pointTo(time) {
        // Hiding the charts under the pointer also counts as leaving them
        if (current().error) return;
        state.hover = time;
        renderReadout();
        charts.forEach(chart => chart.draw());
    }

    for (const button of root.querySelectorAll('[data-set]')) {
        button.addEventListener('click', () => {
            state[button.dataset.set] = button.dataset.value;
            state.hover = null;
            render();
        });
    }
    function updateOwn(dive) {
        own = dive;
        state.hover = null;
        render();
    }
    editor.addEventListener('change', event => {
        saveCurrentProfile(event.detail.diveSetup);
        updateOwn(readOwnDive());
    });
    editor.addEventListener('generatefailed', event => {
        event.preventDefault();
        updateOwn({ error: event.detail.reason === 'DecoCapExceededError' ? 'tooLong' : 'badInput' });
    });
    extraStop.addEventListener('input', () => updateOwn(readOwnDive()));
    const plots = $('.risk-plots');
    const follow = event => {
        const canvas = event.target.closest?.('canvas');
        if (!canvas) return;
        const { x } = charts[0].scales;
        const time = x.getValueForPixel(event.clientX - canvas.getBoundingClientRect().left);
        pointTo(Math.min(Math.max(time, 0), x.max));
    };
    plots.addEventListener('pointermove', follow);
    plots.addEventListener('pointerdown', follow);
    plots.addEventListener('pointerleave', event => {
        // A lifted finger leaves too, and the reader still wants to see the value
        if (event.pointerType === 'mouse') pointTo(null);
    });
    plots.addEventListener('keydown', event => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (!step) return;
        event.preventDefault();
        const { max } = charts[0].scales.x;
        pointTo(Math.min(Math.max((state.hover ?? current().surfacing) + step * max / 100, 0), max));
    });
    document.addEventListener('languagechange', render);
    watchThemeChanges(render);
    updateOwn(readOwnDive());
}
