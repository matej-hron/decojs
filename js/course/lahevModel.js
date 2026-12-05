/**
 * Model kurzu P2 „Lahev na slunci a ve vodě“ (Stavová rovnice, slide Lahev na slunci a ve vodě).
 * Kurzová podoba Pískoviště `sandbox/gas-law.html`: stejný výpočet (`js/physics/gasLaw.js`),
 * stejné barvy lahve podle teploty a stejná hranice pracovního tlaku 200 bar a zkušebního 300 bar.
 *
 * Předvolby `?tlak=200&t1=20&t2=50#model-lahev` (tlak z manometru v bar, teploty ve °C).
 */

import { pressureAfterTemperatureChange } from '../physics/gasLaw.js';
import { fmtNum } from '../format.js';

const NBSP = ' ';
const r1 = (v) => Math.round(v * 10) / 10;
/** Tlak na desetiny, celé číslo bez „,0“ (200 bar, 220,5 bar). */
const bar = (v) => `${fmtNum(v, Number.isInteger(r1(v)) ? 0 : 1, 'cs')}${NBSP}bar`;
const deg = (v) => `${fmtNum(v, 0, 'cs')}${NBSP}°C`;

export const WORKING_PRESSURE = 200; // bar, jako v Pískovišti
export const TEST_PRESSURE = 300; // bar, 1,5 × pracovní

export const LAHEV_PARAMS = Object.freeze({
    tlak: { min: 50, max: 300, step: 10, default: 200 },
    t1: { min: -10, max: 80, step: 1, default: 20 },
    t2: { min: -10, max: 80, step: 1, default: 50 },
});

/** Barva náplně podle teploty (stupně jako přechody v Pískovišti). */
export function fillColor(tempC) {
    if (tempC <= 0) return '#3498db';
    if (tempC <= 15) return '#5dade2';
    if (tempC <= 30) return '#85c1e9';
    if (tempC <= 50) return '#f0b27a';
    return '#e74c3c';
}

/**
 * Výsledek modelu.
 * @param {{tlak: number, t1: number, t2: number}} s
 */
export function lahevState({ tlak, t1, t2 }) {
    const p2 = pressureAfterTemperatureChange(tlak, t1, t2);
    return { p1: tlak, t1, t2, p2, delta: p2 - tlak };
}

/**
 * Text odečtu.
 * @param {ReturnType<typeof lahevState>} s
 * @returns {{main: string, sub: string}}
 */
export function lahevReadout(s) {
    const sign = s.delta >= 0 ? '+' : '−';
    const main = `Manometr ukáže ${bar(s.p2)} (${sign}${bar(Math.abs(s.delta))})`;
    let sub;
    if (s.p2 > TEST_PRESSURE) sub = `Nad zkušebním tlakem ${TEST_PRESSURE}${NBSP}bar. Nebezpečí!`;
    else if (s.p2 > WORKING_PRESSURE) sub = `Nad pracovním tlakem ${WORKING_PRESSURE}${NBSP}bar. Lahev nenech na slunci.`;
    else if (s.delta < -0.05) sub = 'Vzduchu neubylo, jen je studený.';
    else if (s.delta > 0.05) sub = 'Vzduchu nepřibylo, jen je teplý.';
    else sub = 'Stejná teplota, stejný tlak.';
    return { main, sub };
}

/**
 * Dvě lahve: před a po změně teploty. Výška náplně podle tlaku (stupnice 0–300 bar).
 * @param {ReturnType<typeof lahevState>} s
 * @param {{compact?: boolean}} [o]
 */
export function lahevSvg(s, { compact = false } = {}) {
    const top = 60, bottom = 280, h = bottom - top, max = TEST_PRESSURE;
    const y = (p) => bottom - (Math.min(p, max) / max) * h;
    const cyl = (x, p, t, label) => `
        <rect class="lh-fill" x="${x}" y="${r1(y(p))}" width="120" height="${r1(bottom - y(p))}" style="fill:${fillColor(t)}"/>
        <path class="lh-wall" d="M${x} ${bottom}V${top + 20}Q${x} ${top} ${x + 20} ${top}H${x + 40}V${top - 22}H${x + 80}V${top}H${x + 100}Q${x + 120} ${top} ${x + 120} ${top + 20}V${bottom}Z"/>
        ${compact ? '' : `
        <text class="lh-value" x="${x + 60}" y="${r1(Math.max(y(p), top + 30) + 32)}" text-anchor="middle">${bar(p)}</text>
        <text class="lh-label" x="${x + 60}" y="${bottom + 30}" text-anchor="middle">${label} ${deg(t)}</text>`}`;
    const mark = (p, text) => `
        <line class="lh-mark" x1="140" y1="${y(p)}" x2="470" y2="${y(p)}"/>
        ${compact ? '' : `<text class="lh-label lh-small" x="476" y="${y(p) + 6}">${text}</text>`}`;
    const view = compact ? '130 20 350 275' : '0 0 600 320';
    return `<svg viewBox="${view}" role="img" aria-label="Lahev při ${deg(s.t1)} má ${bar(s.p1)}, při ${deg(s.t2)} ${bar(s.p2)}">
        ${mark(WORKING_PRESSURE, 'pracovní')}${mark(TEST_PRESSURE, 'zkušební')}
        ${cyl(150, s.p1, s.t1, 'před')}
        <path class="lh-arrow" d="M282 ${(top + bottom) / 2}h30m-10 -10l10 10l-10 10"/>
        ${cyl(330, s.p2, s.t2, 'po')}
    </svg>`;
}

/**
 * Ovládání modelu v překryvu.
 * @param {{tlak: number, t1: number, t2: number}} initial
 * @param {(values: object) => void} [writeUrl] zápis předvolby do adresy
 */
export function initLahevModel(initial, writeUrl = () => {}) {
    const plot = document.getElementById('lahev-plot');
    const readout = document.getElementById('lahev-readout');
    if (!plot) return {};
    const inputs = Object.fromEntries(['tlak', 't1', 't2'].map(k => [k, document.getElementById(`lahev-${k}`)]));
    const outputs = Object.fromEntries(['tlak', 't1', 't2'].map(k => [k, document.getElementById(`lahev-${k}-hodnota`)]));
    const s = { ...initial };

    const render = (write) => {
        for (const k of Object.keys(inputs)) {
            const text = k === 'tlak' ? `${s.tlak}${NBSP}bar` : deg(s[k]);
            inputs[k].value = String(s[k]);
            inputs[k].setAttribute('aria-valuetext', text);
            outputs[k].textContent = text;
        }
        const st = lahevState(s);
        plot.innerHTML = lahevSvg(st);
        const r = lahevReadout(st);
        readout.innerHTML = `${r.main}<span class="course-readout-sub">${r.sub}</span>`;
        if (write) writeUrl({ tlak: s.tlak, t1: s.t1, t2: s.t2 });
    };
    for (const [k, el] of Object.entries(inputs)) el.addEventListener('input', () => { s[k] = Number(el.value); render(true); });
    render(false);
    return { onClose() { writeUrl({ tlak: null, t1: null, t2: null }); } };
}

/** Náhled na slidu: lahev 200 bar z 20 °C na slunci 50 °C. */
export function lahevThumb() {
    return lahevSvg(lahevState({ tlak: 200, t1: 20, t2: 50 }), { compact: true });
}
