/**
 * Kapitola P2 Výpočty s plyny (nová, podle osnovy T1): přepouštění, kaskáda, vzduch na výstup.
 * Model „Přepouštění mezi lahvemi“ je kurzová podoba Pískoviště transfilling (js/course/prepousteniModel.js),
 * předvolby `?v1=&p1=&v2=&p2=#model-prepousteni`. Kaskáda a plánovač zůstávají v Pískovišti.
 */

import { initChapter } from './chapter.js';
import { initModelOverlays, initPresetLinks } from './modelOverlay.js';
import { readParams, syncUrl } from './modelParams.js';
import { initPrepousteniModel, prepousteniThumb, PREPOUSTENI_PARAMS } from './prepousteniModel.js';
import { registerServiceWorker } from '../swRegister.js';

if (typeof document !== 'undefined') {
    registerServiceWorker('../sw.js');
    const thumb = document.getElementById('nahled-prepousteni');
    if (thumb) thumb.innerHTML = prepousteniThumb();
    const overlays = initModelOverlays({
        'model-prepousteni': () => initPrepousteniModel(readParams(window.location.search, PREPOUSTENI_PARAMS), syncUrl),
    });
    initPresetLinks(overlays);
    initChapter().then(() => overlays.openFromHash());
}
