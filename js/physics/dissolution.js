/**
 * Pokus s pístem nad kapalinou (Jahns: Fyzika pro potápěče, kap. 7, s. 56–58, obr. 31–32), zjednodušený model.
 *
 * Ve válci je voda a nad ní plyn pod volně pohyblivým pístem. Tlak plynu určuje závaží na pístu (bar).
 * - Objem plynu hned po změně tlaku: Boyle-Mariottův zákon, V = n / p.
 * - Plyn se ve vodě rozpouští, dokud tlak rozpuštěného plynu (napětí) nedosáhne tlaku plynu nad hladinou
 *   (Henry). Napětí se blíží tlaku plynu exponenciálně s poločasem `halfTime`: dp/dt = k · (p_plyn − p_voda).
 * - Rozpuštěné množství je úměrné napětí: n_voda = S · p_voda. Plyn, který se rozpustí, zmizí zpod pístu,
 *   a píst proto po prvním rychlém pohybu ještě pomalu klesá.
 * - Když napětí převýší tlak plynu víc než `critical`-krát, vzniknou bubliny a plyn uniká rychleji.
 *
 * Rozpustnost je proti skutečné vodě mnohokrát zvětšená a poločas zkrácený na sekundy, aby byl pohyb pístu vidět.
 */

export const DISSOLUTION_DEFAULTS = Object.freeze({
    solubility: 0.4, // rozpuštěné množství na bar napětí, v jednotkách plynu (na začátku je pod pístem 1)
    halfTime: 3, // s
    critical: 1.4, // kritické přesycení: napětí / tlak plynu, nad ním bubliny
    bubbleSpeedup: 2, // kolikrát rychleji plyn uniká bublinami
});

/**
 * Výchozí stav: 1 bar, voda nasycená, pod pístem jednotkové množství plynu (objem 1).
 * @param {number} [p=1]
 */
export function initialState(p = 1, o = DISSOLUTION_DEFAULTS) {
    return { load: p, gasPressure: p, tension: p, gas: p * 1, dissolved: o.solubility * p, bubbles: false, time: 0 };
}

/** Objem plynu pod pístem (na začátku 1). */
export const gasVolume = (s) => s.gas / s.gasPressure;

/** Nasycení vody vůči tlaku plynu nad ní: 1 = nasycená, víc = přesycená. */
export const saturation = (s) => s.tension / s.gasPressure;

/**
 * Krok simulace.
 * @param {ReturnType<typeof initialState>} s stav (nemění se, vrací se nový)
 * @param {number} dt s
 * @param {{rampRate?: number}} [opt] rampRate: o kolik bar/s se smí tlak plynu měnit k zátěži (Infinity = najednou)
 */
export function step(s, dt, { rampRate = Infinity } = {}, o = DISSOLUTION_DEFAULTS) {
    const diff = s.load - s.gasPressure;
    const maxChange = Number.isFinite(rampRate) ? rampRate * dt : Infinity; // Infinity · 0 by bylo NaN
    const gasPressure = Math.abs(diff) <= maxChange ? s.load : s.gasPressure + Math.sign(diff) * maxChange;
    const bubbles = s.tension > o.critical * gasPressure;
    const k = (Math.LN2 / o.halfTime) * (bubbles ? o.bubbleSpeedup : 1);
    const tension = gasPressure + (s.tension - gasPressure) * Math.exp(-k * dt);
    const dissolved = o.solubility * tension;
    const gas = s.gas + (s.dissolved - dissolved); // co se rozpustí, zmizí zpod pístu, a naopak
    return { load: s.load, gasPressure, tension, gas, dissolved, bubbles, time: s.time + dt };
}
