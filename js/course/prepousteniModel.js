/**
 * Model kurzu P2 „Přepouštění mezi lahvemi“ (Výpočty s plyny, slide Přepouštění mezi lahvemi).
 * Kurzová podoba Pískoviště `sandbox/transfilling.html`: stejný výpočet (`js/physics/transfill.js`),
 * stejný průběh: nastav lahve, otevři ventily, tlaky se vyrovnají (animace 750 ms).
 *
 * Předvolby `?v1=18&p1=200&v2=15&p2=80#model-prepousteni` (objemy v l, tlaky z manometru v bar).
 */

import { equalizedPressure, surfaceVolume } from '../physics/transfill.js';
import { fmtNum, fmtGroup } from '../format.js';

const NBSP = ' ';
const r1 = (v) => Math.round(v * 10) / 10;
const bar = (v) => `${fmtNum(v, Number.isInteger(r1(v)) ? 0 : 1, 'cs')}${NBSP}bar`;
/** Litry s mezerou mezi tisíci (3 600 l), oddělovač vždy U+00A0 jako ve slidech. */
const litres = (v) => `${fmtGroup(Math.round(v), 0, 'cs').replace(/\s/g, NBSP)}${NBSP}l`;
const MAX_PRESSURE = 300; // stupnice náplně jako v Pískovišti

export const PREPOUSTENI_PARAMS = Object.freeze({
    v1: { min: 3, max: 20, step: 1, default: 18 },
    p1: { min: 0, max: 300, step: 10, default: 200 },
    v2: { min: 3, max: 20, step: 1, default: 15 },
    p2: { min: 0, max: 300, step: 10, default: 80 },
});

/**
 * Výsledek přepuštění.
 * @param {{v1: number, p1: number, v2: number, p2: number}} s
 */
export function transfillState({ v1, p1, v2, p2 }) {
    const g1 = surfaceVolume(p1, v1), g2 = surfaceVolume(p2, v2);
    return { v1, p1, v2, p2, g1, g2, total: g1 + g2, final: equalizedPressure(v1, p1, v2, p2) };
}

/**
 * Text odečtu: před otevřením zásoby, po otevření výsledek.
 * @param {ReturnType<typeof transfillState>} s
 * @param {boolean} open ventily otevřené
 * @returns {{main: string, sub: string}}
 */
export function transfillReadout(s, open) {
    const sum = `${litres(s.g1)} + ${litres(s.g2)} = ${litres(s.total)} vzduchu na hladině`;
    if (!open) return { main: `Zásoby: ${sum}`, sub: 'Kolik bude po vyrovnání? Odhadni a otevři ventily.' };
    return {
        main: `Tlak se vyrovná na ${bar(s.final)}`,
        sub: `${litres(s.total)} / ${litres(s.v1 + s.v2)} = ${bar(s.final)}. Vzduchu nepřibylo, jen se rozdělil.`,
    };
}

/**
 * Dvě lahve s hadicí a ventilem. Šířka lahve podle objemu, výška náplně podle tlaku (0–300 bar).
 * @param {{v1: number, p1: number, v2: number, p2: number}} shown objemy a právě zobrazené tlaky
 * @param {{open?: boolean, compact?: boolean}} [o]
 */
export function transfillSvg({ v1, p1, v2, p2 }, { open = false, compact = false } = {}) {
    const top = 90, bottom = 300, h = bottom - top;
    const width = (v) => 70 + v * 4; // 3 l → 82 px (popisek se vejde), 20 l → 150 px
    const cyl = (cx, v, p) => {
        const w = width(v), x = cx - w / 2;
        const fy = bottom - (Math.min(p, MAX_PRESSURE) / MAX_PRESSURE) * h;
        return `
        <rect class="tf-fill" x="${r1(x)}" y="${r1(fy)}" width="${r1(w)}" height="${r1(bottom - fy)}"/>
        <path class="tf-wall" d="M${r1(x)} ${bottom}V${top + 20}Q${r1(x)} ${top} ${r1(x + 20)} ${top}H${cx - 14}V${top - 24}H${cx + 14}V${top}H${r1(x + w - 20)}Q${r1(x + w)} ${top} ${r1(x + w)} ${top + 20}V${bottom}Z"/>
        ${compact ? '' : `
        <text class="tf-value" x="${cx}" y="${r1(bottom - fy < 44 ? fy - 10 : Math.max(fy, top + 30) + 32)}" text-anchor="middle">${bar(p)}</text>
        <text class="tf-label" x="${cx}" y="${bottom + 32}" text-anchor="middle">${fmtNum(v, 0, 'cs')}${NBSP}l</text>`}`;
    };
    const hose = `<path class="tf-hose" d="M170 ${top - 24}C170 20 430 20 430 ${top - 24}"/>
        <circle class="tf-valve${open ? ' tf-valve-open' : ''}" cx="300" cy="40" r="14"/>
        <path class="tf-valve-mark" d="${open ? 'M290 40H310' : 'M300 30V50'}"/>`;
    const view = compact ? '60 10 480 300' : '0 0 600 345';
    const size = compact ? ' width="100%" height="100%"' : ''; // náhled se vejde celý i do širokého tlačítka
    return `<svg viewBox="${view}"${size} role="img" aria-label="Lahev ${fmtNum(v1, 0, 'cs')}${NBSP}l s tlakem ${bar(p1)} a lahev ${fmtNum(v2, 0, 'cs')}${NBSP}l s tlakem ${bar(p2)}, ventily ${open ? 'otevřené' : 'zavřené'}">
        ${hose}${cyl(170, v1, p1)}${cyl(430, v2, p2)}
    </svg>`;
}

/**
 * Ovládání modelu v překryvu.
 * @param {{v1: number, p1: number, v2: number, p2: number}} initial
 * @param {(values: object) => void} [writeUrl]
 */
export function initPrepousteniModel(initial, writeUrl = () => {}) {
    const plot = document.getElementById('prepousteni-plot');
    const readout = document.getElementById('prepousteni-readout');
    const openBtn = document.getElementById('prepousteni-otevrit');
    const resetBtn = document.getElementById('prepousteni-znovu');
    if (!plot) return {};
    const keys = ['v1', 'p1', 'v2', 'p2'];
    const inputs = Object.fromEntries(keys.map(k => [k, document.getElementById(`prepousteni-${k}`)]));
    const outputs = Object.fromEntries(keys.map(k => [k, document.getElementById(`prepousteni-${k}-hodnota`)]));
    const s = { ...initial };
    let open = false, raf = 0;

    const draw = (shown) => { plot.innerHTML = transfillSvg(shown, { open }); };
    const render = (write) => {
        cancelAnimationFrame(raf);
        for (const k of keys) {
            const text = k.startsWith('v') ? `${s[k]}${NBSP}l` : `${s[k]}${NBSP}bar`;
            inputs[k].value = String(s[k]);
            inputs[k].setAttribute('aria-valuetext', text);
            outputs[k].textContent = text;
        }
        const st = transfillState(s);
        draw(open ? { ...s, p1: st.final, p2: st.final } : s);
        const r = transfillReadout(st, open);
        readout.innerHTML = `${r.main}<span class="course-readout-sub">${r.sub}</span>`;
        openBtn.disabled = open;
        if (write) writeUrl({ ...s });
    };
    const animate = () => {
        const st = transfillState(s);
        const start = performance.now();
        open = true;
        openBtn.disabled = true;
        const frame = (now) => {
            const t = Math.min(1, (now - start) / 750);
            const e = 1 - (1 - t) ** 3;
            draw({ ...s, p1: s.p1 + (st.final - s.p1) * e, p2: s.p2 + (st.final - s.p2) * e });
            if (t < 1) raf = requestAnimationFrame(frame);
            else render(false);
        };
        raf = requestAnimationFrame(frame);
    };
    for (const [k, el] of Object.entries(inputs)) el.addEventListener('input', () => { s[k] = Number(el.value); open = false; render(true); });
    openBtn.addEventListener('click', animate);
    resetBtn.addEventListener('click', () => { open = false; render(false); });
    render(false);
    return {
        onOpen() { open = false; render(false); },
        onClose() { cancelAnimationFrame(raf); writeUrl({ v1: null, p1: null, v2: null, p2: null }); },
    };
}

/** Náhled na slidu: lahve ze slidu (18 l na 200 bar a 15 l na 80 bar), ventily zavřené. */
export function prepousteniThumb() {
    return transfillSvg({ v1: 18, p1: 200, v2: 15, p2: 80 }, { compact: true });
}
