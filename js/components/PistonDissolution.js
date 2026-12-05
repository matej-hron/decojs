/**
 * Model „Píst nad vodou“ (kurz P2, Henry): válec s vodou, nad ní plyn pod pístem se závažím.
 * Fyzika je v `js/physics/dissolution.js`; tady jen kresba (SVG) a ovládání.
 *
 * Tečky jsou částice plynu: nad vodou volný plyn, ve vodě rozpuštěný (stejné měřítko, celkový počet se nemění,
 * dokud neunikají bubliny do plynu nad hladinou, i ty se ale vracejí pod píst).
 */

import { initialState, step, gasVolume, saturation } from '../physics/dissolution.js';
import { fmtNum } from '../format.js';

const NBSP = ' ';
const DOTS_PER_UNIT = 30;
const X0 = 170, X1 = 430, BOTTOM = 285, WATER_TOP = 200, V_PX = 140; // objem 1 = 140 px
const r1 = (v) => Math.round(v * 10) / 10;
const fmt2 = (v) => fmtNum(v, 2, 'cs');

/** Pseudonáhodné, ale stálé pozice teček (stejný obrázek při každém vykreslení). */
function seeded(i, salt) {
    const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
    return x - Math.floor(x);
}

/**
 * SVG válce.
 * @param {ReturnType<typeof initialState>} s
 * @param {{bubbles?: {x: number, y: number, r: number}[], t?: number}} [o]
 */
export function pistonSvg(s, { bubbles = [], t = 0 } = {}) {
    const pistonY = WATER_TOP - gasVolume(s) * V_PX;
    const gasDots = Math.round(s.gas * DOTS_PER_UNIT);
    const waterDots = Math.round(s.dissolved * DOTS_PER_UNIT);
    const dot = (i, salt, yTop, yBottom) => {
        const jx = Math.sin(t * 3 + i) * 3, jy = Math.cos(t * 2.5 + i * 1.7) * 3;
        const x = X0 + 10 + seeded(i, salt) * (X1 - X0 - 20) + jx;
        const y = yTop + 6 + seeded(i, salt + 1) * Math.max(0, yBottom - yTop - 12) + jy;
        return `<circle class="pd-dot" cx="${r1(x)}" cy="${r1(Math.min(yBottom - 4, Math.max(yTop + 4, y)))}" r="4"/>`;
    };
    const gas = Array.from({ length: gasDots }, (_, i) => dot(i, 1, pistonY + 14, WATER_TOP)).join('');
    const water = Array.from({ length: waterDots }, (_, i) => dot(i, 7, WATER_TOP, BOTTOM)).join('');
    const weights = Array.from({ length: Math.max(0, Math.round((s.load - 1) / 0.5)) }, (_, i) =>
        `<rect class="pd-weight" x="${X0 + 70}" y="${r1(pistonY - 18 - i * 18)}" width="${X1 - X0 - 140}" height="16" rx="3"/>`).join('');
    const bub = bubbles.map(b => `<circle class="pd-bubble" cx="${r1(b.x)}" cy="${r1(b.y)}" r="${r1(b.r)}"/>`).join('');
    return `<svg viewBox="0 0 600 300" role="img" aria-label="Válec s vodou a plynem pod pístem, tlak plynu ${fmt2(s.gasPressure)} bar, objem plynu ${fmt2(gasVolume(s))}">
        <rect class="pd-water" x="${X0}" y="${WATER_TOP}" width="${X1 - X0}" height="${BOTTOM - WATER_TOP}"/>
        <rect class="pd-gas" x="${X0}" y="${r1(pistonY + 12)}" width="${X1 - X0}" height="${r1(WATER_TOP - pistonY - 12)}"/>
        ${water}${gas}${bub}
        <rect class="pd-piston" x="${X0}" y="${r1(pistonY)}" width="${X1 - X0}" height="12"/>
        <line class="pd-rod" x1="300" y1="${r1(pistonY)}" x2="300" y2="${r1(pistonY - 10)}"/>
        ${weights}
        <path class="pd-wall" d="M${X0} 10V${BOTTOM}H${X1}V10"/>
        <line class="pd-mark" x1="${X1 + 6}" y1="${WATER_TOP - V_PX}" x2="${X1 + 26}" y2="${WATER_TOP - V_PX}"/>
        <text class="pd-label" x="${X1 + 32}" y="${WATER_TOP - V_PX + 7}">1 bar</text>
        <line class="pd-mark" x1="${X1 + 6}" y1="${WATER_TOP - V_PX / 2}" x2="${X1 + 26}" y2="${WATER_TOP - V_PX / 2}"/>
        <text class="pd-label" x="${X1 + 32}" y="${WATER_TOP - V_PX / 2 + 7}">2 bar (Boyle)</text>
        <text class="pd-label" x="${X0 - 12}" y="${WATER_TOP + 48}" text-anchor="end">voda</text>
        <text class="pd-label" x="${X0 - 12}" y="${r1((pistonY + WATER_TOP) / 2 + 12)}" text-anchor="end">plyn</text>
    </svg>`;
}

/**
 * Odečet modelu.
 * @param {ReturnType<typeof initialState>} s
 * @returns {{main: string, sub: string}}
 */
export function pistonReadout(s) {
    const main = `Tlak plynu ${fmt2(s.gasPressure)}${NBSP}bar, ve vodě ${fmt2(s.tension)}${NBSP}bar`;
    const sat = saturation(s);
    let sub;
    if (s.bubbles) sub = `Voda je přesycená ${fmtNum(sat, 1, 'cs')}×: plyn uniká bublinami.`;
    else if (sat > 1.02) sub = 'Voda je přesycená, plyn se z ní pomalu vrací pod píst.';
    else if (sat < 0.98) sub = `Plyn se rozpouští, voda je nasycená z ${Math.round(sat * 100)}${NBSP}%. Píst ještě klesá.`;
    else sub = 'Voda je nasycená, píst stojí.';
    return { main, sub };
}

/**
 * Ovládání modelu v překryvu: tlačítka zatížit, odlehčit pomalu, odlehčit najednou, znovu.
 * @param {HTMLElement} root prvek modelu (`#model-pist`)
 * @returns {{onOpen: () => void, onClose: () => void}}
 */
export function initPistonModel(root) {
    const plot = root.querySelector('[data-pist-plot]');
    const readout = root.querySelector('[data-pist-readout]');
    const buttons = Object.fromEntries([...root.querySelectorAll('[data-pist]')].map(b => [b.dataset.pist, b]));
    let s = initialState(1);
    let rampRate = Infinity;
    let bubbles = [];
    let raf = 0, last = 0;

    const render = () => {
        plot.innerHTML = pistonSvg(s, { bubbles, t: s.time });
        const r = pistonReadout(s);
        readout.innerHTML = `${r.main}<span class="course-readout-sub">${r.sub}</span>`;
        buttons.zatizit.disabled = s.load >= 2;
        buttons.pomalu.disabled = s.load <= 1;
        buttons.najednou.disabled = s.load <= 1;
    };
    const frame = (now) => {
        const dt = Math.min(0.05, (now - (last || now)) / 1000);
        last = now;
        s = step(s, dt, { rampRate });
        if (s.bubbles && Math.random() < dt * 25) {
            bubbles.push({ x: X0 + 15 + Math.random() * (X1 - X0 - 30), y: BOTTOM - 8 - Math.random() * 40, r: 3 + Math.random() * 3 });
        }
        bubbles = bubbles.map(b => ({ ...b, y: b.y - dt * 90, r: b.r + dt * 2 })).filter(b => b.y > WATER_TOP + b.r);
        render();
        raf = requestAnimationFrame(frame);
    };
    const set = (load, rate) => { s = { ...s, load }; rampRate = rate; };
    buttons.zatizit.addEventListener('click', () => set(2, Infinity));
    buttons.pomalu.addEventListener('click', () => set(1, 0.05));
    buttons.najednou.addEventListener('click', () => set(1, Infinity));
    buttons.znovu.addEventListener('click', () => { s = initialState(1); bubbles = []; rampRate = Infinity; render(); });
    render();
    return {
        onOpen() { last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); },
        onClose() { cancelAnimationFrame(raf); raf = 0; },
    };
}

/** Náhled na slidu: stav chvíli po zatížení na 2 bar. */
export function pistonThumb() {
    let s = { ...initialState(1), load: 2 };
    for (let i = 0; i < 60; i++) s = step(s, 0.1);
    return pistonSvg(s).replace('viewBox="0 0 600 300"', 'viewBox="100 0 440 300"'); // náhled jen kolem válce
}
