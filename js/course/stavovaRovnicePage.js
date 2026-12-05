/**
 * Kapitola P2 Stavová rovnice plynu (nová, podle osnovy T1). Bez modelu: jediná živá věc je animace
 * studené a teplé nádoby na slidu Stálý objem (js/course/gasParticles.js, `data-speed`).
 */

import { initChapter } from './chapter.js';
import { mountGasParticles } from './gasParticles.js';
import { registerServiceWorker } from '../swRegister.js';

if (typeof document !== 'undefined') {
    registerServiceWorker('../sw.js');
    document.querySelectorAll('[data-gas-particles]').forEach(g => mountGasParticles(g));
    initChapter();
}
