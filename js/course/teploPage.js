/**
 * Kapitola P2 Přenos tepla (slidy 57–60, slide 60 je konec přednášky). Řezy neoprenem na slidu 59 jsou statické SVG.
 * Model „Tepelná bilance“ (nový slide, J kap. 10.4): produkce tepla proti ztrátám oblekem a dýcháním,
 * předvolby `?oblek=1..3&zatez=0|1&hloubka=&voda=#model-bilance`.
 */

import { initChapter } from './chapter.js';
import { initModelOverlays, initPresetLinks } from './modelOverlay.js';
import { readParams, syncUrl } from './modelParams.js';
import { registerServiceWorker } from '../swRegister.js';
import { heatBalance, SUITS, EFFORTS } from '../physics/heatBalance.js';

const NBSP = ' ';
/** Souřadnice SVG na desetiny. */
const r1 = (v) => Math.round(v * 10) / 10;
const SUIT_KEYS = Object.keys(SUITS); // oblek=1 → neopren5, 2 → neopren7, 3 → suchy
const EFFORT_KEYS = Object.keys(EFFORTS); // zatez=0 → klid, 1 → práce

export const BALANCE_PARAMS = {
    oblek: { min: 1, max: SUIT_KEYS.length, step: 1, default: 2 },
    zatez: { min: 0, max: 1, step: 1, default: 1 },
    hloubka: { min: 0, max: 40, step: 1, default: 20 },
    voda: { min: 4, max: 30, step: 1, default: 15 },
};

/** Zaokrouhlí výkon na desítky wattů (model je orientační). */
export const roundW = (w) => Math.round(w / 10) * 10;
const watts = (w) => `${roundW(w).toLocaleString('cs-CZ').replace(/\s/g, NBSP)}${NBSP}W`;

/**
 * Text odečtu modelu.
 * @param {ReturnType<typeof heatBalance>} b
 * @returns {{main: string, sub: string}}
 */
export function balanceReadout(b) {
    const main = `Tělo vyrobí ${watts(b.production)}, ztrácíš ${watts(b.losses)}`;
    const ratio = b.losses / b.production;
    let sub;
    if (b.balance >= 0) sub = 'Tělo stačí ztráty krýt.';
    else if (ratio >= 1.9) sub = `Ztrácíš ${(Math.round(ratio * 10) / 10).toLocaleString('cs-CZ')}× víc tepla, než tělo vyrobí. Rychle chladneš.`;
    else sub = `Ztrácíš o${NBSP}${watts(-b.balance)} víc, než tělo vyrobí. Pomalu chladneš.`;
    return { main, sub };
}

/**
 * SVG se sloupci: produkce a ztráty (oblek + dýchání nad sebou).
 * @param {ReturnType<typeof heatBalance>} b
 * @param {{compact?: boolean, max?: number}} [o]
 */
export function balanceSvg(b, { compact = false, max = 1200 } = {}) {
    const W = 600, H = 300, base = 250, top = 30, barW = 150;
    const scale = (w) => (Math.min(w, max) / max) * (base - top);
    const bar = (x, y0, w, cls) => {
        const h = scale(w);
        return { svg: `<rect class="${cls}" x="${x}" y="${r1(y0 - h)}" width="${barW}" height="${r1(h)}"/>`, y: y0 - h };
    };
    const prod = bar(110, base, b.production, 'hb-prod');
    const suit = bar(340, base, b.suit, 'hb-suit');
    const breath = bar(340, suit.y, Math.min(b.losses, max) - Math.min(b.suit, max), 'hb-breath'); // sloupec ztrát nepřeroste osu
    const over = b.losses > max ? `<text x="415" y="${top - 6}" text-anchor="middle" class="hb-label">↑</text>` : '';
    const labels = compact ? '' : `
        <text x="185" y="${r1(prod.y - 10)}" text-anchor="middle" class="hb-value">${watts(b.production)}</text>
        <text x="415" y="${r1(Math.max(breath.y, top) - 10)}" text-anchor="middle" class="hb-value">${watts(b.losses)}</text>
        <text x="185" y="280" text-anchor="middle" class="hb-label">tělo vyrobí</text>
        <text x="415" y="280" text-anchor="middle" class="hb-label">ztráty</text>
        ${b.suit > 60 ? `<text x="415" y="${r1((base + suit.y) / 2 + 8)}" text-anchor="middle" class="hb-in">oblek</text>` : ''}
        ${b.breathing > 0 ? `<text x="500" y="${r1((suit.y + breath.y) / 2 + 8)}" class="hb-label">← dýchání</text>` : ''}`;
    const view = compact ? '60 20 480 240' : `0 0 ${W} ${H}`; // náhled bez popisků: jen sloupce, větší
    return `<svg viewBox="${view}" role="img" aria-label="Sloupce: tělo vyrobí ${watts(b.production)}, ztráty oblekem a dýcháním ${watts(b.losses)}">
        <line class="hb-axis" x1="60" y1="${base}" x2="${W - 60}" y2="${base}"/>
        ${prod.svg}${suit.svg}${breath.svg}${over}${labels}
    </svg>`;
}

function initBalanceModel(initial) {
    const plot = document.getElementById('bilance-plot');
    const readout = document.getElementById('bilance-readout');
    const depth = document.getElementById('bilance-hloubka');
    const water = document.getElementById('bilance-voda');
    const depthOut = document.getElementById('bilance-hloubka-hodnota');
    const waterOut = document.getElementById('bilance-voda-hodnota');
    const suitBtns = [...document.querySelectorAll('#model-bilance [data-oblek]')];
    const effortBtns = [...document.querySelectorAll('#model-bilance [data-zatez]')];
    if (!plot) return {};
    const s = { ...initial };

    const render = (writeUrl) => {
        const b = heatBalance({ suit: SUIT_KEYS[s.oblek - 1], effort: EFFORT_KEYS[s.zatez], depth: s.hloubka, water: s.voda });
        depth.value = String(s.hloubka);
        water.value = String(s.voda);
        depthOut.textContent = `${s.hloubka}${NBSP}m`;
        waterOut.textContent = `${s.voda}${NBSP}°C`;
        depth.setAttribute('aria-valuetext', `${s.hloubka}${NBSP}m`);
        water.setAttribute('aria-valuetext', `${s.voda}${NBSP}°C`);
        suitBtns.forEach(x => x.setAttribute('aria-pressed', String(Number(x.dataset.oblek) === s.oblek)));
        effortBtns.forEach(x => x.setAttribute('aria-pressed', String(Number(x.dataset.zatez) === s.zatez)));
        plot.innerHTML = balanceSvg(b);
        const r = balanceReadout(b);
        readout.innerHTML = `${r.main}<span class="course-readout-sub">${r.sub}</span>`;
        if (writeUrl) syncUrl({ oblek: s.oblek, zatez: s.zatez, hloubka: s.hloubka, voda: s.voda });
    };
    depth.addEventListener('input', () => { s.hloubka = Number(depth.value); render(true); });
    water.addEventListener('input', () => { s.voda = Number(water.value); render(true); });
    suitBtns.forEach(x => x.addEventListener('click', () => { s.oblek = Number(x.dataset.oblek); render(true); }));
    effortBtns.forEach(x => x.addEventListener('click', () => { s.zatez = Number(x.dataset.zatez); render(true); }));
    render(false);
    return { onClose() { syncUrl({ oblek: null, zatez: null, hloubka: null, voda: null }); } };
}

function initThumbs() {
    const host = document.getElementById('nahled-bilance');
    if (host) host.innerHTML = balanceSvg(heatBalance({ suit: 'neopren7', effort: 'prace', depth: 20, water: 15 }), { compact: true });
}

if (typeof document !== 'undefined') {
    registerServiceWorker('../sw.js');
    initThumbs();
    const overlays = initModelOverlays({
        'model-bilance': () => initBalanceModel(readParams(window.location.search, BALANCE_PARAMS)),
    });
    initPresetLinks(overlays);
    initChapter().then(() => overlays.openFromHash());
}
