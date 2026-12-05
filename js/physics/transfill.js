/**
 * Přepouštění mezi lahvemi (Boyle-Mariottův zákon, stálá teplota): zásoby vzduchu p · V se sečtou
 * a rozdělí na oba objemy. Jedna definice pro Pískoviště (`sandbox/transfilling.html`)
 * i model kurzu P2 (`js/course/prepousteniModel.js`).
 */

/** Zásoba vzduchu v lahvi: litry vzduchu na hladině (tlak z manometru v bar × objem v l). */
export const surfaceVolume = (p, v) => p * v;

/**
 * Tlak po vyrovnání: p = (p1 · V1 + p2 · V2) / (V1 + V2).
 * @param {number} v1 objem první lahve [l]
 * @param {number} p1 tlak první lahve [bar]
 * @param {number} v2 objem druhé lahve [l]
 * @param {number} p2 tlak druhé lahve [bar]
 * @returns {number} [bar]
 */
export function equalizedPressure(v1, p1, v2, p2) {
    const totalGas = (p1 * v1) + (p2 * v2);
    const totalVolume = v1 + v2;
    return totalGas / totalVolume;
}
