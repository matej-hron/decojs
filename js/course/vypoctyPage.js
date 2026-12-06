/**
 * Kapitola P2 Výpočty s plyny (nová, podle osnovy T1): přepouštění, kaskáda, vzduch na výstup.
 * V překryvech běží modely z Pískoviště, jedna definice se stránkami Pískoviště, vždy česky:
 *  - slide Přepouštění mezi lahvemi: `js/components/TransfillSim.js` (jako `sandbox/transfilling.html`),
 *    předvolby `?v1=&p1=&v2=&p2=#model-prepousteni`,
 *  - slide Plnění z kaskády: `js/components/CascadeFillSim.js` (jako `sandbox/cascade-filling.html`),
 *    nastavený na příklad ze slidu (3 × 40 l na 60, 150 a 200 bar, lahev 15 l na 30 bar), bez stavu v adrese.
 * Plánovač zůstává v Pískovišti.
 */

import { initChapter } from './chapter.js';
import { initModelOverlays, initPresetLinks } from './modelOverlay.js';
import { readParams, syncUrl } from './modelParams.js';
import { createTranslator } from '../i18n.js';
import { initTransfillSim } from '../components/TransfillSim.js';
import { initCascadeSim } from '../components/CascadeFillSim.js';
import { registerServiceWorker } from '../swRegister.js';

/** Předvolba přepouštění v adrese: objemy v l a tlaky z manometru v bar (rozsahy jako vstupy Pískoviště). */
export const PREPOUSTENI_PARAMS = Object.freeze({
    v1: { min: 1, max: 50, step: 0.5, default: 18 },
    p1: { min: 0, max: 300, step: 1, default: 200 },
    v2: { min: 1, max: 50, step: 0.5, default: 15 },
    p2: { min: 0, max: 300, step: 1, default: 80 },
});

/** Kaskáda z příkladu na slidu Plnění z kaskády. */
export const KASKADA_PRIKLAD = Object.freeze({
    cascadeCount: 3,
    cascadeVolume: 40,
    initial: Object.freeze({ cascades: [60, 150, 200], targetCount: 1, targetVolume: 15, targetPressure: 30 }),
});

const SIM = { i18n: false, lang: 'cs' };

/**
 * Přepouštění v překryvu: postaví se při prvním otevření, předvolba z adresy při každém otevření.
 * @param {{host: HTMLElement, translator: Promise<Function>}} deps
 */
export function initPrepousteniOverlay({ host, translator }) {
    let sim = null;
    const preset = () => {
        const v = readParams(window.location.search, PREPOUSTENI_PARAMS);
        syncUrl({ v1: null, p1: null, v2: null, p2: null });
        return v;
    };
    return {
        onOpen() {
            if (sim) { sim.setValues(preset()); return; }
            translator.then((t) => { sim = initTransfillSim(host, { ...SIM, t, idPrefix: 'prepousteni-', initial: preset() }); });
        },
    };
}

/**
 * Kaskáda v překryvu: postaví se při prvním otevření, každé otevření začne příkladem ze slidu.
 * @param {{host: HTMLElement, translator: Promise<Function>}} deps
 */
export function initKaskadaOverlay({ host, translator }) {
    let sim = null;
    return {
        onOpen() {
            if (sim) { sim.reset(); return; }
            translator.then((t) => {
                sim = initCascadeSim(host, { ...SIM, t, idPrefix: 'kaskada-', urlSync: false, ...KASKADA_PRIKLAD });
            });
        },
    };
}

if (typeof document !== 'undefined') {
    registerServiceWorker('../sw.js');
    const translator = createTranslator('cs');
    const overlays = initModelOverlays({
        'model-prepousteni': () => initPrepousteniOverlay({ host: document.getElementById('prepousteni-sim'), translator }),
        'model-kaskada': () => initKaskadaOverlay({ host: document.getElementById('kaskada-sim'), translator }),
    });
    initPresetLinks(overlays);
    initChapter().then(() => overlays.openFromHash());
}
