/**
 * Přepouštění mezi lahvemi (Boyle-Mariottův zákon, stálá teplota): zásoby vzduchu p · V se sečtou
 * a rozdělí na všechny propojené objemy. Jedna definice pro Pískoviště (`sandbox/transfilling.html`,
 * `sandbox/cascade-filling.html`) i modely kurzu P2 (`js/course/prepousteniModel.js`, `js/course/kaskadaModel.js`).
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

/**
 * Tlak po vyrovnání několika propojených lahví: p = Σ(p · V) / ΣV (kaskáda).
 * @param {{p: number, v: number}[]} cylinders tlaky [bar] a objemy [l]
 * @returns {number} [bar], 0 když nic není propojené
 */
export function equalizedPressureMany(cylinders) {
    let totalGas = 0, totalVolume = 0;
    for (const { p, v } of cylinders) { totalGas += p * v; totalVolume += v; }
    return totalVolume === 0 ? 0 : totalGas / totalVolume;
}
