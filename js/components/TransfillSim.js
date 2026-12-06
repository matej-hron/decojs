/**
 * Pískoviště „Přepouštění mezi lahvemi“ (Boyle-Mariott, dvě propojené lahve) jako komponenta.
 * Jedna definice pro stránku Pískoviště (`sandbox/transfilling.html`) i pro překryv v kurzu P2
 * (Výpočty s plyny, slide Přepouštění mezi lahvemi). Výpočet je v `js/physics/transfill.js`,
 * styly v `css/sandbox-sims.css` (vše pod třídou `.sim-transfill`).
 */

import { equalizedPressure } from '../physics/transfill.js';
import { fmtNum } from '../format.js';
import { translate } from '../i18n.js';
import { mountSandboxMarkup } from './sandboxMount.js';

/** Značky modelu (nastavení lahví vlevo, lahve, výsledek a vzorec vpravo), texty s `data-i18n`. */
export const TRANSFILL_MARKUP = `
        <!-- Left Panel: Controls -->
        <div class="controls-panel">
            <h2 data-i18n="sandbox.transfill.setupHeading">Cylinder Setup</h2>

            <div class="cylinder-input">
                <h3 data-i18n="sandbox.transfill.cylinderA">Cylinder A (Source)</h3>
                <div class="input-group">
                    <label data-i18n="sandbox.transfill.labels.volume">Volume</label>
                    <select id="volumeA">
                        <option value="3" data-i18n="sandbox.transfill.volumes.pony">3&nbsp;l (Pony)</option>
                        <option value="5.5" data-i18n="sandbox.transfill.volumes.al40"></option>
                        <option value="7" data-i18n="sandbox.transfill.volumes.al50">7&nbsp;l (AL50)</option>
                        <option value="10" data-i18n="sandbox.transfill.volumes.single10">10&nbsp;l (Single)</option>
                        <option value="11" data-i18n="sandbox.transfill.volumes.al80">11&nbsp;l (AL80)</option>
                        <option value="12" selected data-i18n="sandbox.transfill.volumes.single12">12&nbsp;l (Single)</option>
                        <option value="15" data-i18n="sandbox.transfill.volumes.single15">15&nbsp;l (Single)</option>
                        <option value="18" data-i18n="sandbox.transfill.volumes.single18">18&nbsp;l (Single)</option>
                        <option value="14" data-i18n="sandbox.transfill.volumes.doubles7">2&#215;7&nbsp;l (Doubles)</option>
                        <option value="20" data-i18n="sandbox.transfill.volumes.doubles10">2&#215;10&nbsp;l (Doubles)</option>
                        <option value="24" data-i18n="sandbox.transfill.volumes.doubles12">2&#215;12&nbsp;l (Doubles)</option>
                        <option value="custom" data-i18n="sandbox.transfill.volumes.custom">Custom…</option>
                    </select>
                </div>
                <div class="input-group custom-volume-group" id="customVolumeAGroup" hidden>
                    <label for="customVolumeA" data-i18n="sandbox.transfill.labels.customVolume">Custom volume (l)</label>
                    <input type="number" id="customVolumeA" min="0.1" max="50" step="0.1" value="12">
                </div>
                <div class="input-group">
                    <label data-i18n="sandbox.transfill.labels.pressure">Pressure (bar)</label>
                    <div class="input-row">
                        <input type="range" id="pressureASlider" min="0" max="300" value="200">
                        <input type="number" id="pressureA" min="0" max="300" value="200">
                    </div>
                </div>
            </div>

            <div class="cylinder-input">
                <h3 data-i18n="sandbox.transfill.cylinderB">Cylinder B (Receiving)</h3>
                <div class="input-group">
                    <label data-i18n="sandbox.transfill.labels.volume">Volume</label>
                    <select id="volumeB">
                        <option value="3" data-i18n="sandbox.transfill.volumes.pony">3&nbsp;l (Pony)</option>
                        <option value="5.5" data-i18n="sandbox.transfill.volumes.al40"></option>
                        <option value="7" selected data-i18n="sandbox.transfill.volumes.al50">7&nbsp;l (AL50)</option>
                        <option value="10" data-i18n="sandbox.transfill.volumes.single10">10&nbsp;l (Single)</option>
                        <option value="11" data-i18n="sandbox.transfill.volumes.al80">11&nbsp;l (AL80)</option>
                        <option value="12" data-i18n="sandbox.transfill.volumes.single12">12&nbsp;l (Single)</option>
                        <option value="15" data-i18n="sandbox.transfill.volumes.single15">15&nbsp;l (Single)</option>
                        <option value="18" data-i18n="sandbox.transfill.volumes.single18">18&nbsp;l (Single)</option>
                        <option value="14" data-i18n="sandbox.transfill.volumes.doubles7">2&#215;7&nbsp;l (Doubles)</option>
                        <option value="20" data-i18n="sandbox.transfill.volumes.doubles10">2&#215;10&nbsp;l (Doubles)</option>
                        <option value="24" data-i18n="sandbox.transfill.volumes.doubles12">2&#215;12&nbsp;l (Doubles)</option>
                        <option value="custom" data-i18n="sandbox.transfill.volumes.custom">Custom…</option>
                    </select>
                </div>
                <div class="input-group custom-volume-group" id="customVolumeBGroup" hidden>
                    <label for="customVolumeB" data-i18n="sandbox.transfill.labels.customVolume">Custom volume (l)</label>
                    <input type="number" id="customVolumeB" min="0.1" max="50" step="0.1" value="7">
                </div>
                <div class="input-group">
                    <label data-i18n="sandbox.transfill.labels.pressure">Pressure (bar)</label>
                    <div class="input-row">
                        <input type="range" id="pressureBSlider" min="0" max="300" value="50">
                        <input type="number" id="pressureB" min="0" max="300" value="50">
                    </div>
                </div>
            </div>

            <button class="open-valves-btn" id="openValvesBtn">
                <span data-i18n="sandbox.transfill.buttons.openValves">Open Valves</span>
            </button>
            <button class="reset-btn" id="resetBtn" data-i18n="sandbox.transfill.buttons.reset">Reset</button>

        </div>

        <!-- Right Panel: Visualization -->
        <div class="visualization-panel">
            <div class="cylinders-display">
                <div class="cylinder-viz">
                    <h4 data-i18n="sandbox.transfill.display.cylinderA">Cylinder A</h4>
                    <div class="cylinder-container">
                        <div class="cylinder-valve"></div>
                        <div class="cylinder-fill" id="fillA"></div>
                    </div>
                    <div class="cylinder-stats">
                        <div class="volume" id="volumeADisplay">12&nbsp;l</div>
                        <div class="pressure" id="pressureADisplay">200&nbsp;bar</div>
                        <div class="gas-amount" id="gasADisplay">2400&nbsp;l at 1&nbsp;bar</div>
                    </div>
                </div>

                <div class="connection">
                    <div class="pipe"></div>
                    <div class="valve-icon" id="valveIcon">X</div>
                    <div class="pipe"></div>
                </div>

                <div class="cylinder-viz">
                    <h4 data-i18n="sandbox.transfill.display.cylinderB">Cylinder B</h4>
                    <div class="cylinder-container">
                        <div class="cylinder-valve"></div>
                        <div class="cylinder-fill" id="fillB"></div>
                    </div>
                    <div class="cylinder-stats">
                        <div class="volume" id="volumeBDisplay">7&nbsp;l</div>
                        <div class="pressure" id="pressureBDisplay">50&nbsp;bar</div>
                        <div class="gas-amount" id="gasBDisplay">350&nbsp;l at 1&nbsp;bar</div>
                    </div>
                </div>
            </div>

            <div class="result-section hidden" id="resultSection">
                <h3 data-i18n="sandbox.transfill.resultTitle">Equalization Complete</h3>
                <div class="result-value" id="finalPressure">—</div>
                <div class="result-detail" id="resultDetail">
                    —
                </div>
            </div>

            <div class="formula-section">
                <h4 data-i18n="sandbox.transfill.formulaTitle">Boyle's Law</h4>
                <div class="formula formula-general" data-i18n="sandbox.transfill.formula">
                    <var>p</var><sub>final</sub> = (<var>p</var><sub>A</sub> × <var>V</var><sub>A</sub> + <var>p</var><sub>B</sub> × <var>V</var><sub>B</sub>) / (<var>V</var><sub>A</sub> + <var>V</var><sub>B</sub>)
                </div>
                <div class="formula formula-computed hidden" id="formulaComputed"></div>
            </div>
        </div>
`;

/**
 * Vykreslí a oživí model v kořenovém prvku.
 * @param {HTMLElement} root prázdný prvek; dostane třídy `sim-transfill transfilling-layout`
 * @param {{t?: Function, i18n?: boolean, lang?: string, idPrefix?: string,
 *   initial?: {v1?: number, p1?: number, v2?: number, p2?: number}|null}} [options]
 *   Pískoviště: výchozí hodnoty. Kurz: `t` pevně česky, `i18n: false`, `lang: 'cs'`, `idPrefix`, předvolba `initial`.
 * @returns {{setValues: Function, refresh: Function}}
 */
export function initTransfillSim(root, { t = translate, i18n = true, lang, idPrefix = '', initial = null } = {}) {
    root.classList.add('sim-transfill', 'transfilling-layout');
    const $ = mountSandboxMarkup(root, TRANSFILL_MARKUP, { t, i18n, idPrefix });
    const num = (value, decimals) => fmtNum(value, decimals, lang);

    // DOM Elements
    const volumeASelect = $('volumeA');
    const volumeBSelect = $('volumeB');
    const customVolumeA = $('customVolumeA');
    const customVolumeB = $('customVolumeB');
    const customVolumeAGroup = $('customVolumeAGroup');
    const customVolumeBGroup = $('customVolumeBGroup');
    const pressureAInput = $('pressureA');
    const pressureBInput = $('pressureB');
    const pressureASlider = $('pressureASlider');
    const pressureBSlider = $('pressureBSlider');
    const openValvesBtn = $('openValvesBtn');
    const resetBtn = $('resetBtn');
    const valveIcon = $('valveIcon');
    const resultSection = $('resultSection');

    // Display elements
    const fillA = $('fillA');
    const fillB = $('fillB');
    const volumeADisplay = $('volumeADisplay');
    const volumeBDisplay = $('volumeBDisplay');
    const pressureADisplay = $('pressureADisplay');
    const pressureBDisplay = $('pressureBDisplay');
    const gasADisplay = $('gasADisplay');
    const gasBDisplay = $('gasBDisplay');
    const finalPressureDisplay = $('finalPressure');
    const resultDetail = $('resultDetail');
    const formulaComputed = $('formulaComputed');

    // State
    let isEqualized = false;
    let resetPressures = { a: 200, b: 50 };
    let lastResult = null;

    // Max pressure for fill height calculation
    const MAX_PRESSURE = 300;

    /** Boyle's law, P_final = (P1*V1 + P2*V2) / (V1 + V2); shared with the P2 course model (js/physics/transfill.js). */
    const calculateFinalPressure = equalizedPressure;

    /**
     * Resolve a select + custom-input pair to a numeric volume in litres.
     * Falls back to 1 l if the custom input is blank or non-numeric.
     */
    function resolveVolume(select, customInput) {
        if (select.value === 'custom') {
            const v = parseFloat(customInput.value);
            return Number.isFinite(v) && v > 0 ? v : 1;
        }
        return parseFloat(select.value);
    }

    /**
     * Get current values from inputs
     */
    function getValues() {
        return {
            volumeA: resolveVolume(volumeASelect, customVolumeA),
            volumeB: resolveVolume(volumeBSelect, customVolumeB),
            pressureA: parseFloat(pressureAInput.value),
            pressureB: parseFloat(pressureBInput.value)
        };
    }

    /**
     * Calculate fill height percentage (0-100)
     */
    function getFillHeight(pressure) {
        return Math.min(100, Math.max(0, (pressure / MAX_PRESSURE) * 100));
    }

    function fmtInput(value) {
        return num(value, Number.isInteger(value) ? 0 : 1);
    }

    function surfaceVolumeText(value) {
        return t(
            'sandbox.transfill.surfaceVolumeValue',
            '{value}\u00a0l at 1\u00a0bar',
        ).replace('{value}', num(value, 0));
    }

    function renderResult(result) {
        if (!result) return;
        const { volumeA, volumeB, pressureA, pressureB, finalPressure, surfaceVolume } = result;
        finalPressureDisplay.textContent = `${num(finalPressure, 1)}\u00a0bar`;
        resultDetail.innerHTML = t(
            'sandbox.transfill.resultDetail',
            'Surface-equivalent gas volume at 1\u00a0bar: {value}. The simplified model assumes equal temperature.',
        ).replace('{value}', `${num(surfaceVolume, 0)}\u00a0l`);

        const finalSubscript = t('sandbox.transfill.finalSubscript', 'final');
        formulaComputed.innerHTML =
            `<var>p</var><sub>${finalSubscript}</sub> = ` +
            `(${fmtInput(pressureA)}\u00a0bar × ${fmtInput(volumeA)}\u00a0l + ` +
            `${fmtInput(pressureB)}\u00a0bar × ${fmtInput(volumeB)}\u00a0l) / ` +
            `(${fmtInput(volumeA)}\u00a0l + ${fmtInput(volumeB)}\u00a0l) = ` +
            `<strong>${num(finalPressure, 1)}\u00a0bar</strong>`;
    }

    /**
     * Update the visualization display
     */
    function updateDisplay() {
        const { volumeA, volumeB, pressureA, pressureB } = getValues();

        // Update volume displays
        volumeADisplay.textContent = `${fmtInput(volumeA)}\u00a0l`;
        volumeBDisplay.textContent = `${fmtInput(volumeB)}\u00a0l`;

        // Update pressure displays
        pressureADisplay.textContent = `${fmtInput(pressureA)}\u00a0bar`;
        pressureBDisplay.textContent = `${fmtInput(pressureB)}\u00a0bar`;

        // Update gas amount displays
        const gasA = pressureA * volumeA;
        const gasB = pressureB * volumeB;
        gasADisplay.textContent = surfaceVolumeText(gasA);
        gasBDisplay.textContent = surfaceVolumeText(gasB);

        // Update fill heights
        fillA.style.height = `${getFillHeight(pressureA)}%`;
        fillB.style.height = `${getFillHeight(pressureB)}%`;
    }

    /**
     * Sync slider and input values
     */
    function syncPressureInputs(sliderId, inputId) {
        const slider = $(sliderId);
        const input = $(inputId);

        slider.addEventListener('input', () => {
            input.value = slider.value;
            if (!isEqualized) updateDisplay();
        });

        input.addEventListener('input', () => {
            slider.value = input.value;
            if (!isEqualized) updateDisplay();
        });
    }

    /**
     * Animate pressure equalization
     */
    function animateEqualization() {
        const { volumeA, volumeB, pressureA, pressureB } = getValues();
        const finalPressure = calculateFinalPressure(volumeA, pressureA, volumeB, pressureB);

        // Update state
        isEqualized = true;
        openValvesBtn.disabled = true;
        valveIcon.classList.add('open');
        valveIcon.textContent = '=';

        // Animate the pressure changes
        const duration = 750; // ms
        const startTime = performance.now();

        function animate(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(1, elapsed / duration);

            // Ease out cubic
            const eased = 1 - Math.pow(1 - progress, 3);

            // Interpolate pressures
            const currentPressureA = pressureA + (finalPressure - pressureA) * eased;
            const currentPressureB = pressureB + (finalPressure - pressureB) * eased;

            // Update inputs (without triggering change events)
            pressureAInput.value = Math.round(currentPressureA);
            pressureBInput.value = Math.round(currentPressureB);
            pressureASlider.value = Math.round(currentPressureA);
            pressureBSlider.value = Math.round(currentPressureB);

            // Update display
            updateDisplay();

            if (progress < 1) {
                requestAnimationFrame(animate);
            } else {
                // Animation complete - show result
                pressureAInput.valueAsNumber = finalPressure;
                pressureBInput.valueAsNumber = finalPressure;
                pressureASlider.valueAsNumber = Math.round(finalPressure);
                pressureBSlider.valueAsNumber = Math.round(finalPressure);
                updateDisplay();

                lastResult = {
                    volumeA,
                    volumeB,
                    pressureA,
                    pressureB,
                    finalPressure,
                    surfaceVolume: (pressureA * volumeA) + (pressureB * volumeB),
                };
                renderResult(lastResult);
                resultSection.classList.remove('hidden');
                formulaComputed.classList.remove('hidden');
            }
        }

        requestAnimationFrame(animate);
    }

    /**
     * Reset to initial state
     */
    function reset() {
        isEqualized = false;
        lastResult = null;
        openValvesBtn.disabled = false;
        valveIcon.classList.remove('open');
        valveIcon.textContent = 'X';
        resultSection.classList.add('hidden');
        formulaComputed.classList.add('hidden');

        // Reset pressures to defaults (v kurzu tlaky z předvolby)
        pressureAInput.value = resetPressures.a;
        pressureBInput.value = resetPressures.b;
        pressureASlider.value = resetPressures.a;
        pressureBSlider.value = resetPressures.b;

        updateDisplay();
    }

    // Event listeners
    syncPressureInputs('pressureASlider', 'pressureA');
    syncPressureInputs('pressureBSlider', 'pressureB');

    /**
     * Toggle the custom-volume input visibility for one cylinder, seeding
     * the custom input from the previous preset on first switch so the
     * user starts from a sensible number rather than a stale default.
     */
    function bindVolumeSelect(select, customInput, customGroup) {
        let lastPresetValue = select.value === 'custom' ? null : parseFloat(select.value);
        select.addEventListener('change', () => {
            if (select.value === 'custom') {
                if (lastPresetValue != null) customInput.value = lastPresetValue;
                customGroup.hidden = false;
            } else {
                customGroup.hidden = true;
                lastPresetValue = parseFloat(select.value);
            }
            if (!isEqualized) updateDisplay();
        });
        customInput.addEventListener('input', () => {
            if (!isEqualized) updateDisplay();
        });
    }

    bindVolumeSelect(volumeASelect, customVolumeA, customVolumeAGroup);
    bindVolumeSelect(volumeBSelect, customVolumeB, customVolumeBGroup);

    openValvesBtn.addEventListener('click', animateEqualization);
    resetBtn.addEventListener('click', reset);
    const refresh = () => {
        updateDisplay();
        renderResult(lastResult);
    };
    if (i18n) document.addEventListener('languagechange', refresh);

    /** Předvolba z kurzu: objemy a tlaky obou lahví, ventily zavřené. */
    const setVolume = (select, customInput, customGroup, v) => {
        if ([...select.options].some(o => o.value === String(v))) { select.value = String(v); customGroup.hidden = true; }
        else { select.value = 'custom'; customInput.value = v; customGroup.hidden = false; }
    };
    const setValues = ({ v1, p1, v2, p2 } = {}) => {
        if (v1 !== undefined) setVolume(volumeASelect, customVolumeA, customVolumeAGroup, v1);
        if (v2 !== undefined) setVolume(volumeBSelect, customVolumeB, customVolumeBGroup, v2);
        resetPressures = { a: p1 ?? resetPressures.a, b: p2 ?? resetPressures.b };
        reset();
    };

    // Initial display update
    if (initial) setValues(initial);
    else updateDisplay();
    return { setValues, refresh };
}
