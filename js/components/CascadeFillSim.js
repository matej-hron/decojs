/**
 * Pískoviště „Plnění z kaskády“ jako komponenta: zásobníky kaskády, plněné lahve, ventily, záznam plnění.
 * Jedna definice pro stránku Pískoviště (`sandbox/cascade-filling.html`) i pro překryv v kurzu P2
 * (Výpočty s plyny, slide Plnění z kaskády). Výpočet je v `js/physics/transfill.js` (`equalizedPressureMany`),
 * styly v `css/sandbox-sims.css` (vše pod třídou `.sim-cascade`).
 */

import { equalizedPressureMany } from '../physics/transfill.js';
import { fmtNum, fmtGroup } from '../format.js';
import { translate } from '../i18n.js';
import { mountSandboxMarkup } from './sandboxMount.js';

/** Značky modelu (nastavení vlevo, plnicí stanice, stav propojení a záznam vpravo), texty s `data-i18n`. */
export const CASCADE_MARKUP = `
        <!-- Left Panel: Controls -->
        <div class="controls-panel">
            <h2 data-i18n="sandbox.cascade.setupHeading">Setup</h2>

            <div class="section">
                <h3 id="cascadeBankTitle" data-i18n="sandbox.cascade.cascadeBank">Cascade Bank (4&nbsp;&#215;&nbsp;50&nbsp;l)</h3>
                <div class="input-group">
                    <label data-i18n="sandbox.cascade.labels.initialPressure">Initial Pressure</label>
                    <select id="cascadePressure">
                        <option value="200">200&nbsp;bar</option>
                        <option value="230">230&nbsp;bar</option>
                        <option value="250" selected>250&nbsp;bar</option>
                        <option value="280">280&nbsp;bar</option>
                        <option value="300">300&nbsp;bar</option>
                    </select>
                </div>
                <div class="info-row">
                    <span class="label" data-i18n="sandbox.cascade.remaining">Remaining:</span>
                    <span class="value" id="cascadeRemaining">—</span>
                </div>
            </div>

            <div class="section">
                <h3 data-i18n="sandbox.cascade.targetCylinders">Target Cylinders</h3>
                <div class="input-group">
                    <label data-i18n="sandbox.cascade.labels.count">Count</label>
                    <select id="targetCount">
                        <option value="3" data-i18n="sandbox.cascade.counts.3">3 cylinders</option>
                        <option value="4" data-i18n="sandbox.cascade.counts.4">4 cylinders</option>
                        <option value="5" data-i18n="sandbox.cascade.counts.5">5 cylinders</option>
                        <option value="6" data-i18n="sandbox.cascade.counts.6">6 cylinders</option>
                        <option value="8" data-i18n="sandbox.cascade.counts.8">8 cylinders</option>
                        <option value="10" data-i18n="sandbox.cascade.counts.10">10 cylinders</option>
                        <option value="12" selected data-i18n="sandbox.cascade.counts.12">12 cylinders</option>
                        <option value="15" data-i18n="sandbox.cascade.counts.15">15 cylinders</option>
                    </select>
                </div>
                <div class="input-group">
                    <label data-i18n="sandbox.cascade.labels.volume">Volume</label>
                    <select id="targetVolume">
                        <option value="7" data-i18n="sandbox.cascade.volumes.al50">7&nbsp;l (AL50)</option>
                        <option value="10" data-i18n="sandbox.cascade.volumes.single10">10&nbsp;l (Single)</option>
                        <option value="11" data-i18n="sandbox.cascade.volumes.al80">11&nbsp;l (AL80)</option>
                        <option value="12" selected data-i18n="sandbox.cascade.volumes.single12">12&nbsp;l (Single)</option>
                        <option value="15" data-i18n="sandbox.cascade.volumes.single15">15&nbsp;l (Single)</option>
                    </select>
                </div>
                <div class="input-group">
                    <label data-i18n="sandbox.cascade.labels.startingPressure">Starting Pressure</label>
                    <select id="targetPressure">
                        <option value="0" data-i18n="sandbox.cascade.startPressures.empty">0&nbsp;bar (empty)</option>
                        <option value="20" selected>20&nbsp;bar</option>
                        <option value="50">50&nbsp;bar</option>
                        <option value="100">100&nbsp;bar</option>
                        <option value="150">150&nbsp;bar</option>
                    </select>
                </div>
            </div>

            <div class="section">
                <h3 data-i18n="sandbox.cascade.controlsHeading">Controls</h3>
                <button class="reset-btn" id="resetBtn" data-i18n="sandbox.cascade.buttons.reset">Reset All</button>
                <button class="reset-btn" id="shareBtn" style="margin-top: 0.5rem;" data-i18n="sandbox.cascade.buttons.copyLink">Copy Link</button>
                <div class="hose-limit-warning" id="hoseWarning" data-i18n="sandbox.cascade.warning">
                    Max 3 target cylinders can be connected at once (3 hoses available)
                </div>
                <div class="hose-limit-warning" id="shareConfirm" style="background: #e8f5e9; border-color: #a5d6a7; color: #2e7d32;" data-i18n="sandbox.cascade.shareConfirm">
                    Link copied to clipboard!
                </div>
            </div>

        </div>

        <!-- Right Panel: Visualization -->
        <div class="visualization-panel">
            <div class="viz-header">
                <h3 data-i18n="sandbox.cascade.vizTitle">Filling Station</h3>
                <div class="header-stats">
                    <span><span data-i18n="sandbox.cascade.status.hoses">Hoses</span>: <strong id="hoseCount">0</strong>/3</span>
                    <span><span data-i18n="sandbox.cascade.status.cascadeOpen">Cascade open</span>: <strong id="cascadeOpenCount">0</strong></span>
                </div>
            </div>

            <div class="cylinders-area">
                <div class="cylinder-group">
                    <h4 data-i18n="sandbox.cascade.groupTitles.cascadeBank">Cascade Bank (click valves to open)</h4>
                    <div class="cylinders-row" id="cascadeCylinders"></div>
                </div>

                <div class="cylinder-group">
                    <h4 data-i18n="sandbox.cascade.groupTitles.targetCylinders">Target Cylinders (max 3 connected)</h4>
                    <div class="cylinders-row" id="targetCylinders"></div>
                </div>
            </div>

            <div class="connection-status" id="connectionStatus">
                <h4 data-i18n="sandbox.cascade.panelTitles.connection">Connection Status</h4>
                <div class="connection-details" data-i18n="sandbox.cascade.connectionStatus.idle">Open cascade and target valves to connect</div>
            </div>

            <div class="fill-log">
                <h4 data-i18n="sandbox.cascade.panelTitles.fillLog">Fill Log</h4>
                <div id="fillLog">
                    <div class="log-empty" data-i18n="sandbox.cascade.logEmpty">No fills yet</div>
                </div>
            </div>
        </div>
`;

/**
 * Vykreslí a oživí model v kořenovém prvku.
 * @param {HTMLElement} root prázdný prvek; dostane třídy `sim-cascade cascade-layout`
 * @param {{t?: Function, i18n?: boolean, lang?: string, idPrefix?: string, urlSync?: boolean,
 *   cascadeCount?: number, cascadeVolume?: number,
 *   initial?: {cascades: number[], targetCount: number, targetVolume: number, targetPressure: number}|null}} [options]
 *   Pískoviště: 4 × 50 l, stav v adrese (`urlSync`). Kurz: česky, bez adresy, kaskáda a lahev z příkladu (`initial`),
 *   Reset vrátí předvolbu.
 * @returns {{reset: Function, refresh: Function}}
 */
export function initCascadeSim(root, {
    t = translate, i18n = true, lang, idPrefix = '', urlSync = true,
    cascadeCount = 4, cascadeVolume = 50, initial = null,
} = {}) {
    root.classList.add('sim-cascade', 'cascade-layout');
    const $ = mountSandboxMarkup(root, CASCADE_MARKUP, { t, i18n, idPrefix });
    const num = (value, decimals) => fmtNum(value, decimals, lang);
    const group = (value, decimals) => fmtGroup(value, decimals, lang);

    // Constants (kurz může mít jinou kaskádu, např. 3 × 40 l z příkladu na slidu)
    const CASCADE_COUNT = cascadeCount;
    const CASCADE_VOLUME = cascadeVolume;
    const MAX_HOSES = 3;
    const TARGET_MAX_PRESSURE = 200; // Reduction valve limit
    const MAX_DISPLAY_PRESSURE = 300;

    // State
    let cascadeInitialPressure = 250;
    let targetInitialPressure = 20;
    let cascadePressures = Array(CASCADE_COUNT).fill(cascadeInitialPressure);
    let cascadeValves = Array(CASCADE_COUNT).fill(false); // open/closed
    let targetPressures = [];
    let targetValves = []; // open/closed
    let targetVolume = 12;
    let targetCount = 12;
    let fillCount = 0;
    let fillLogEntries = [];
    let isAnimating = false;

    // DOM Elements
    const cascadePressureSelect = $('cascadePressure');
    const targetCountSelect = $('targetCount');
    const targetVolumeSelect = $('targetVolume');
    const targetPressureSelect = $('targetPressure');
    const resetBtn = $('resetBtn');
    const hoseWarning = $('hoseWarning');

    function tr(key, fallback, values = {}) {
        return Object.entries(values).reduce(
            (text, [token, value]) => text.replaceAll(`{${token}}`, value),
            t(`sandbox.cascade.${key}`, fallback) || fallback,
        );
    }

    function fmtPressure(value) {
        return `${num(value, Number.isInteger(value) ? 0 : 1)}\u00a0bar`;
    }

    function fmtVolume(value) {
        return `${num(value, Number.isInteger(value) ? 0 : 1)}\u00a0l`;
    }

    function fmtSurfaceVolume(value) {
        return tr('surfaceVolumeValue', '{value}\u00a0l at 1\u00a0bar', {
            value: group(value),
        });
    }

    /**
     * Calculate equalized pressure for multiple cylinders
     * Returns the final pressure after all connected cylinders equalize
     */
    function calculateMultiFinalPressure(cascadeIndices, targetIndices) {
        // Raw equalized pressure (caller handles reduction valve limit); shared with the P2 course model
        return equalizedPressureMany([
            ...cascadeIndices.map(i => ({ p: cascadePressures[i], v: CASCADE_VOLUME })),
            ...targetIndices.map(i => ({ p: targetPressures[i], v: targetVolume })),
        ]);
    }

    /**
     * Get open cascade indices
     */
    function getOpenCascades() {
        return cascadeValves.map((v, i) => v ? i : -1).filter(i => i >= 0);
    }

    /**
     * Get open target indices
     */
    function getOpenTargets() {
        return targetValves.map((v, i) => v ? i : -1).filter(i => i >= 0);
    }

    /**
     * Count open target valves
     */
    function countOpenTargets() {
        return targetValves.filter(v => v).length;
    }

    /**
     * Get fill height percentage
     */
    function getFillHeight(pressure, maxP = MAX_DISPLAY_PRESSURE) {
        return Math.min(100, Math.max(0, (pressure / maxP) * 100));
    }

    /**
     * Initialize targets
     */
    function initTargets() {
        targetPressures = Array(targetCount).fill(targetInitialPressure);
        targetValves = Array(targetCount).fill(false);
        renderAll();
    }

    /**
     * Check if filling/equalization can happen and trigger it
     */
    function checkAndFill() {
        const openCascades = getOpenCascades();
        const openTargets = getOpenTargets();

        // Check cascade-to-cascade equalization (multiple cascades open)
        if (openCascades.length >= 2) {
            const cascadePressureValues = openCascades.map(i => cascadePressures[i]);
            const maxP = Math.max(...cascadePressureValues);
            const minP = Math.min(...cascadePressureValues);
            // If there's a pressure difference, equalize
            if (maxP - minP > 0.5) {
                performFill();
                return;
            }
        }

        // Check target-to-target equalization (multiple targets open, no cascade)
        if (openCascades.length === 0 && openTargets.length >= 2) {
            const targetPressureValues = openTargets.map(i => targetPressures[i]);
            const maxP = Math.max(...targetPressureValues);
            const minP = Math.min(...targetPressureValues);
            // If there's a pressure difference, equalize
            if (maxP - minP > 0.5) {
                performFill();
                return;
            }
        }

        // Check cascade-target equalization (either direction)
        if (openCascades.length === 0 || openTargets.length === 0) return;

        const maxCascadeP = Math.max(...openCascades.map(i => cascadePressures[i]));
        const minCascadeP = Math.min(...openCascades.map(i => cascadePressures[i]));
        const maxTargetP = Math.max(...openTargets.map(i => targetPressures[i]));
        const minTargetP = Math.min(...openTargets.map(i => targetPressures[i]));

        // Flow from cascade to target (normal fill)
        if (maxCascadeP > minTargetP && minTargetP < TARGET_MAX_PRESSURE) {
            performFill();
        }
        // Flow from target to cascade (reverse flow)
        else if (maxTargetP > minCascadeP) {
            performFill();
        }
    }

    /**
     * Toggle cascade valve
     */
    function toggleCascadeValve(index) {
        if (isAnimating) return;
        cascadeValves[index] = !cascadeValves[index];
        renderAll();

        // Auto-fill if opening a valve creates a valid connection
        if (cascadeValves[index]) {
            checkAndFill();
        }
    }

    /**
     * Toggle target valve
     */
    function toggleTargetValve(index) {
        if (isAnimating) return;

        // Check if we can open another hose
        if (!targetValves[index] && countOpenTargets() >= MAX_HOSES) {
            hoseWarning.classList.add('visible');
            setTimeout(() => hoseWarning.classList.remove('visible'), 2000);
            return;
        }

        targetValves[index] = !targetValves[index];
        renderAll();

        // Auto-fill if opening a valve creates a valid connection
        if (targetValves[index]) {
            checkAndFill();
        }
    }

    /**
     * Render cascade cylinders
     */
    function renderCascades() {
        const container = $('cascadeCylinders');
        container.innerHTML = '';

        cascadePressures.forEach((pressure, i) => {
            const isOpen = cascadeValves[i];
            const isLow = pressure < 100;

            const unit = root.ownerDocument.createElement('div');
            unit.className = `cylinder-unit${isOpen ? ' open' : ''}`;
            unit.innerHTML = `
                <div class="cylinder-label">C${i + 1}</div>
                <div class="valve-switch${isOpen ? ' open' : ''}" data-type="cascade" data-index="${i}"></div>
                <div class="valve-pipe"></div>
                <div class="cylinder-container cascade">
                    <div class="cylinder-fill cascade${isLow ? ' low' : ''}" style="height: ${getFillHeight(pressure)}%"></div>
                </div>
                <div class="cylinder-stats">
                    <div class="pressure">${fmtPressure(pressure)}</div>
                    <div class="volume">${fmtVolume(CASCADE_VOLUME)}</div>
                </div>
            `;
            container.appendChild(unit);
        });

        // Add click handlers
        container.querySelectorAll('.valve-switch').forEach(el => {
            el.addEventListener('click', () => {
                toggleCascadeValve(parseInt(el.dataset.index));
            });
        });
    }

    /**
     * Render target cylinders
     */
    function renderTargets() {
        const container = $('targetCylinders');
        container.innerHTML = '';

        targetPressures.forEach((pressure, i) => {
            const isOpen = targetValves[i];
            const isFull = pressure >= TARGET_MAX_PRESSURE;
            const canOpen = isOpen || countOpenTargets() < MAX_HOSES;

            const unit = root.ownerDocument.createElement('div');
            unit.className = `cylinder-unit${isOpen ? ' open' : ''}`;
            unit.innerHTML = `
                <div class="cylinder-label">T${i + 1}${isFull ? ' ✓' : ''}</div>
                <div class="valve-switch${isOpen ? ' open' : ''}${!canOpen && !isOpen ? ' disabled' : ''}"
                     data-type="target" data-index="${i}"></div>
                <div class="valve-pipe"></div>
                <div class="cylinder-container">
                    <div class="cylinder-fill${isFull ? ' full' : ''}" style="height: ${getFillHeight(pressure)}%"></div>
                </div>
                <div class="cylinder-stats">
                    <div class="pressure">${fmtPressure(pressure)}</div>
                    <div class="volume">${fmtVolume(targetVolume)}</div>
                </div>
            `;
            container.appendChild(unit);
        });

        // Add click handlers
        container.querySelectorAll('.valve-switch:not(.disabled)').forEach(el => {
            el.addEventListener('click', () => {
                toggleTargetValve(parseInt(el.dataset.index));
            });
        });
    }

    /**
     * Update connection status display
     */
    function updateConnectionStatus() {
        const openCascades = getOpenCascades();
        const openTargets = getOpenTargets();
        const statusDiv = $('connectionStatus');
        const detailsDiv = statusDiv.querySelector('.connection-details');

        // Update header stats
        $('hoseCount').textContent = openTargets.length;
        $('cascadeOpenCount').textContent = openCascades.length;

        // Update cascade remaining
        const remaining = cascadePressures.reduce((sum, p) => sum + p * CASCADE_VOLUME, 0);
        $('cascadeRemaining').textContent = fmtSurfaceVolume(remaining);

        // No target connections - check for cascade-only equalization
        if (openCascades.length === 0 && openTargets.length === 0) {
            statusDiv.className = 'connection-status';
            detailsDiv.textContent = tr(
                'connectionStatus.idle',
                'Open cascade and target valves to connect',
            );
            detailsDiv.className = 'connection-details';
            return;
        }

        if (openCascades.length === 0) {
            statusDiv.className = 'connection-status';
            detailsDiv.textContent = tr(
                'connectionStatus.targetsReady',
                'Target cylinders ready: {count} — open a cascade valve to fill',
                { count: openTargets.length },
            );
            detailsDiv.className = 'connection-details';
            return;
        }

        // Multiple cascades open with no targets (or all targets full) - show cascade equalization
        const allTargetsFull = openTargets.length === 0 ||
            openTargets.every(i => targetPressures[i] >= TARGET_MAX_PRESSURE);

        if (openCascades.length >= 2 && allTargetsFull) {
            const cascadeLabels = openCascades.map(i => `C${i + 1}`).join(', ');
            const cascadePressureValues = openCascades.map(i => cascadePressures[i]);
            const maxP = Math.max(...cascadePressureValues);
            const minP = Math.min(...cascadePressureValues);

            if (maxP - minP > 0.5) {
                // Calculate equalized pressure
                const totalGas = openCascades.reduce((sum, i) => sum + cascadePressures[i] * CASCADE_VOLUME, 0);
                const totalVolume = openCascades.length * CASCADE_VOLUME;
                const eqP = totalGas / totalVolume;

                statusDiv.className = 'connection-status ready';
                detailsDiv.className = 'connection-details active';
                detailsDiv.innerHTML = `
                    <strong>${cascadeLabels}</strong> ${tr('connectionStatus.equalizing', 'equalizing')}
                    <div class="predicted-result">
                        ${isAnimating
                            ? tr('connectionStatus.equalizingProgress', 'Equalizing…')
                            : tr('connectionStatus.willEqualize', 'Will equalize to')}
                        <strong>${fmtPressure(eqP)}</strong>
                    </div>
                `;
            } else {
                statusDiv.className = 'connection-status';
                detailsDiv.innerHTML = `<strong>${cascadeLabels}</strong> — ${tr(
                    'connectionStatus.equalizedAt',
                    'equalized at {pressure}',
                    { pressure: fmtPressure(maxP) },
                )}`;
                detailsDiv.className = 'connection-details';
            }
            return;
        }

        if (openTargets.length === 0) {
            statusDiv.className = 'connection-status';
            detailsDiv.textContent = tr(
                'connectionStatus.cascadesOpen',
                'Open cascade cylinders: {count} — open target valves to fill',
                { count: openCascades.length },
            );
            detailsDiv.className = 'connection-details';
            return;
        }

        // Multiple targets open with no cascade - show target equalization
        if (openCascades.length === 0 && openTargets.length >= 2) {
            const targetLabels = openTargets.map(i => `T${i + 1}`).join(', ');
            const targetPressureValues = openTargets.map(i => targetPressures[i]);
            const maxP = Math.max(...targetPressureValues);
            const minP = Math.min(...targetPressureValues);

            if (maxP - minP > 0.5) {
                // Calculate equalized pressure
                const totalGas = openTargets.reduce((sum, i) => sum + targetPressures[i] * targetVolume, 0);
                const totalVolume = openTargets.length * targetVolume;
                const eqP = Math.min(totalGas / totalVolume, TARGET_MAX_PRESSURE);

                statusDiv.className = 'connection-status ready';
                detailsDiv.className = 'connection-details active';
                detailsDiv.innerHTML = `
                    <strong>${targetLabels}</strong> ${tr('connectionStatus.equalizing', 'equalizing')}
                    <div class="predicted-result">
                        ${isAnimating
                            ? tr('connectionStatus.equalizingProgress', 'Equalizing…')
                            : tr('connectionStatus.willEqualize', 'Will equalize to')}
                        <strong>${fmtPressure(eqP)}</strong>
                    </div>
                `;
            } else {
                statusDiv.className = 'connection-status';
                detailsDiv.innerHTML = `<strong>${targetLabels}</strong> — ${tr(
                    'connectionStatus.equalizedAt',
                    'equalized at {pressure}',
                    { pressure: fmtPressure(maxP) },
                )}`;
                detailsDiv.className = 'connection-details';
            }
            return;
        }

        // Calculate what would happen
        const cascadeLabels = openCascades.map(i => `C${i + 1}`).join(', ');
        const targetLabels = openTargets.map(i => `T${i + 1}`).join(', ');

        // Check if any filling can happen
        const maxCascadeP = Math.max(...openCascades.map(i => cascadePressures[i]));
        const minCascadeP = Math.min(...openCascades.map(i => cascadePressures[i]));
        const maxTargetP = Math.max(...openTargets.map(i => targetPressures[i]));
        const minTargetP = Math.min(...openTargets.map(i => targetPressures[i]));

        // Determine flow direction
        const flowingToTarget = maxCascadeP > minTargetP;
        const flowingToCascade = maxTargetP > minCascadeP;

        if (!flowingToTarget && !flowingToCascade) {
            statusDiv.className = 'connection-status';
            detailsDiv.innerHTML =
                `<strong>${cascadeLabels}</strong> ↔ <strong>${targetLabels}</strong> — ` +
                tr('connectionStatus.equalized', 'equalized');
            detailsDiv.className = 'connection-details';
            return;
        }

        // Check if filling to target is blocked by 200 bar limit
        if (flowingToTarget && minTargetP >= TARGET_MAX_PRESSURE && !flowingToCascade) {
            statusDiv.className = 'connection-status';
            detailsDiv.innerHTML =
                `<strong>${cascadeLabels}</strong> ↔ <strong>${targetLabels}</strong> — ` +
                tr(
                    'connectionStatus.targetsAtLimit',
                    'target cylinders at limit ({pressure})',
                    { pressure: fmtPressure(TARGET_MAX_PRESSURE) },
                );
            detailsDiv.className = 'connection-details';
            return;
        }

        // Currently flowing or ready to flow
        const rawFinalP = calculateMultiFinalPressure(openCascades, openTargets);
        const flowDirection = flowingToCascade && !flowingToTarget ? '←' : (flowingToTarget ? '→' : '↔');
        const displayP = (flowingToTarget && rawFinalP > TARGET_MAX_PRESSURE)
            ? TARGET_MAX_PRESSURE
            : rawFinalP;

        statusDiv.className = 'connection-status ready';
        detailsDiv.className = 'connection-details active';
        detailsDiv.innerHTML = `
            <strong>${cascadeLabels}</strong> ${flowDirection} <strong>${targetLabels}</strong>
            <div class="predicted-result">
                ${isAnimating
                    ? tr('connectionStatus.equalizingProgress', 'Equalizing…')
                    : tr('connectionStatus.willEqualize', 'Will equalize to')}
                <strong>${fmtPressure(displayP)}</strong>
                ${flowingToTarget && rawFinalP > TARGET_MAX_PRESSURE
                    ? tr(
                        'connectionStatus.targetLimitNote',
                        ' ({pressure} limit for target cylinders)',
                        { pressure: fmtPressure(TARGET_MAX_PRESSURE) },
                    )
                    : ''}
            </div>
        `;
    }

    /**
     * Perform fill with animation
     */
    function performFill() {
        const openCascades = getOpenCascades();
        const openTargets = getOpenTargets();

        // Determine the mode: target-only, cascade-only, or cascade-to-target
        const targetOnly = openCascades.length === 0 && openTargets.length >= 2;
        const cascadeOnly = openCascades.length >= 2 &&
            (openTargets.length === 0 || openTargets.every(i => targetPressures[i] >= TARGET_MAX_PRESSURE));

        // Need something to equalize
        if (openCascades.length === 0 && openTargets.length < 2) return;
        if (openCascades.length === 0 && !targetOnly) return;

        isAnimating = true;

        // Store initial values
        const initialCascade = [...cascadePressures];
        const initialTarget = [...targetPressures];

        let cascadeFinalP, targetFinalP;

        if (targetOnly) {
            // Target-only equalization
            const totalGas = openTargets.reduce((sum, i) => sum + targetPressures[i] * targetVolume, 0);
            const totalVolume = openTargets.length * targetVolume;
            targetFinalP = Math.min(totalGas / totalVolume, TARGET_MAX_PRESSURE);
            cascadeFinalP = null; // No cascade changes
        } else if (cascadeOnly) {
            // Cascade-only equalization
            const totalGas = openCascades.reduce((sum, i) => sum + cascadePressures[i] * CASCADE_VOLUME, 0);
            const totalVolume = openCascades.length * CASCADE_VOLUME;
            cascadeFinalP = totalGas / totalVolume;
            targetFinalP = null; // No target changes
        } else {
            // Calculate raw equalized pressure
            const rawFinalP = calculateMultiFinalPressure(openCascades, openTargets);

            // Determine flow direction
            const maxCascadeP = Math.max(...openCascades.map(i => cascadePressures[i]));
            const maxTargetP = Math.max(...openTargets.map(i => targetPressures[i]));
            const flowingToTarget = maxCascadeP > maxTargetP;

            // 200 bar limit only applies when filling targets (not draining them)
            if (flowingToTarget && rawFinalP > TARGET_MAX_PRESSURE) {
                // Cap target at 200 bar
                targetFinalP = TARGET_MAX_PRESSURE;

                // Recalculate cascade pressure based on actual gas transferred
                let targetGasNeeded = 0;
                openTargets.forEach(i => {
                    targetGasNeeded += (targetFinalP - targetPressures[i]) * targetVolume;
                });

                const cascadeGasStart = openCascades.reduce((sum, i) => sum + cascadePressures[i] * CASCADE_VOLUME, 0);
                const cascadeGasEnd = cascadeGasStart - targetGasNeeded;
                cascadeFinalP = cascadeGasEnd / (openCascades.length * CASCADE_VOLUME);
            } else {
                // Normal equalization (no limit hit, or reverse flow)
                cascadeFinalP = rawFinalP;
                targetFinalP = rawFinalP;
            }
        }

        const duration = 750;
        const startTime = performance.now();

        function animate(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(1, elapsed / duration);
            const eased = 1 - Math.pow(1 - progress, 3);

            // Animate cascade pressures if applicable
            if (cascadeFinalP !== null) {
                openCascades.forEach(i => {
                    cascadePressures[i] = initialCascade[i] + (cascadeFinalP - initialCascade[i]) * eased;
                });
            }

            // Animate target pressures if applicable
            if (targetFinalP !== null) {
                openTargets.forEach(i => {
                    const targetFinal = Math.min(targetFinalP, TARGET_MAX_PRESSURE);
                    targetPressures[i] = initialTarget[i] + (targetFinal - initialTarget[i]) * eased;
                });
            }

            renderCascades();
            renderTargets();
            updateConnectionStatus();

            if (progress < 1) {
                requestAnimationFrame(animate);
            } else {
                // Finalize values
                if (cascadeFinalP !== null) {
                    openCascades.forEach(i => {
                        cascadePressures[i] = Math.round(cascadeFinalP * 10) / 10;
                    });
                }
                if (targetFinalP !== null) {
                    openTargets.forEach(i => {
                        targetPressures[i] = Math.round(Math.min(targetFinalP, TARGET_MAX_PRESSURE) * 10) / 10;
                    });
                }

                // Log the fill
                addLogEntry(
                    cascadeFinalP !== null ? openCascades : [],
                    targetFinalP !== null ? openTargets : [],
                    initialCascade, initialTarget, cascadeFinalP, targetFinalP
                );

                isAnimating = false;
                renderAll();
                updateUrl(); // Update URL with new state
            }
        }

        requestAnimationFrame(animate);
    }

    /**
     * Add log entry
     */
    function addLogEntry(cascadeIndices, targetIndices, initialCascade, initialTarget, cascadeFinal, targetFinal) {
        fillCount++;
        fillLogEntries.unshift({
            step: fillCount,
            cascadeIndices: [...cascadeIndices],
            targetIndices: [...targetIndices],
            initialCascade: [...initialCascade],
            initialTarget: [...initialTarget],
            cascadeFinal,
            targetFinal,
            targetVolume,
        });
        renderFillLog();
    }

    function renderFillLog() {
        const logDiv = $('fillLog');
        if (fillLogEntries.length === 0) {
            logDiv.innerHTML = `<div class="log-empty">${tr('logEmpty', 'No fills yet')}</div>`;
            return;
        }

        logDiv.innerHTML = fillLogEntries.map(record => {
            const {
                step,
                cascadeIndices,
                targetIndices,
                initialCascade,
                initialTarget,
                cascadeFinal,
                targetFinal,
                targetVolume: loggedTargetVolume,
            } = record;
            const cascadeInputVolume = cascadeIndices.length * CASCADE_VOLUME;
            const targetInputVolume = targetIndices.length * loggedTargetVolume;
            const cascadeInputSurfaceVolume = cascadeIndices.reduce(
                (sum, i) => sum + initialCascade[i] * CASCADE_VOLUME,
                0,
            );
            const targetInputSurfaceVolume = targetIndices.reduce(
                (sum, i) => sum + initialTarget[i] * loggedTargetVolume,
                0,
            );
            const totalInputSurfaceVolume =
                cascadeInputSurfaceVolume + targetInputSurfaceVolume;
            const totalVolume = cascadeInputVolume + targetInputVolume;
            const finalEqPressure = cascadeIndices.length === 0
                ? Math.min(targetFinal, TARGET_MAX_PRESSURE)
                : cascadeFinal;

            let logText;
            const detailParts = [
                tr(
                    'log.initialSurfaceVolume',
                    'Initial surface-equivalent volume: {value}',
                    { value: fmtSurfaceVolume(totalInputSurfaceVolume) },
                ),
                tr(
                    'log.connectedVolume',
                    'Connected-cylinder volume: {value}',
                    { value: fmtVolume(totalVolume) },
                ),
            ];

            if (cascadeIndices.length === 0) {
                const targetLabels = targetIndices.map(i => `T${i + 1}`).join(', ');
                logText = `${targetLabels} ${tr('log.equalized', 'equalized')}`;
            } else if (targetIndices.length === 0) {
                const cascadeLabels = cascadeIndices.map(i => `C${i + 1}`).join(', ');
                logText = `${cascadeLabels} ${tr('log.equalized', 'equalized')}`;
            } else {
                const cascadeLabels = cascadeIndices.map(i => `C${i + 1}`).join(', ');
                const targetLabels = targetIndices.map(i => `T${i + 1}`).join(', ');
                const actualTargetFinal = Math.min(targetFinal, TARGET_MAX_PRESSURE);
                const transferredSurfaceVolume = targetIndices.reduce(
                    (sum, i) =>
                        sum + (actualTargetFinal - initialTarget[i]) * loggedTargetVolume,
                    0,
                );
                logText = `${cascadeLabels} → ${targetLabels}`;
                detailParts.push(tr(
                    'log.transferredSurfaceVolume',
                    'Surface-equivalent volume transferred to targets: {value}',
                    { value: fmtSurfaceVolume(transferredSurfaceVolume) },
                ));
                if (Math.abs(actualTargetFinal - finalEqPressure) > 0.05) {
                    detailParts.push(tr(
                        'log.targetPressure',
                        'Target pressure: {value}',
                        { value: fmtPressure(actualTargetFinal) },
                    ));
                }
            }

            detailParts.push(tr(
                'log.finalPressure',
                'Final pressure: {value}',
                { value: fmtPressure(finalEqPressure) },
            ));

            return `<div class="log-entry"><span class="step">#${step}</span> ${logText}<br>` +
                `<small style="color: var(--text-muted)">${detailParts.join(' · ')}</small></div>`;
        }).join('');
    }

    /**
     * Reset all
     */
    function reset() {
        if (initial) { applyInitial(); return; }
        cascadeInitialPressure = parseInt(cascadePressureSelect.value);
        targetInitialPressure = parseInt(targetPressureSelect.value);
        cascadePressures = Array(CASCADE_COUNT).fill(cascadeInitialPressure);
        cascadeValves = Array(CASCADE_COUNT).fill(false);
        targetPressures = Array(targetCount).fill(targetInitialPressure);
        targetValves = Array(targetCount).fill(false);
        fillCount = 0;
        fillLogEntries = [];

        renderAll();
        renderFillLog();
    }

    /**
     * Render everything
     */
    function renderAll() {
        renderCascades();
        renderTargets();
        updateConnectionStatus();
    }

    // Event listeners
    cascadePressureSelect.addEventListener('change', reset);

    targetPressureSelect.addEventListener('change', reset);

    targetCountSelect.addEventListener('change', () => {
        targetCount = parseInt(targetCountSelect.value);
        initTargets();
    });

    targetVolumeSelect.addEventListener('change', () => {
        targetVolume = parseInt(targetVolumeSelect.value);
        renderAll();
    });

    resetBtn.addEventListener('click', reset);

    // Share button
    const shareBtn = $('shareBtn');
    const shareConfirm = $('shareConfirm');

    shareBtn.addEventListener('click', () => {
        const url = buildShareUrl();
        navigator.clipboard.writeText(url).then(() => {
            shareConfirm.classList.add('visible');
            setTimeout(() => shareConfirm.classList.remove('visible'), 2000);
        });
    });

    /**
     * Build shareable URL with current state
     */
    function buildShareUrl() {
        const params = new URLSearchParams();
        // Setup params
        params.set('cp', cascadePressureSelect.value);
        params.set('tc', targetCountSelect.value);
        params.set('tv', targetVolumeSelect.value);
        params.set('tp', targetPressureSelect.value);
        // Current pressures (rounded to 1 decimal)
        params.set('c', cascadePressures.map(p => Math.round(p * 10) / 10).join(','));
        params.set('t', targetPressures.map(p => Math.round(p * 10) / 10).join(','));
        return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    }

    /**
     * Read URL parameters and apply to setup
     * Returns true if state was loaded from URL
     */
    function applyUrlParams() {
        const params = new URLSearchParams(window.location.search);
        let hasState = false;

        // Cascade initial pressure (for reset)
        const cp = params.get('cp');
        if (cp && [...cascadePressureSelect.options].some(o => o.value === cp)) {
            cascadePressureSelect.value = cp;
            cascadeInitialPressure = parseInt(cp);
        }

        // Target count
        const tc = params.get('tc');
        if (tc && [...targetCountSelect.options].some(o => o.value === tc)) {
            targetCountSelect.value = tc;
            targetCount = parseInt(tc);
        }

        // Target volume
        const tv = params.get('tv');
        if (tv && [...targetVolumeSelect.options].some(o => o.value === tv)) {
            targetVolumeSelect.value = tv;
            targetVolume = parseInt(tv);
        }

        // Target initial pressure (for reset)
        const tp = params.get('tp');
        if (tp && [...targetPressureSelect.options].some(o => o.value === tp)) {
            targetPressureSelect.value = tp;
            targetInitialPressure = parseInt(tp);
        }

        // Current cascade pressures
        const c = params.get('c');
        if (c) {
            const pressures = c.split(',').map(Number);
            if (pressures.length === CASCADE_COUNT && pressures.every(p => !isNaN(p) && p >= 0)) {
                cascadePressures = pressures;
                hasState = true;
            }
        }

        // Current target pressures
        const t = params.get('t');
        if (t) {
            const pressures = t.split(',').map(Number);
            if (pressures.length === targetCount && pressures.every(p => !isNaN(p) && p >= 0)) {
                targetPressures = pressures;
                hasState = true;
            }
        }

        return hasState;
    }

    /**
     * Update URL without reload (for bookmarking)
     */
    function updateUrl() {
        if (!urlSync) return;
        const url = buildShareUrl();
        history.replaceState(null, '', url);
    }

    // Update URL when settings change
    cascadePressureSelect.addEventListener('change', updateUrl);
    targetCountSelect.addEventListener('change', updateUrl);
    targetVolumeSelect.addEventListener('change', updateUrl);
    targetPressureSelect.addEventListener('change', updateUrl);
    const refresh = () => {
        renderBankTitle();
        renderAll();
        renderFillLog();
    };
    if (i18n) document.addEventListener('languagechange', refresh);

    /** Nadpis kaskády s počtem a objemem zásobníků (překlad má výchozí 4 × 50 l). */
    function renderBankTitle() {
        if (CASCADE_COUNT === 4 && CASCADE_VOLUME === 50) return;
        const title = $('cascadeBankTitle');
        title.textContent = title.textContent.replace(/4\s*×\s*50\s*l/, `${CASCADE_COUNT}\u00a0×\u00a0${CASCADE_VOLUME}\u00a0l`);
    }

    /** Předvolba z kurzu: tlaky zásobníků, počet, objem a tlak plněných lahví; ventily zavřené, záznam prázdný. */
    function applyInitial() {
        cascadePressures = [...initial.cascades];
        cascadeValves = Array(CASCADE_COUNT).fill(false);
        targetCount = initial.targetCount;
        targetVolume = initial.targetVolume;
        targetInitialPressure = initial.targetPressure;
        targetPressures = Array(targetCount).fill(targetInitialPressure);
        targetValves = Array(targetCount).fill(false);
        fillCount = 0;
        fillLogEntries = [];
        renderAll();
        renderFillLog();
    }

    // Initialize from URL params (jen Pískoviště) nebo z předvolby, then render
    if (!urlSync) shareBtn.hidden = true;
    if (initial) {
        // Předvolba neodpovídá nabídkám nastavení (jednotný tlak kaskády, počty lahví): nastavení se skryje,
        // aby neukazovalo jiné hodnoty, než jaké má stanice. Resetovat vše vrátí předvolbu.
        for (const select of [cascadePressureSelect, targetCountSelect, targetVolumeSelect, targetPressureSelect]) {
            select.closest('.input-group').style.display = 'none';
        }
        targetCountSelect.closest('.section').style.display = 'none';
    }
    renderBankTitle();
    if (initial) {
        applyInitial();
    } else {
        const hasState = urlSync && applyUrlParams();
        if (!hasState) {
            cascadePressures = Array(CASCADE_COUNT).fill(cascadeInitialPressure);
            targetPressures = Array(targetCount).fill(targetInitialPressure);
        }
        targetValves = Array(targetCount).fill(false);
        renderAll();
        renderFillLog();
    }
    return { reset, refresh };
}
