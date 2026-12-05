/**
 * Tepelná bilance potápěče, orientační odhad podle Jahns: Fyzika pro potápěče, kap. 10.3–10.4 (s. 79–83).
 *
 * - Prostup tepla oblekem: Φ = k · S · (T_kůže − T_voda), S = 1,8 m², T_kůže = 32 °C.
 *   Součinitel k neoprenu podle hloubky je z J Tab. 12 (Piškula), mezi řádky lineárně; suchý oblek k = 4 W/(m²·K).
 * - Dýchání: odpaření vody do suchého vzduchu z lahve (45 g/m³ při 37 °C, výparné teplo 2 412,5 kJ/kg,
 *   nezávisí na hloubce) a ohřátí vdechnutého vzduchu na 37 °C (hmotnost roste s tlakem).
 * - Produkce tepla: klid 100 W (spotřeba 15 l/min), práce 350 W (spotřeba 30 l/min, J s. 81).
 *
 * Model drží teplotu kůže stálou. Ve skutečnosti se kůže ochladí a cévy se stáhnou, ztráty jsou proto menší
 * (J s. 81). Čísla ukazují řád a poměry, ne přesný výsledek.
 */

export const BODY_AREA = 1.8; // m²
export const SKIN_TEMPERATURE = 32; // °C
export const LUNG_TEMPERATURE = 37; // °C

/** Hloubky řádků J Tab. 12 [m]. */
export const K_DEPTHS = [0, 10, 20, 30, 40, 50];

/** Obleky modelu: k [W/(m²·K)] podle hloubky (J Tab. 12), suchý oblek nezávisle na hloubce (J s. 80). */
export const SUITS = {
    neopren5: { label: 'mokrý neopren 5 mm', k: [15, 23, 32, 41, 51, 58] }, // tabulka: 4,7 mm
    neopren7: { label: 'mokrý neopren 7 mm', k: [12, 16, 23, 32, 39, 41] }, // tabulka: 6,4 mm
    suchy: { label: 'suchý oblek', k: [4, 4, 4, 4, 4, 4] },
};

/** Zátěž: produkce tepla [W] a hladinová spotřeba [l/min]. */
export const EFFORTS = {
    klid: { label: 'klid', production: 100, sac: 15 },
    prace: { label: 'práce', production: 350, sac: 30 },
};

const AIR_DENSITY_37 = 1.14; // kg/m³ na hladině při 37 °C (J s. 81)
const AIR_CP = 1004.8; // J/(kg·K)
const VAPOUR_37 = 0.045; // kg/m³ nasycené páry při 37 °C
const LATENT_37 = 2.4125e6; // J/kg

/**
 * Součinitel prostupu tepla obleku v dané hloubce (lineárně mezi řádky tabulky, za 50 m poslední řádek).
 * @param {keyof SUITS} suit
 * @param {number} depth m
 */
export function suitK(suit, depth) {
    const k = SUITS[suit].k;
    const d = Math.max(0, Math.min(depth, K_DEPTHS.at(-1)));
    const i = Math.min(Math.floor(d / 10), K_DEPTHS.length - 2);
    const f = (d - K_DEPTHS[i]) / 10;
    return k[i] + f * (k[i + 1] - k[i]);
}

/** Ztráta oblekem [W]. */
export function suitLoss(suit, depth, water) {
    return Math.max(0, suitK(suit, depth) * BODY_AREA * (SKIN_TEMPERATURE - water));
}

/** Odpaření vody do suchého vdechovaného vzduchu [W]; objem v plicích nezávisí na hloubce. */
export function evaporationLoss(sac) {
    return (sac / 60 / 1000) * VAPOUR_37 * LATENT_37;
}

/**
 * Ohřátí vdechnutého vzduchu na 37 °C [W]. Hmotnost vzduchu roste s tlakem (p = 1 + h/10 bar).
 * @param {number} sac hladinová spotřeba l/min
 * @param {number} depth m
 * @param {number} gas teplota vdechovaného vzduchu °C
 */
export function warmingLoss(sac, depth, gas) {
    const kgPerS = (sac / 60 / 1000) * (1 + depth / 10) * AIR_DENSITY_37;
    return Math.max(0, kgPerS * AIR_CP * (LUNG_TEMPERATURE - gas));
}

/**
 * Celá bilance. Vdechovaný vzduch má teplotu vody (kniha počítá nejhorší případ 0 °C po rozepnutí).
 * @param {{suit: keyof SUITS, effort: keyof EFFORTS, depth: number, water: number, gas?: number}} o
 */
export function heatBalance({ suit, effort, depth, water, gas = water }) {
    const { production, sac } = EFFORTS[effort];
    const suitW = suitLoss(suit, depth, water);
    const breathing = evaporationLoss(sac) + warmingLoss(sac, depth, gas);
    const losses = suitW + breathing;
    return { production, suit: suitW, breathing, losses, balance: production - losses };
}
