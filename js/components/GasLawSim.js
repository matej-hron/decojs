/**
 * Pískoviště „Zákon plynu: teplota a tlak“ (Gay-Lussac, lahev se stálým objemem) jako komponenta.
 * Jedna definice pro stránku Pískoviště (`sandbox/gas-law.html`) i pro překryv v kurzu P2
 * (Stavová rovnice, slide Lahev na slunci a ve vodě). Výpočet je v `js/physics/gasLaw.js`,
 * styly v `css/sandbox-sims.css` (vše pod třídou `.sim-gaslaw`).
 */

import { toKelvin, pressureAfterTemperatureChange } from '../physics/gasLaw.js';
import { fmtNum } from '../format.js';
import { translate } from '../i18n.js';
import { mountSandboxMarkup } from './sandboxMount.js';

/** Značky modelu (ovládání vlevo, lahev, výsledky a vzorce vpravo), texty s `data-i18n`. */
export const GAS_LAW_MARKUP = `
        <!-- Left Panel: Controls -->
        <div class="controls-panel">
            <h2 data-i18n="gasLaw.setup">Setup</h2>

            <div class="control-section">
                <h3 data-i18n="gasLaw.scenario">Scenario</h3>
                <div class="input-group">
                    <label data-i18n="gasLaw.preset">Preset</label>
                    <select id="scenarioSelect">
                        <option value="warm-shop" data-i18n="gasLaw.presets.warmShop">Warm shop &rarr; Cold lake</option>
                        <option value="sun-deck" data-i18n="gasLaw.presets.sunDeck">Sun on deck</option>
                        <option value="fire" data-i18n="gasLaw.presets.fire">Fire!</option>
                        <option value="custom" data-i18n="gasLaw.presets.custom">Custom</option>
                    </select>
                </div>
            </div>

            <div class="control-section">
                <h3 data-i18n="gasLaw.cylinder">Cylinder</h3>
                <div class="input-group">
                    <label data-i18n="gasLaw.fillPressure">Fill pressure (bar)</label>
                    <div class="input-row">
                        <input type="range" id="pressureSlider" min="0" max="300" value="200">
                        <input type="number" id="pressureInput" min="0" max="300" value="200">
                    </div>
                </div>
                <div class="input-group">
                    <label data-i18n="gasLaw.cylinderVolume">Cylinder volume (l)</label>
                    <select id="volumeSelect">
                        <option value="3">3&nbsp;l</option>
                        <option value="7">7&nbsp;l</option>
                        <option value="10">10&nbsp;l</option>
                        <option value="12" selected>12&nbsp;l</option>
                        <option value="15">15&nbsp;l</option>
                        <option value="18">18&nbsp;l</option>
                        <option value="24">24&nbsp;l</option>
                    </select>
                </div>
            </div>

            <div class="control-section">
                <h3 data-i18n="gasLaw.temperature">Temperature</h3>
                <div class="input-group">
                    <label data-i18n="gasLaw.initialTemp">Initial temperature <var>T</var><sub>1</sub> (&deg;C)</label>
                    <div class="input-row">
                        <input type="range" id="t1Slider" min="-10" max="80" value="20">
                        <input type="number" id="t1Input" min="-10" max="80" value="20">
                    </div>
                </div>
                <div class="input-group">
                    <label data-i18n="gasLaw.finalTemp">Final temperature <var>T</var><sub>2</sub> (&deg;C)</label>
                    <div class="input-row">
                        <input type="range" id="t2Slider" min="-10" max="80" value="4">
                        <input type="number" id="t2Input" min="-10" max="80" value="4">
                    </div>
                </div>

                <button type="button" class="btn btn-secondary gaslaw-reset-btn" id="resetBtn" data-i18n="gasLaw.reset">
                    Reset to Defaults
                </button>
            </div>
        </div>

        <!-- Right Panel: Visualization -->
        <div class="visualization-panel">
            <!-- Cylinder visualization -->
            <div class="cylinder-display">
                <div class="cylinder-viz">
                    <div class="cylinder-container">
                        <div class="cylinder-valve"></div>
                        <div class="cylinder-fill" id="cylinderFill"></div>
                        <div class="cylinder-overlay">
                            <span class="cyl-pressure" id="cylPressure">—</span>
                            <span class="cyl-temp" id="cylTemp">4&nbsp;&deg;C</span>
                        </div>
                    </div>
                    <div class="cylinder-stats">
                        <div class="volume" id="cylVolume">12&nbsp;l</div>
                    </div>
                </div>
            </div>

            <!-- Calculate prompt (shown when results hidden) -->
            <div class="calculate-prompt" id="calculatePrompt" data-i18n="gasLaw.calculatePrompt">
                Set up your scenario, calculate <var>p</var><sub>2</sub> in your head, then click below to check your answer.
            </div>

            <!-- Show Result button -->
            <button class="show-result-btn" id="showResultBtn" data-i18n="gasLaw.showResult">Show Result</button>

            <!-- Result cards -->
            <div class="result-grid">
                <div class="result-card">
                    <div class="result-label" data-i18n="gasLaw.finalPressure">Final Pressure <var>p</var><sub>2</sub></div>
                    <div class="result-value large" id="finalPressure">—</div>
                </div>
                <div class="result-card">
                    <div class="result-label" data-i18n="gasLaw.pressureChange">Pressure Change &Delta;<var>p</var></div>
                    <div class="result-value" id="deltaP">—</div>
                </div>
                <div class="result-card">
                    <div class="result-label" data-i18n="gasLaw.usableGasChange">Surface Gas Volume Change</div>
                    <div class="result-value" id="gasChange">—</div>
                    <div class="result-sub" id="gasChangeSub" data-i18n="gasLaw.gasChangeSub">volume at 1&nbsp;bar (&Delta;<var>p</var> &times; cylinder volume &divide; 1&nbsp;bar)</div>
                </div>
                <div class="result-card">
                    <div class="result-label" data-i18n="gasLaw.diveTimeChange">Dive Time Change at 20&nbsp;m</div>
                    <div class="result-value" id="timeChange">—</div>
                    <div class="result-sub" data-i18n="gasLaw.diveTimeSub">Surface Air Consumption 20&nbsp;l/min at 3&nbsp;bar (1+20/10)</div>
                </div>
            </div>

            <!-- Safety indicator -->
            <div class="safety-indicator safe" id="safetyIndicator" data-i18n="gasLaw.safety.initial">
                Cylinder maximum working pressure: 200&nbsp;bar.
            </div>

            <!-- Temperature scale -->
            <div class="temp-scale">
                <h4 data-i18n="gasLaw.tempRange">Temperature Range</h4>
                <div class="temp-bar-container" id="tempBar">
                    <!-- Markers injected by JS -->
                </div>
                <div class="temp-ref-labels" id="tempRefLabels">
                    <!-- Reference labels injected by JS -->
                </div>
            </div>

            <!-- Why this matters -->
            <div class="formula-section" style="text-align: left; margin-top: 1.5rem;">
                <h4 style="text-align: center;" data-i18n="gasLaw.whyTitle">💡 Why Does This Happen?</h4>
                <p style="font-size: 0.9rem; color: var(--text-color); line-height: 1.5; margin: 0.5rem 0;" data-i18n="gasLaw.whyText1">
                    Gas molecules move faster at higher temperatures and hit the cylinder walls harder, increasing pressure.
                    Since the cylinder is rigid (constant volume), all the extra kinetic energy translates directly to higher pressure.
                </p>
                <p style="font-size: 0.9rem; color: var(--text-color); line-height: 1.5; margin: 0.5rem 0;" data-i18n="gasLaw.whyText2">
                    <strong>Practical tip:</strong> Compressors generate significant heat during filling — gas inside a freshly
                    filled cylinder can be 40–50&nbsp;°C above ambient. If you fill to 200&nbsp;bar in a warm shop and dive in a cold lake,
                    don't be surprised to see only ~180&nbsp;bar on your gauge. That's not a leak — it's physics.
                </p>
                <p style="font-size: 0.85rem; color: var(--text-muted); margin: 0.5rem 0;" data-i18n="gasLaw.whyRuleOfThumb"></p>
            </div>

            <!-- Formula section -->
            <div class="formula-section">
                <h4 data-i18n="gasLaw.formulaTitle">Gay-Lussac's Law (Isochoric Process)</h4>
                <div class="formula formula-basic">
                    <var>p</var><sub>1</sub> / <var>T</var><sub>1</sub> = <var>p</var><sub>2</sub> / <var>T</var><sub>2</sub>
                </div>
                <div class="formula-basic-note" data-i18n="gasLaw.formulaNote">pressure / temperature ratio is constant at constant volume (<var>T</var> in kelvins)</div>
                <div class="formula-rearranged-label" data-i18n="gasLaw.formulaRearranged">Rearranged:</div>
                <div class="formula formula-general">
                    <var>p</var><sub>2</sub> = <var>p</var><sub>1</sub> &times; <var>T</var><sub>2</sub> / <var>T</var><sub>1</sub>
                </div>
                <div class="formula formula-step" id="formulaKelvin"></div>
                <div class="formula formula-computed" id="formulaComputed"></div>
            </div>

            <details class="advanced-section model-limitations-details" id="modelLimitationsDetails">
                <summary data-i18n="gasLaw.modelLimitations.summary">Accuracy and limits of this model</summary>
                <div class="model-limitations-body">
                    <p data-i18n="gasLaw.modelLimitations.intro">This sandbox intentionally uses a simple ideal-gas model to demonstrate the effect of temperature on pressure.</p>
                    <ul>
                        <li data-i18n="gasLaw.modelLimitations.pressureReference"><strong>Pressure reference:</strong> Gay-Lussac's law strictly uses absolute pressure, while a cylinder gauge shows pressure above the atmosphere. Using the gauge reading directly is a small high-pressure approximation.</li>
                        <li data-i18n="gasLaw.modelLimitations.realGas"><strong>Real gas:</strong> At high cylinder pressures, air and nitrox no longer behave as ideal gases. Their compressibility depends on pressure, temperature, and composition, and can affect the result more than the pressure-reference approximation.</li>
                        <li data-i18n="gasLaw.modelLimitations.thermalState"><strong>Temperature:</strong> The calculation assumes a uniform gas temperature and thermal equilibrium. A recently filled or rapidly heated cylinder can have substantial temperature gradients.</li>
                        <li data-i18n="gasLaw.modelLimitations.cylinderAndGauge"><strong>Cylinder and gauge:</strong> The cylinder's internal volume changes slightly with pressure and temperature, and the gauge itself has measurement uncertainty.</li>
                    </ul>
                    <p class="model-limitations-warning" data-i18n="gasLaw.modelLimitations.fire"><strong>Fire scenario:</strong> High temperature also reduces the strength of steel and aluminium cylinders. This sandbox models only an idealized pressure change; it does not assess cylinder integrity or safety in a fire.</p>
                </div>
            </details>
        </div>
`;

/**
 * Vykreslí a oživí model v kořenovém prvku.
 * @param {HTMLElement} root prázdný prvek; dostane třídy `sim-gaslaw gaslaw-layout`
 * @param {{t?: Function, i18n?: boolean, lang?: string, idPrefix?: string,
 *   initial?: {pressure?: number, t1?: number, t2?: number, volume?: number}|null}} [options]
 *   Pískoviště: výchozí hodnoty. Kurz: `t` pevně česky, `i18n: false`, `lang: 'cs'`, `idPrefix`, předvolba `initial`.
 * @returns {{setValues: Function, refresh: Function}}
 */
export function initGasLawSim(root, { t = translate, i18n = true, lang, idPrefix = '', initial = null } = {}) {
    root.classList.add('sim-gaslaw', 'gaslaw-layout');
    const $ = mountSandboxMarkup(root, GAS_LAW_MARKUP, { t, i18n, idPrefix });
    const num = (value, decimals) => fmtNum(value, decimals, lang);

    // === DOM Elements ===
    const scenarioSelect = $('scenarioSelect');
    const pressureSlider = $('pressureSlider');
    const pressureInput = $('pressureInput');
    const volumeSelect = $('volumeSelect');
    const t1Slider = $('t1Slider');
    const t1Input = $('t1Input');
    const t2Slider = $('t2Slider');
    const t2Input = $('t2Input');

    // Display elements
    const cylinderFill = $('cylinderFill');
    const cylPressure = $('cylPressure');
    const cylTemp = $('cylTemp');
    const cylVolume = $('cylVolume');
    const finalPressureEl = $('finalPressure');
    const deltaPEl = $('deltaP');
    const gasChangeEl = $('gasChange');
    const gasChangeSub = $('gasChangeSub');
    const timeChangeEl = $('timeChange');
    const safetyIndicator = $('safetyIndicator');
    const formulaKelvin = $('formulaKelvin');
    const formulaComputed = $('formulaComputed');
    const tempBar = $('tempBar');
    const tempRefLabels = $('tempRefLabels');
    const showResultBtn = $('showResultBtn');
    const resetBtn = $('resetBtn');
    const vizPanel = root.querySelector('.visualization-panel');

    // Track whether results are currently revealed
    let resultsRevealed = false;
    const LITRE_UNIT = 'l';

    // === i18n strings (updated on languagechange) ===
    let i18nStrings = {
        safetyInitial: 'Cylinder maximum working pressure: {0}\u00a0bar.',
        safetyWithin: "Pressure does not exceed the cylinder's maximum working pressure ({0}\u00a0bar).",
        safetyAbove: 'Maximum cylinder working pressure of {0}\u00a0bar exceeded. Current pressure: {1}\u00a0bar.',
        safetyDanger: 'DANGER! Current pressure of {0}\u00a0bar exceeds the cylinder test pressure of {1}\u00a0bar.',
        tempIce: '0\u00a0\u00B0C Ice',
        tempRoom: '20\u00a0\u00B0C Room',
        tempBody: '37\u00a0\u00B0C Body',
        tempHotCar: '60\u00a0\u00B0C Hot car'
    };

    /** Texty modelu z překladače (Pískoviště: jazyk webu, kurz: pevně česky). */
    function loadGasLawStrings() {
        const s = (key, fallback) => t(key, fallback) || fallback;
        i18nStrings.safetyInitial = s('gasLaw.safety.initial', i18nStrings.safetyInitial);
        i18nStrings.safetyWithin = s('gasLaw.safety.withinWorking', i18nStrings.safetyWithin);
        i18nStrings.safetyAbove = s('gasLaw.safety.aboveWorking', i18nStrings.safetyAbove);
        i18nStrings.safetyDanger = s('gasLaw.safety.danger', i18nStrings.safetyDanger);
        i18nStrings.tempIce = s('gasLaw.tempRefs.ice', i18nStrings.tempIce);
        i18nStrings.tempRoom = s('gasLaw.tempRefs.room', i18nStrings.tempRoom);
        i18nStrings.tempBody = s('gasLaw.tempRefs.body', i18nStrings.tempBody);
        i18nStrings.tempHotCar = s('gasLaw.tempRefs.hotCar', i18nStrings.tempHotCar);
    }

    const refreshStrings = () => {
        loadGasLawStrings();
        if (resultsRevealed) {
            update();
        } else {
            updateCylinderInitialState();
            updateTempScale(parseFloat(t1Input.value) || 0, parseFloat(t2Input.value) || 0);
        }
    };
    if (i18n) document.addEventListener('languagechange', refreshStrings);
    loadGasLawStrings();

    // === Scenarios ===
    const SCENARIOS = {
        'warm-shop':  { t1: 35, t2: 4,   pressure: 200, label: 'Warm shop to cold lake' },
        'sun-deck':   { t1: 20, t2: 70,  pressure: 200, label: 'Sun heating on deck' },
        'fire':       { t1: 20, t2: 400, pressure: 200, label: 'Fire scenario' }
    };

    // Working pressure for safety check
    const WORKING_PRESSURE = 200;
    const TEST_PRESSURE = WORKING_PRESSURE * 1.5; // 300 bar

    // Temperature scale range
    const TEMP_SCALE_MIN = -10;
    const TEMP_SCALE_MAX = 80;

    // Fire scenario needs wider temp scale
    let tempScaleMax = TEMP_SCALE_MAX;

    /** Gay-Lussac's law, shared with the P2 course model (js/physics/gasLaw.js). */
    const calculateP2 = pressureAfterTemperatureChange;

    /**
     * Get fill color based on temperature
     */
    function getFillColor(tempC) {
        if (tempC <= 0)  return 'linear-gradient(to right, #2471a3, #3498db, #2471a3)';
        if (tempC <= 15) return 'linear-gradient(to right, #2e86c1, #5dade2, #2e86c1)';
        if (tempC <= 30) return 'linear-gradient(to right, #2980b9, #85c1e9, #2980b9)';
        if (tempC <= 50) return 'linear-gradient(to right, #e67e22, #f0b27a, #e67e22)';
        if (tempC <= 100) return 'linear-gradient(to right, #d35400, #e74c3c, #d35400)';
        return 'linear-gradient(to right, #c0392b, #e74c3c, #c0392b)';
    }

    /**
     * Get temperature position on scale (0-100%)
     */
    function getTempPosition(tempC) {
        const clamped = Math.max(TEMP_SCALE_MIN, Math.min(tempScaleMax, tempC));
        return ((clamped - TEMP_SCALE_MIN) / (tempScaleMax - TEMP_SCALE_MIN)) * 100;
    }

    /**
     * Apply a scenario preset
     */
    function applyScenario(key) {
        if (key === 'custom') {
            // Reset slider bounds when explicitly choosing Custom
            t2Input.max = 80;
            t2Slider.max = 80;
            if (parseFloat(t2Slider.value) > 80) {
                t2Slider.value = 80;
                t2Input.value = 80;
            }
            hideResults();
            updateTempScale(parseFloat(t1Input.value) || 0, parseFloat(t2Input.value) || 0);
            return;
        }
        const s = SCENARIOS[key];
        if (!s) return;

        pressureSlider.value = pressureInput.value = s.pressure;
        t1Slider.value = t1Input.value = Math.min(s.t1, 80);
        t2Slider.value = t2Input.value = Math.min(s.t2, 80);

        // For fire scenario, allow T2 beyond slider max via input
        if (key === 'fire') {
            t2Input.value = s.t2;
            t2Input.max = 500;
            t2Slider.max = 500;
            t2Slider.value = s.t2;
        } else {
            t2Input.max = 80;
            t2Slider.max = 80;
        }

        hideResults();
        updateTempScale(parseFloat(t1Input.value) || 0, parseFloat(t2Input.value) || 0);
    }

    /**
     * Update temperature scale markers
     */
    function updateTempScale(t1C, t2C) {
        // Adjust scale max for fire scenario
        tempScaleMax = Math.max(TEMP_SCALE_MAX, t1C + 10, t2C + 10);

        const references = [
            { temp: 0,  label: i18nStrings.tempIce },
            { temp: 20, label: i18nStrings.tempRoom },
            { temp: 37, label: i18nStrings.tempBody },
            { temp: 60, label: i18nStrings.tempHotCar }
        ];

        // Filter refs to those within scale
        const visibleRefs = references.filter(r => r.temp >= TEMP_SCALE_MIN && r.temp <= tempScaleMax);

        // Build markers HTML
        let markersHTML = '';

        // T1 marker
        const t1Pos = getTempPosition(t1C);
        const t1EdgeClass = t1Pos < 8 ? ' edge-left' : t1Pos > 92 ? ' edge-right' : '';
        markersHTML += `<div class="temp-marker t1-marker${t1EdgeClass}" style="left:${t1Pos}%" data-label="T\u2081 ${num(t1C)}\u00a0\u00B0C"></div>`;

        // T2 marker
        const t2Pos = getTempPosition(t2C);
        const t2EdgeClass = t2Pos < 8 ? ' edge-left' : t2Pos > 92 ? ' edge-right' : '';
        markersHTML += `<div class="temp-marker t2-marker${t2EdgeClass}" style="left:${t2Pos}%" data-label="T\u2082 ${num(t2C)}\u00a0\u00B0C"></div>`;

        tempBar.innerHTML = markersHTML;

        // Reference labels below
        let refsHTML = '';
        for (const ref of visibleRefs) {
            const pos = getTempPosition(ref.temp);
            refsHTML += `<span class="temp-ref" style="left:${pos}%">${ref.label}</span>`;
        }
        tempRefLabels.innerHTML = refsHTML;
        hideOverlappingTemperatureReferences();
    }

    /**
     * Keep reference labels readable when an expanded scale compresses
     * ordinary temperatures into a narrow part of the bar.
     */
    function hideOverlappingTemperatureReferences() {
        const labels = [...tempRefLabels.querySelectorAll('.temp-ref')];
        let previousRight = -Infinity;
        for (const label of labels) {
            label.hidden = false;
            const rect = label.getBoundingClientRect();
            if (rect.left < previousRight + 8) {
                label.hidden = true;
            } else {
                previousRight = rect.right;
            }
        }
    }

    /**
     * Hide results — show initial state on cylinder
     */
    function hideResults() {
        resultsRevealed = false;
        vizPanel.classList.add('results-hidden');
        updateCylinderInitialState();
    }

    /**
     * Show results — reveal computed values and final cylinder state
     */
    function revealResults() {
        resultsRevealed = true;
        vizPanel.classList.remove('results-hidden');
        update();
    }

    /**
     * Update cylinder to show initial state (P1, T1)
     */
    function updateCylinderInitialState() {
        const p1 = parseFloat(pressureInput.value) || 0;
        const t1C = parseFloat(t1Input.value) || 0;
        const vol = parseFloat(volumeSelect.value) || 12;

        const maxDisplay = Math.max(300, p1 + 20);
        const fillPercent = Math.min(100, Math.max(0, (p1 / maxDisplay) * 100));
        cylinderFill.style.height = fillPercent + '%';
        cylinderFill.style.background = getFillColor(t1C);
        cylPressure.textContent = num(p1, 1) + '\u00a0bar';
        cylTemp.textContent = num(t1C) + '\u00a0\u00B0C';
        cylVolume.textContent = num(vol) + '\u00a0' + LITRE_UNIT;
        safetyIndicator.className = 'safety-indicator safe';
        safetyIndicator.textContent = i18nStrings.safetyInitial.replace('{0}', num(WORKING_PRESSURE));
    }

    /**
     * Main update function — recalculates everything
     */
    function update() {
        const p1 = parseFloat(pressureInput.value) || 0;
        const t1C = parseFloat(t1Input.value) || 0;
        const t2C = parseFloat(t2Input.value) || 0;
        const vol = parseFloat(volumeSelect.value) || 12;

        const t1K = toKelvin(t1C);
        const t2K = toKelvin(t2C);
        const p2 = calculateP2(p1, t1C, t2C);
        const deltaP = p2 - p1;

        // Volume change at a reference pressure of 1 bar.
        const gasChangeLiters = deltaP * vol;

        // Time at 20 m: ambient = 3 bar, SAC = 20 l/min
        const sacRate = 20; // l/min
        const ambient = 3;  // bar at 20 m
        const consumptionRate = sacRate * ambient; // 60 l/min real gas
        const timeDelta = gasChangeLiters / consumptionRate;

        // === Update cylinder ===
        const maxDisplay = Math.max(300, p2 + 20);
        const fillPercent = Math.min(100, Math.max(0, (p2 / maxDisplay) * 100));
        cylinderFill.style.height = fillPercent + '%';
        cylinderFill.style.background = getFillColor(t2C);
        cylPressure.textContent = num(p2, 1) + '\u00a0bar';
        cylTemp.textContent = num(t2C) + '\u00a0\u00B0C';
        cylVolume.textContent = num(vol) + '\u00a0' + LITRE_UNIT;

        // === Result cards ===
        finalPressureEl.textContent = num(p2, 1) + '\u00a0bar';

        const dpSign = deltaP >= 0 ? '+' : '';
        deltaPEl.textContent = dpSign + num(deltaP, 1) + '\u00a0bar';
        deltaPEl.className = 'result-value ' + (deltaP >= 0 ? 'positive' : 'negative');

        const glSign = gasChangeLiters >= 0 ? '+' : '';
        gasChangeEl.textContent = glSign + num(gasChangeLiters, 0) + '\u00a0' + LITRE_UNIT;
        gasChangeEl.className = 'result-value ' + (gasChangeLiters >= 0 ? 'positive' : 'negative');
        gasChangeSub.innerHTML = `${dpSign}${num(deltaP, 1)}\u00a0bar &times; ${num(vol)}\u00a0${LITRE_UNIT} &divide; 1\u00a0bar`;

        const tSign = timeDelta >= 0 ? '+' : '';
        timeChangeEl.textContent = tSign + num(timeDelta, 1) + '\u00a0min';
        timeChangeEl.className = 'result-value ' + (timeDelta >= 0 ? 'positive' : 'negative');

        // === Safety indicator ===
        if (p2 <= WORKING_PRESSURE) {
            safetyIndicator.className = 'safety-indicator safe';
            safetyIndicator.textContent = i18nStrings.safetyWithin.replace('{0}', WORKING_PRESSURE);
        } else if (p2 <= TEST_PRESSURE) {
            safetyIndicator.className = 'safety-indicator warning';
            safetyIndicator.textContent = i18nStrings.safetyAbove
                .replace('{0}', WORKING_PRESSURE)
                .replace('{1}', num(p2, 1));
        } else {
            safetyIndicator.className = 'safety-indicator danger';
            safetyIndicator.textContent = i18nStrings.safetyDanger.replace('{0}', num(p2, 1)).replace('{1}', TEST_PRESSURE);
        }

        // === Temperature scale ===
        updateTempScale(t1C, t2C);

        // === Formula ===
        formulaKelvin.innerHTML =
            `<var>T</var><sub>1</sub> = ${num(t1C)}\u00a0\u00B0C + ${num(273.15, 2)} = ${num(t1K, 2)}\u00a0K &nbsp;&nbsp;|&nbsp;&nbsp; ` +
            `<var>T</var><sub>2</sub> = ${num(t2C)}\u00a0\u00B0C + ${num(273.15, 2)} = ${num(t2K, 2)}\u00a0K`;

        formulaComputed.innerHTML =
            `<var>p</var><sub>2</sub> = ${num(p1)} &times; ${num(t2K, 2)} / ${num(t1K, 2)} = <strong>${num(p2, 1)}\u00a0bar</strong>`;
    }

    // === Input syncing ===
    function syncSliderInput(slider, input) {
        slider.addEventListener('input', () => {
            input.value = slider.value;
            scenarioSelect.value = 'custom';
            hideResults();
            updateTempScale(parseFloat(t1Input.value) || 0, parseFloat(t2Input.value) || 0);
        });
        input.addEventListener('input', () => {
            slider.value = input.value;
            scenarioSelect.value = 'custom';
            hideResults();
            updateTempScale(parseFloat(t1Input.value) || 0, parseFloat(t2Input.value) || 0);
        });
    }

    syncSliderInput(pressureSlider, pressureInput);
    syncSliderInput(t1Slider, t1Input);
    syncSliderInput(t2Slider, t2Input);

    volumeSelect.addEventListener('change', () => {
        scenarioSelect.value = 'custom';
        hideResults();
    });

    scenarioSelect.addEventListener('change', () => {
        applyScenario(scenarioSelect.value);
    });

    showResultBtn.addEventListener('click', () => {
        revealResults();
    });

    resetBtn.addEventListener('click', () => {
        scenarioSelect.value = 'warm-shop';
        volumeSelect.value = '12';
        applyScenario('warm-shop');
    });

    // === Initialize ===
    /** Předvolba z kurzu: vlastní hodnoty, výsledek skrytý (nejdřív odhadnout). */
    const setValues = ({ pressure, t1, t2, volume } = {}) => {
        scenarioSelect.value = 'custom';
        applyScenario('custom');
        if (pressure !== undefined) pressureSlider.value = pressureInput.value = pressure;
        if (t1 !== undefined) t1Slider.value = t1Input.value = t1;
        if (t2 !== undefined) t2Slider.value = t2Input.value = t2;
        if (volume !== undefined && [...volumeSelect.options].some(o => o.value === String(volume))) volumeSelect.value = String(volume);
        hideResults();
        updateTempScale(parseFloat(t1Input.value) || 0, parseFloat(t2Input.value) || 0);
    };
    if (initial) setValues(initial);
    else applyScenario('warm-shop');
    return { setValues, refresh: refreshStrings };
}
