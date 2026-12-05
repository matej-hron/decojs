/**
 * Gay-Lussacův zákon pro lahev (stálý objem): kolikrát se zvětší termodynamická teplota, tolikrát se zvětší tlak.
 * Jedna definice pro Pískoviště (`sandbox/gas-law.html`) i model kurzu P2 (`js/course/lahevModel.js`).
 *
 * Počítá se s tlakem z manometru, jak se to dělá v praxi. Přesně by se počítalo s absolutním tlakem
 * (manometr + 1 bar); u lahve na 200 bar je rozdíl výsledku desetina baru.
 */

/** Teplota ve °C na kelviny. */
export const toKelvin = (c) => c + 273.15;

/**
 * Tlak po změně teploty při stálém objemu.
 * @param {number} p1 tlak před změnou [bar]
 * @param {number} t1C teplota před změnou [°C]
 * @param {number} t2C teplota po změně [°C]
 * @returns {number} tlak po změně [bar]
 */
export function pressureAfterTemperatureChange(p1, t1C, t2C) {
    const t1K = toKelvin(t1C);
    const t2K = toKelvin(t2C);
    return p1 * (t2K / t1K);
}
