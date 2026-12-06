/**
 * Kapitola P2 Stavová rovnice plynu (nová, podle osnovy T1). Animace studené a teplé nádoby na slidu Stálý objem
 * (js/course/gasParticles.js, `data-speed`) a v překryvu slidu Lahev na slunci a ve vodě model z Pískoviště
 * „Tlak v lahvi při změně teploty“ (`js/components/GasLawSim.js`, jedna definice se `sandbox/gas-law.html`),
 * vždy česky. Předvolby `?tlak=&t1=&t2=#model-lahev`.
 */

import { initChapter } from './chapter.js';
import { mountGasParticles } from './gasParticles.js';
import { initModelOverlays, initPresetLinks } from './modelOverlay.js';
import { readParams, syncUrl } from './modelParams.js';
import { createTranslator } from '../i18n.js';
import { initGasLawSim } from '../components/GasLawSim.js';
import { registerServiceWorker } from '../swRegister.js';

/** Předvolba modelu v adrese: tlak z manometru v bar, teploty ve °C (rozsahy jako posuvníky Pískoviště). */
export const LAHEV_PARAMS = Object.freeze({
    tlak: { min: 0, max: 300, step: 1, default: 200 },
    t1: { min: -10, max: 80, step: 1, default: 20 },
    t2: { min: -10, max: 80, step: 1, default: 50 },
});

/**
 * Model v překryvu: postaví se při prvním otevření, předvolba z adresy se použije při každém otevření.
 * @param {{host: HTMLElement, translator: Promise<Function>}} deps
 */
export function initLahevOverlay({ host, translator }) {
    let sim = null;
    const preset = () => {
        const v = readParams(window.location.search, LAHEV_PARAMS);
        syncUrl({ tlak: null, t1: null, t2: null });
        return { pressure: v.tlak, t1: v.t1, t2: v.t2 };
    };
    return {
        onOpen() {
            if (sim) { sim.setValues(preset()); return; }
            translator.then((t) => {
                sim = initGasLawSim(host, { t, i18n: false, lang: 'cs', idPrefix: 'lahev-', initial: preset() });
            });
        },
    };
}

if (typeof document !== 'undefined') {
    registerServiceWorker('../sw.js');
    document.querySelectorAll('[data-gas-particles]').forEach(g => mountGasParticles(g));
    const translator = createTranslator('cs');
    const overlays = initModelOverlays({
        'model-lahev': () => initLahevOverlay({ host: document.getElementById('lahev-sim'), translator }),
    });
    initPresetLinks(overlays);
    initChapter().then(() => overlays.openFromHash());
}
