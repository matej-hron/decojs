/**
 * Kapitola P2 Výpočty s plyny (nová, podle osnovy T1): přepouštění, kaskáda, vzduch na výstup. Bez modelu,
 * interaktivní výpočty jsou v Pískovišti (přepouštění, kaskáda, plánovač).
 */

import { initChapter } from './chapter.js';
import { registerServiceWorker } from '../swRegister.js';

if (typeof document !== 'undefined') {
    registerServiceWorker('../sw.js');
    initChapter();
}
