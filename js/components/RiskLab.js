/**
 * Experiment „Riziko DCS v čase“ (lab/risk.html): one dive seen by Bühlmann (depth and ceiling) and below it,
 * on the same time axis, by the statistical risk models. Calculations: js/risk/riskDive.js.
 */

import {
    analyseDive, hasHelium, lengthenLastStop, NEDU_TRIAL, neduDive, oxygenAtDepth, RISK_MODELS, rateScale, setupDive, valueAt
} from '../risk/riskDive.js';
import { loadCurrentProfile, loadProfiles, saveCurrentProfile } from '../sandboxProfiles.js';
import { DiveSetupEditor } from './DiveSetupEditor.js';
import { applyChartTheme, theme, watchThemeChanges } from '../charts/chartTheme.js';
import { fmtNum } from '../format.js';
import { translate } from '../i18n.js';

const NBSP = '\u00a0';
const AXIS_WIDTH = 58;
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
    const state = { dive: 'own', model: 'parker1992', range: 'hours', hover: null };
    const trial = Object.fromEntries(Object.keys(NEDU_TRIAL).map(which => [which, analyseDive(neduDive(which))]));
    let charts = [];
    let own;

    const current = () => (state.dive === 'own' ? own : trial[state.dive]);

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
        $('.risk-setup').hidden = state.dive !== 'own';
        $('.risk-trial').hidden = state.dive === 'own';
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

    function renderSummary(dive) {
        for (const id of RISK_MODELS) $(`[data-total=${id}]`).textContent = percent(dive.models[id].probability);
        $('[data-total=gf]').textContent = percent(dive.peakGf, 0);
        $('[data-total=after]').textContent = percent(dive.models[state.model].shareAfterSurfacing, 0);
        const { tissues } = dive.models[state.model];
        TISSUES.forEach((name, i) => {
            $(`[data-tissue=${name}]`).textContent = fill(text('tissue', '{name}, half-time {halfTime}: {share} of the risk'), {
                name: text(`tissues.${name}`, name),
                halfTime: duration(tissues[i].halfTime),
                share: percent(tissues[i].share, 0)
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

    function options(dive, y, last) {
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
                    max: Math.ceil(dive.surfacing + AFTER_DIVE[state.range]),
                    grid: { display: false },
                    title: { display: last, text: text(state.range === 'dive' ? 'axis.minutes' : 'axis.hours', 'Time') },
                    ticks: {
                        display: last,
                        maxRotation: 0,
                        ...(state.range === 'dive' ? {} : { stepSize: state.range === 'day' ? 240 : 60, callback: v => fmtNum(v / 60, 0) })
                    }
                },
                y: {
                    stacked: false,
                    beginAtZero: true,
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
                options: options(dive, { reverse: true, ticks: { callback: v => fmtNum(v, 0) } }, false)
            },
            {
                data: { datasets: areas },
                options: options(dive, { max: scale.max, ticks: { maxTicksLimit: 5, callback: v => fmtNum(v, 1) } }, false)
            },
            {
                data: { datasets: [
                    line(times, model.probabilities.map(p => p * 100), cssVar('--text')),
                    line(times, dive.models[other].probabilities.map(p => p * 100), cssVar('--text-subtle'), { borderDash: [5, 4], borderWidth: 1.5 })
                ] },
                options: options(dive, { ticks: { maxTicksLimit: 5, callback: v => fmtNum(v, Number.isInteger(v) ? 0 : 1) }, grace: '5%' }, true)
            }
        ];
    }

    function renderCharts(dive) {
        applyChartTheme();
        const scale = rateScale(dive.models[state.model]);
        $('.risk-peak').hidden = !scale.cut;
        $('.risk-peak').textContent = fill(text('peak', 'The fast tissue briefly peaks at {value} % per hour, above the edge of the chart.'), { value: fmtNum(scale.peak, 1) });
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
