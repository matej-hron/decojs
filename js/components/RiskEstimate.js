/**
 * The DCS risk of a planned dive by both models and links to the pages that explain it, folded under one line.
 * Used by the planner (sandbox/index.html) and the tables (sandbox/deco-table.html). Texts: `riskEstimate` in locales/.
 */

import { hasHelium, RISK_MODELS, riskEstimate, setupDive } from '../risk/riskDive.js';
import { encodeTablePlan, tableDives } from '../risk/tableDives.js';
import { saveCurrentProfile } from '../sandboxProfiles.js';
import { fmtNum } from '../format.js';
import { translate } from '../i18n.js';

const NBSP = '\u00a0';
const NAMES = { parker1992: 'Parker', howle2017: 'Howle' };

const t = (key, fallback) => translate(`riskEstimate.${key}`, fallback);

/** Closed until the reader opens it; then it stays open while the dive changes. */
function fold(container, content) {
    const open = container.querySelector('details')?.open ?? container.dataset.open === 'true';
    container.innerHTML = `<details${open ? ' open' : ''}><summary>${t('title', 'Estimated DCS risk')}</summary>${content}</details>`;
    container.hidden = false;
}

function clear(container) {
    const details = container.querySelector('details');
    if (details) container.dataset.open = details.open; // a dive can be invalid for a while during editing
    container.hidden = true;
    container.replaceChildren();
}

/** Always both models, so that the number doesn't look more certain than it is. */
function render(container, { estimate, scope = '', notes, chart, explain }) {
    const values = RISK_MODELS.map(id => `${NAMES[id]}${NBSP}<strong>${fmtNum(estimate[id] * 100, 1)}${NBSP}%</strong>`).join(', ');
    fold(container, `<p class="risk-estimate-value">${scope}${values}</p>
        ${notes.map(note => `<p>${note}</p>`).join('')}
        <p class="risk-estimate-links"><a href="../lab/risk.html?${new URLSearchParams(chart)}">${t('chart', 'When the risk arises, in a chart')}</a>
        <a href="../lab/risk-model.html${explain ? `?${new URLSearchParams(explain)}` : ''}">${t('explain', 'How the model works')}</a></p>`);
}

const origin = () => t('origin', 'The estimate comes from trial dives of the US Navy; don’t plan a dive by it.');

/** The dive of the planner. The risk pages open the dive saved in this browser, so a link saves it first. */
export function renderSetupRisk(container, setup, valid = true) {
    clear(container);
    const waypoints = setup?.dives?.[0]?.waypoints;
    if (!valid || !(waypoints?.length > 2) || waypoints.at(-1).depth !== 0) return;
    if (hasHelium(setup)) {
        fold(container, `<p>${t('helium', 'There is no DCS risk estimate for this dive: the models don’t know helium.')}</p>`);
        return;
    }
    let estimate;
    try {
        estimate = riskEstimate(setupDive(setup));
    } catch (error) {
        if (error.name === 'InvalidRequest') return;
        throw error;
    }
    const notes = [origin()];
    if (setup.environment?.altitude > 0) notes.push(translate('risk.altitude', 'The models come from dives at sea level. For a lake at altitude the percentage is only a guess.'));
    render(container, { estimate, notes, chart: { dive: 'own' }, explain: { dive: 'own' } });
    for (const link of container.querySelectorAll('.risk-estimate-links a')) {
        // pointerdown comes before every way of opening a link with a mouse, click also from the keyboard
        for (const type of ['pointerdown', 'click']) link.addEventListener(type, () => saveCurrentProfile(setup));
    }
}

/** The dive or the series of dives found in the tables. @param {Array} plan - from tablePlan() */
export function renderTableRisk(container, plan) {
    const series = plan.length > 1;
    const link = { dive: 'table', table: encodeTablePlan(plan) };
    render(container, {
        estimate: riskEstimate(tableDives(plan)),
        scope: series ? `${t('series', 'All the dives together')}: ` : '',
        notes: [t('table', 'Worked out for the real depth and time, the stop from the table and an ascent at 10 m/min.'), origin()],
        chart: link,
        explain: series ? null : link // the explaining page follows one dive
    });
}
