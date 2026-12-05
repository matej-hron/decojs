/**
 * Kapitola P2 Stavová rovnice plynu (nová, podle osnovy T1). Animace studené a teplé nádoby na slidu Stálý objem
 * (js/course/gasParticles.js, `data-speed`) a model „Lahev na slunci a ve vodě“ (kurzová podoba Pískoviště
 * gas-law, js/course/lahevModel.js), předvolby `?tlak=&t1=&t2=#model-lahev`.
 */

import { initChapter } from './chapter.js';
import { mountGasParticles } from './gasParticles.js';
import { initModelOverlays, initPresetLinks } from './modelOverlay.js';
import { readParams, syncUrl } from './modelParams.js';
import { initLahevModel, lahevThumb, LAHEV_PARAMS } from './lahevModel.js';
import { registerServiceWorker } from '../swRegister.js';

if (typeof document !== 'undefined') {
    registerServiceWorker('../sw.js');
    document.querySelectorAll('[data-gas-particles]').forEach(g => mountGasParticles(g));
    const thumb = document.getElementById('nahled-lahev');
    if (thumb) thumb.innerHTML = lahevThumb();
    const overlays = initModelOverlays({
        'model-lahev': () => initLahevModel(readParams(window.location.search, LAHEV_PARAMS), syncUrl),
    });
    initPresetLinks(overlays);
    initChapter().then(() => overlays.openFromHash());
}
