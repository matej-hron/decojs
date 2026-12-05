/**
 * Model kurzu P2 „Plnění z kaskády“ (Výpočty s plyny, slide Plnění z kaskády).
 * Kurzová podoba Pískoviště `sandbox/cascade-filling.html`: stejný výpočet (`equalizedPressureMany`
 * v `js/physics/transfill.js`). Zásobníky a lahev jsou z příkladu na slidu: 3 × 40 l na 60, 150 a 200 bar,
 * lahev 15 l na 30 bar. Tlačítkem se lahev propojí s jedním zásobníkem, tlaky se vyrovnají (animace 750 ms).
 */

import { equalizedPressureMany } from '../physics/transfill.js';
import { fmtNum } from '../format.js';

const NBSP = ' ';
const r1 = (v) => Math.round(v * 10) / 10;
const bar = (v) => `${fmtNum(Math.round(v), 0, 'cs')}${NBSP}bar`;
const MAX_PRESSURE = 250; // stupnice náplně

export const KASKADA = Object.freeze({
    tankVolume: 40, // l
    tanks: Object.freeze([60, 150, 200]), // bar
    bottleVolume: 15, // l
    bottle: 30, // bar
});

export const initialCascade = () => ({ tanks: [...KASKADA.tanks], bottle: KASKADA.bottle, steps: [] });

/**
 * Propojí lahev se zásobníkem `i` a vyrovná tlaky.
 * @param {ReturnType<typeof initialCascade>} s
 * @param {number} i
 */
export function fillFrom(s, i) {
    const p = equalizedPressureMany([{ p: s.tanks[i], v: KASKADA.tankVolume }, { p: s.bottle, v: KASKADA.bottleVolume }]);
    const tanks = s.tanks.map((t, j) => (j === i ? p : t));
    return { tanks, bottle: p, steps: [...s.steps, { tank: i, from: s.tanks[i], to: p }] };
}

/** Lze ze zásobníku ještě plnit (má vyšší tlak než lahev)? */
export const canFill = (s, i) => s.tanks[i] - s.bottle > 0.5;

/** Kolik by lahev měla jen z nejplnějšího zásobníku, naráz. */
export const singleFill = () => equalizedPressureMany([
    { p: Math.max(...KASKADA.tanks), v: KASKADA.tankVolume }, { p: KASKADA.bottle, v: KASKADA.bottleVolume },
]);

/**
 * Text odečtu.
 * @param {ReturnType<typeof initialCascade>} s
 * @returns {{main: string, sub: string}}
 */
export function cascadeReadout(s) {
    const main = `Lahev ${KASKADA.bottleVolume}${NBSP}l: ${bar(s.bottle)}`;
    if (!s.steps.length) return { main, sub: 'Vyber zásobník, ze kterého plníš. Kterým začneš?' };
    const path = s.steps.map(st => `z${NBSP}${bar(st.from)} → ${bar(st.to)}`).join(', ');
    const done = KASKADA.tanks.every((_, i) => !canFill(s, i));
    if (!done) return { main, sub: path };
    return { main, sub: `${path}. Jen ze zásobníku ${bar(Math.max(...KASKADA.tanks))} naráz by to bylo ${bar(singleFill())}.` };
}

/**
 * Tři zásobníky a lahev, hadice k aktivnímu zásobníku.
 * @param {{tanks: number[], bottle: number}} shown
 * @param {{active?: number|null, compact?: boolean}} [o]
 */
export function cascadeSvg({ tanks, bottle }, { active = null, compact = false } = {}) {
    const top = 80, bottom = 290, h = bottom - top;
    const cyl = (cx, w, p, vol, cls) => {
        const x = cx - w / 2;
        const fy = bottom - (Math.min(p, MAX_PRESSURE) / MAX_PRESSURE) * h;
        return `
        <rect class="tf-fill${cls}" x="${r1(x)}" y="${r1(fy)}" width="${w}" height="${r1(bottom - fy)}"/>
        <path class="tf-wall" d="M${r1(x)} ${bottom}V${top + 18}Q${r1(x)} ${top} ${r1(x + 18)} ${top}H${cx - 12}V${top - 20}H${cx + 12}V${top}H${r1(x + w - 18)}Q${r1(x + w)} ${top} ${r1(x + w)} ${top + 18}V${bottom}Z"/>
        ${compact ? '' : `
        <text class="tf-value" x="${cx}" y="${r1(bottom - fy < 44 ? fy - 10 : Math.max(fy, top + 30) + 32)}" text-anchor="middle">${bar(p)}</text>
        <text class="tf-label" x="${cx}" y="${bottom + 32}" text-anchor="middle">${vol}${NBSP}l</text>`}`;
    };
    const tx = [90, 210, 330], bx = 500;
    const hose = active === null ? '' : `<path class="tf-hose" d="M${tx[active]} ${top - 20}C${tx[active]} 20 ${bx} 20 ${bx} ${top - 20}"/>`;
    const view = compact ? '20 10 560 290' : '0 0 600 335';
    const size = compact ? ' width="100%" height="100%"' : '';
    return `<svg viewBox="${view}"${size} role="img" aria-label="Kaskáda: zásobníky ${tanks.map(bar).join(', ')}, lahev ${bar(bottle)}">
        ${hose}
        ${tanks.map((p, i) => cyl(tx[i], 96, p, KASKADA.tankVolume, '')).join('')}
        ${cyl(bx, 70, bottle, KASKADA.bottleVolume, ' tf-fill-target')}
        ${compact ? '' : `<text class="tf-label" x="210" y="${bottom + 34 + 30}" text-anchor="middle">zásobníky kaskády</text>
        <text class="tf-label" x="${bx}" y="${bottom + 34 + 30}" text-anchor="middle">tvoje lahev</text>`}
    </svg>`;
}

/**
 * Ovládání modelu v překryvu: tlačítka `data-kaskada="0|1|2|znovu"`.
 * @param {HTMLElement} root prvek modelu (`#model-kaskada`)
 */
export function initKaskadaModel(root) {
    const plot = root.querySelector('[data-kaskada-plot]');
    const readout = root.querySelector('[data-kaskada-readout]');
    const buttons = [...root.querySelectorAll('[data-kaskada]')];
    let s = initialCascade(), raf = 0, busy = false;

    const render = (shown = s, active = null) => {
        plot.innerHTML = cascadeSvg(shown, { active });
        const r = cascadeReadout(s);
        readout.innerHTML = `${r.main}<span class="course-readout-sub">${r.sub}</span>`;
        for (const b of buttons) {
            const i = Number(b.dataset.kaskada);
            if (Number.isInteger(i)) b.disabled = busy || !canFill(s, i);
        }
    };
    const fill = (i) => {
        const before = s;
        const after = fillFrom(s, i);
        const start = performance.now();
        busy = true;
        const frame = (now) => {
            const t = Math.min(1, (now - start) / 750);
            const e = 1 - (1 - t) ** 3;
            const tanks = before.tanks.map((p, j) => (j === i ? p + (after.tanks[j] - p) * e : p));
            render({ tanks, bottle: before.bottle + (after.bottle - before.bottle) * e }, i);
            if (t < 1) raf = requestAnimationFrame(frame);
            else { s = after; busy = false; render(s, i); }
        };
        raf = requestAnimationFrame(frame);
    };
    for (const b of buttons) {
        b.addEventListener('click', () => {
            if (b.dataset.kaskada === 'znovu') { cancelAnimationFrame(raf); busy = false; s = initialCascade(); render(); }
            else fill(Number(b.dataset.kaskada));
        });
    }
    render();
    return {
        onOpen() { cancelAnimationFrame(raf); busy = false; s = initialCascade(); render(); },
        onClose() { cancelAnimationFrame(raf); },
    };
}

/** Náhled na slidu: výchozí stav příkladu. */
export function kaskadaThumb() {
    return cascadeSvg(initialCascade(), { compact: true });
}
