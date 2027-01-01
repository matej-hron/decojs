/**
 * „Jak funguje model rizika“ (lab/risk-model.html): the risk models of lab/risk.html explained on the reader's
 * own dive, the trial dives behind them and how the constants were learned. Czech only for now.
 * Equations: js/risk/riskModel.js. Trial dives: data/risk-trials.json.
 */

import {
    errorOf, expectedCases, followDive, forecastError, FSW, learningStep, MODELS, probabilityOf, squareDiveDoses, tissueAfter
} from '../risk/riskModel.js';
import { hasHelium, neduDive, setupDive, valueAt } from '../risk/riskDive.js';
import { getDiveSetupPressurePerMeter } from '../diveSetup.js';
import { loadCurrentProfile, loadProfiles } from '../sandboxProfiles.js';
import { fmtNum } from '../format.js';

const NBSP = '\u00a0';
const METRES_PER_FOOT = 0.3048;
/** Minutes after surfacing that the charts show. */
const SHOWN_AFTER = 240;
const TISSUES = ['Rychlá tkáň', 'Střední tkáň', 'Pomalá tkáň'];
const COLORS = ['var(--risk-fast)', 'var(--risk-middle)', 'var(--risk-slow)'];
const SATURATION = ['ASATEDU', 'ASATNSM', 'ASATNMR'];

/** What the reports say about the 14 data sets of Parker 1992. */
const TRIALS = {
    EDU885A: 'Vzduch, dlouhé ponory se zastávkami, studená voda a práce, 1984',
    DC4W: 'Kanada: vzduch ve vodě až do 81 m, 1978–1986',
    SUBX87: 'Únik z ponorky u Norska: až 184 m, pod 2 minuty, 1987',
    NMRNSW: '19 m bez zastávek, 80 minut až 6 hodin, 1988–1989',
    EDU885AR: 'Opakované ponory na vzduch, studená voda a práce, 1984',
    DC4WR: 'Kanada: opakované ponory na vzduch ve vodě',
    NMR8697: 'Nitrox s málo i hodně kyslíku, 30 až 240 minut',
    EDU885M: 'Přístroj Mk-15 se stálým tlakem kyslíku, 1984',
    EDU885S: 'Střídání vzduchu a Mk-15, 1984',
    EDU1180S: 'Mk-15: delší ponory s kratší dekompresí, 1978',
    EDU184: 'Mk-15: opakované ponory s prací, 1980 a 1982',
    ASATEDU: 'Dny pod tlakem v hloubce 15 až 18 m, 1979–1988',
    ASATNSM: 'Dny pod tlakem v hloubce 8 až 41 m, 1977–1988',
    ASATNMR: 'Dny pod tlakem v hloubce 6 až 7 m, 1986 a 1988'
};

const num = (value, decimals = 1) => fmtNum(value, decimals, 'cs');
const percent = (share, decimals = 1) => `${num(share * 100, decimals)}${NBSP}%`;
/** Two significant digits, for the small gains. */
const significant = value => num(value, 1 - Math.floor(Math.log10(value)));
const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
/** No line may end with a one-letter preposition. */
const tidy = text => text.replace(/(?<=[\s(>„]|^)([kKsSvVzZoOuUaAiI]) /g, `$1${NBSP}`).replace(/(\d) (?=(m|min|minut|h|bar|baru|lidí|ponorů)\b)/g, `$1${NBSP}`);

function duration(minutes) {
    const whole = Math.round(minutes);
    if (whole < 120) return `${whole}${NBSP}min`;
    if (whole >= 2880) return `${num(whole / 1440, 1)}${NBSP}dne`;
    return `${Math.floor(whole / 60)}${NBSP}h${whole % 60 ? `${NBSP}${whole % 60}${NBSP}min` : ''}`;
}

/** Smallest of 1, 2, 5, 10... that cuts `length` into at most `parts`. */
function niceStep(length, parts) {
    const raw = length / parts;
    const power = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 5, 10].map(n => n * power).find(step => step >= raw * 0.999);
}

// ---- Drawing ------------------------------------------------------------------------------------------------

/** SVG coordinates: a decimal comma would be invalid there, so they don't go through format.js. */
const px = value => Math.round(value * 10) / 10;
const path = points => `M${points.map(([x, y]) => `${px(x)} ${px(y)}`).join('L')}`;
const label = (x, y, text, anchor = 'middle') => `<text x="${px(x)}" y="${px(y)}" text-anchor="${anchor}">${text}</text>`;
const ruler = (x1, y1, x2, y2, more = 'opacity="0.5"') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--border-strong)" ${more}/>`;

/** Plot area of an svg, with a scale for each axis. */
function plot(svg, { x: [x0, x1], y: [y0, y1], left = 56, bottom = 40, top = 12, right = 12, log = false }) {
    const width = svg.clientWidth || 340;
    const height = Number(svg.getAttribute('height'));
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const area = { left, right: width - right, top, bottom: height - bottom };
    const along = log ? Math.log : value => value;
    return {
        ...area,
        x: value => area.left + (area.right - area.left) * (along(value) - along(x0)) / (along(x1) - along(x0)),
        y: value => area.top + (area.bottom - area.top) * (value - y0) / (y1 - y0),
        invert: (px, py) => {
            const part = (px - area.left) / (area.right - area.left);
            return [log ? x0 * (x1 / x0) ** part : x0 + (x1 - x0) * part, y0 + (y1 - y0) * (py - area.top) / (area.bottom - area.top)];
        }
    };
}

/** Grid, numbers and the name of each axis. Ticks are [value, text]. */
function axes(p, xTicks, yTicks, xTitle, yTitle) {
    const middle = (p.top + p.bottom) / 2;
    return xTicks.map(([value, text]) => ruler(p.x(value), p.top, p.x(value), p.bottom) + label(p.x(value), p.bottom + 17, text)).join('')
        + yTicks.map(([value, text]) => ruler(p.left, p.y(value), p.right, p.y(value)) + label(p.left - 7, p.y(value) + 4, text, 'end')).join('')
        + label((p.left + p.right) / 2, p.bottom + 35, xTitle)
        + `<g class="y-title" transform="rotate(-90 12 ${middle})">${label(12, middle + 4, yTitle)}</g>`;
}

const ticks = (from, to, step, text) => Array.from({ length: Math.floor((to - from) / step + 1e-6) + 1 }, (_, i) => from + i * step).map(value => [value, text(value)]);
const hourTicks = (max, narrow) => ticks(0, max, max > 720 ? 240 : narrow && max > 300 ? 120 : 60, value => `${value / 60}${NBSP}h`);
/** Puts the handle of a slider under the place in the plot that it points to. The handle is 16 pixels wide. */
function alignSlider(input, p) {
    input.style.marginLeft = `${p.left - 8}px`;
    input.style.width = `${p.right - p.left + 16}px`;
}

const pointer = (x, p) => `<line x1="${x}" x2="${x}" y1="${p.top - 6}" y2="${p.bottom + 5}" stroke="var(--text)" stroke-width="2"/>`;
const dot = (x, y, color, radius = 7) => `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}" stroke="var(--surface)" stroke-width="2"/>`;

// ---- The page -----------------------------------------------------------------------------------------------

/**
 * @param {HTMLElement} root
 * @param {Promise<Object>} trialsLoading - data/risk-trials.json
 */
export function initRiskExplainer(root, trialsLoading) {
    const $ = id => root.querySelector(`#${id}`);
    const asked = new URLSearchParams(window.location.search);
    const own = readOwnDive(Number(asked.get('stop')) || 0);
    const dives = { shallow: fixedDive('shallow'), deep: fixedDive('deep'), ...(own.dive ? { own: own.dive } : {}) };
    const state = {
        dive: dives[asked.get('dive')] ? asked.get('dive') : own.dive ? 'own' : 'shallow',
        model: MODELS[asked.get('model')] ? asked.get('model') : 'parker1992',
        curve: 'line', map: 'parker', time: 0, metabolic: 0, depth: 0, bottomTime: 0, record: 0
    };
    const parker = MODELS.parker1992;
    let gains = [...parker.gains];
    let model;
    let run;
    let guesses;
    let trials;

    $('ownError').hidden = !own.error;
    $('ownError').textContent = own.error ?? '';

    const at = time => {
        let low = 0;
        let high = run.times.length - 1;
        while (low < high) {
            const middle = (low + high + 1) >> 1;
            if (run.times[middle] <= time + 1e-9) low = middle; else high = middle - 1;
        }
        return low;
    };
    const shownUntil = () => run.surfacing + SHOWN_AFTER;
    const write = (id, text) => { $(id).innerHTML = tidy(text); };

    function open() {
        model = MODELS[state.model];
        const dive = dives[state.dive];
        run = followDive(dive, model);
        state.time = run.surfacing;
        // The first stop on the straight line: its slope then changes at every stop that follows
        state.slopeTime = (restingPlaces().find(({ time }) => slopeAt(at(time)).straight) ?? restingPlaces()[0]).time;
        state.metabolic = model.metabolic;
        [state.depth, state.bottomTime] = [dive.depth, dive.bottomTime];
        guesses = Array.from({ length: 25 }, (_, i) => [i / 4, followDive(dive, model, i / 4).probability]);
        drawChoices();
        drawTexts();
        drawAll();
    }

    function drawAll() {
        drawMoment();
        drawSlope();
        drawWashout();
        drawGuess();
        drawPenalty();
        if (trials) {
            drawRecord();
            drawOnset();
            drawValley();
            drawMap();
        }
    }

    function drawChoices() {
        const options = {
            dive: [...(own.dive ? [['own', 'Tvůj ponor']] : []), ['shallow', 'Pokus: mělké zastávky'], ['deep', 'Pokus: hluboké zastávky']],
            model: Object.entries(MODELS).map(([id, { name }]) => [id, name]),
            curve: [['line', 'Přímka, jak to má model'], ['curve', 'Křivka, jako u Bühlmanna']],
            map: [['parker', 'Parkerových 2383 ponorů'], ['noStop', '1629 ponorů bez zastávek']]
        };
        for (const row of root.querySelectorAll('[data-choices]')) {
            const name = row.dataset.choices;
            row.innerHTML = options[name].map(([value, text]) => `<button type="button" data-set="${name}" data-value="${value}" aria-pressed="${state[name] === value}">${text}</button>`).join('');
        }
    }

    // ---- Texts that depend on the dive and the model ---------------------------------------------------------

    function drawTexts() {
        drawLineFormula();
        drawRiskFormula();
        const dive = dives[state.dive];
        const last = run.accumulated.at(-1);
        const total = last[0] + last[1] + last[2];
        const share = i => percent(last[i] / total * run.probability, 2);
        const chip = (text, tissue) => `<span class="chip" style="--key: ${tissue === undefined ? 'var(--border-strong)' : COLORS[tissue]}">${text}</span>`;
        $('total').textContent = percent(run.probability);
        write('totalText', `je riziko DCS podle modelu ${model.name}. ${dive.name}: ${dive.text}. Klepni na to, co chceš vysvětlit, nebo čti odshora.`);
        write('barText', `<b>${percent(run.probability)}</b> ${dive.name}`);
        const back = new URLSearchParams({ dive: state.dive, model: state.model });
        $('back').href = `risk.html?${back}`;
        $('jumps').innerHTML = [
            ['soucet', 'Celé procento', 'Jak vzniklo?'],
            ...TISSUES.map((name, i) => [i === 1 ? 'primka' : 'tkane', `<span class="swatch" style="--key: ${COLORS[i]}"></span>${name}: ${share(i)}`, i === 1 ? 'Proč klesá po přímce?' : 'Co je to za tkáň?']),
            ['konstanty', 'Čísla v modelu', 'Odkud jsou?'],
            ['data', 'Pokusné ponory', 'Na čem se učil?'],
            ['chyba', 'Chyba a váhy', 'Jak se učil?'],
            ['mapa', 'Podobné ponory', 'Je tvůj mezi nimi?'],
            ['nevi', 'Jistota', 'Co model neví?']
        ].map(([id, what, question]) => `<li><a href="#${id}"><span>${what}</span><span>${question}</span></a></li>`).join('');

        write('longestTissue', longestAnswer());
        const before = run.accumulated[at(run.surfacing)];
        const after = total > 0 ? 1 - (before[0] + before[1] + before[2]) / total : 0;
        write('afterSurfacing', `U tohoto ponoru asi ${percent(after, 0)}. V tkáních je i po vynoření plyn navíc a odchází z nich ještě hodiny. Přesné rozdělení v čase ale ber s rezervou. Model se učil z doby, kdy se příznaky ozvaly, ne kdy škoda vznikla.`);

        $('learned').textContent = `${model.learned}${NBSP}čísel`;
        const threshold = model.thresholds[2];
        const lineEnds = `${num(model.crossover * FSW, 3)}${NBSP}bar`;
        for (const element of root.querySelectorAll('[data-line-ends]')) element.textContent = lineEnds;
        $('origin').innerHTML = [
            ['Ponor: hloubka, čas, plyn', 'Z dat nic, to je vstup'],
            ['Tři tkáně se sytí a vysycují', `Z dat: poločasy tří tkání a přesycení, při kterém střední tkáň přechází z přímky na křivku<br>${model.timeConstants.map((t, i) => chip(duration(t * Math.LN2), i)).join('')}${chip(`přechod při ${lineEnds}`, 1)}`],
            ['Přesycení se vydělí okolním tlakem', threshold ? `Z dat: od jakého přesycení se riziko začne počítat, jen u pomalé tkáně<br>${chip(`${num(threshold * FSW, 3)} bar`, 2)}` : 'Z dat nic'],
            ['Krát váha, a je z toho riziko za minutu', `Z dat: tři váhy, v desetitisícinách<br>${model.gains.map((gain, i) => chip(num(gain * 1e4, 1), i)).join('')}`],
            ['Sečíst a převést na procento, 1 − e<sup>−<var>R</var></sup>', 'Z dat nic']
        ].map(([physics, data]) => `<li><div>${tidy(physics)}</div><div>${tidy(data)}</div></li>`).join('');
        write('trainedOn', `${model.name} se učil na ${model.dives} ponorech, ve kterých bylo ${model.cases} případů DCS.`
            + (state.model === 'howle2017' ? ' Jeho seznam ponorů nemáme. Níž proto ukazujeme Parkerův.' : ' Přesně tyhle ponory vidíš o kousek níž.'));
    }

    /** Minutes after surfacing for which a tissue stays above ambient pressure. */
    function timeAbove(tissue, crossover) {
        const { surfacePressure } = dives[state.dive];
        let gas = run.pressures[at(run.surfacing)][tissue];
        let minutes = 0;
        while (gas > surfacePressure && minutes < 2880) {
            gas = tissueAfter(gas, breathedAtSurface(), surfacePressure, 1, model.timeConstants[tissue], crossover);
            minutes += 1;
        }
        return minutes;
    }

    const breathedAtSurface = () => 0.7902 * dives[state.dive].surfacePressure + model.metabolic * FSW;

    const pressure = index => `<var>p</var><sub>${index}</sub>`;
    const terms = (id, rows) => { $(id).innerHTML = rows.map(([symbol, meaning]) => `<dt>${symbol}</dt><dd>${tidy(meaning)}</dd>`).join(''); };

    /** Gas pressure along the line and along the curve, with the numbers of this dive at the surface. */
    function drawLineFormula() {
        const { surfacePressure } = dives[state.dive];
        const start = run.pressures[at(run.surfacing)][1];
        const breathed = breathedAtSurface();
        const crossover = model.crossover * FSW;
        const boundary = surfacePressure + crossover;
        const constant = model.timeConstants[1];
        const perMinute = (boundary - breathed) / constant;
        terms('lineTerms', [
            [pressure('tk,0'), `tlak inertního plynu v tkáni na začátku, ${num(start, 2)} bar`],
            [pressure('dýchaný'), `dýchaný tlak na hladině, ${num(breathed, 3)} bar`],
            [pressure('hranice'), `hranice na hladině, ${num(boundary, 3)} bar`],
            ['<var>τ</var>', `časová konstanta, ${num(constant * Math.LN2, 0)} min / 0,693 = ${num(constant, 1)} min`],
            ['<var>t</var>', 'čas v minutách']
        ]);
        const hour = limit => `${num(tissueAfter(start, breathed, surfacePressure, 60, constant, limit), 2)} bar`;
        write('lineExample', start > boundary
            ? `Přímka: ${pressure('tk')} = ${num(start, 2)} − ${num(perMinute, 5)} · <var>t</var>. Za hodinu klesne na ${hour(crossover)}, po křivce by to bylo ${hour(null)}. Hranici přímka protne za (${num(start, 2)} − ${num(boundary, 3)}) / ${num(perMinute, 5)} ≈ ${duration((start - boundary) / perMinute)}. Zbytek jde po křivce.`
            : 'U tohoto ponoru je tkáň po vynoření pod hranicí, takže klesá po křivce od začátku.');
    }

    /** From gas pressure to the percentage, with the middle tissue after surfacing worked out. */
    function drawRiskFormula() {
        const { surfacePressure } = dives[state.dive];
        const threshold = model.thresholds[2] * FSW;
        const term = index => `<span class="term">${pressure(index)}</span>`;
        $('rateFormula').innerHTML = `<var>r</var> = <var>w</var> · (${term('tk')} − ${term('okol')}${threshold ? ` − ${term('práh')}` : ''}) / ${term('okol')}`;
        terms('riskTerms', [
            ['<var>r</var>', 'riziko, které přibude za minutu'],
            [pressure('tk'), 'tlak inertního plynu v tkáni'],
            [pressure('okol'), 'okolní tlak'],
            ...(threshold ? [[pressure('práh'), `přesycení, od kterého se riziko začne počítat: pomalá tkáň ${num(threshold, 3)} bar, ostatní 0`]] : []),
            ['<var>w</var>', `váha za minutu: ${model.gains.map((gain, i) => `${TISSUES[i].split(' ')[0].toLowerCase()} ${significant(gain)}`).join(', ')}`]
        ]);
        const surfaced = at(run.surfacing);
        const last = run.accumulated.at(-1);
        const summed = last[1] - run.accumulated[surfaced][1];
        const area = summed * surfacePressure / model.gains[1];
        const over = run.pressures[surfaced][1] - surfacePressure;
        const gone = timeAbove(1, model.crossover * FSW);
        const triangle = over * gone / 2;
        const shape = Math.abs(triangle / area - 1) < 0.02
            ? `Přesycení klesne z ${num(over, 2)} bar na nulu za ${num(gone, 0)} min. Plocha pod ním je skoro trojúhelník: ${num(over, 2)} · ${num(gone, 0)} / 2 ≈ ${num(area, 0)} bar·min.`
            : `Plocha pod přesycením je ${num(area, 0)} bar·min.`;
        write('riskExample', area < 1
            ? 'U tohoto ponoru střední tkáň po vynoření nemá skoro žádné přesycení.'
            : `Příklad, střední tkáň po vynoření z tohoto ponoru. ${shape} Z toho <var>R</var> = ${significant(model.gains[1])} · ${num(area, 0)} / ${num(surfacePressure, 3)} ≈ ${num(summed, 4)} a riziko je ${percent(-Math.expm1(-summed), 2)}.`);
        write('riskTotal', `Celý ponor a všechny tkáně: <var>R</var> = ${last.map(value => num(value, 4)).join(' + ')} ≈ ${num(last[0] + last[1] + last[2], 4)} a riziko je <b>${percent(run.probability)}</b>.`);
    }

    /** Which tissue stays above ambient pressure the longest, and how much of that is the straight line. */
    function longestAnswer() {
        const times = [timeAbove(0, null), timeAbove(1, model.crossover * FSW), timeAbove(2, null)];
        const curve = timeAbove(1, null);
        const longest = times.indexOf(Math.max(...times));
        if (!times[longest]) return 'U tohoto ponoru žádná, po vynoření už nad okolním tlakem není ani jedna.';
        const line = '<a href="#primka">po přímce</a>';
        const first = `U tohoto ponoru ${TISSUES[longest].toLowerCase()}. Nad okolním tlakem bude ještě ${duration(times[longest])} po vynoření.`;
        let reason = '';
        if (times[1] > curve && longest === 1) {
            const next = times[2] > times[0] ? 2 : 0;
            reason = times[next] > curve
                ? ` Hlavní důvod je, že se jako jediná vysycuje ${line}. Po křivce by na okolní tlak klesla už za ${duration(curve)} a nejdéle by vydržela ${TISSUES[next].toLowerCase()}, ${duration(times[next])}.`
                : ` Tak dlouho proto, že se jako jediná vysycuje ${line}. Po křivce by byla taky poslední, ale už za ${duration(curve)}.`;
        } else if (times[1] > curve) {
            reason = ` Střední vydrží ${duration(times[1])}, a to hlavně proto, že se jako jediná vysycuje ${line}. Po křivce by to bylo jen ${duration(curve)}.`;
        }
        return `${first}${reason} Pozor, pod okolním tlakem ještě neznamená vysycená. Úplné vysycení trvá nejdéle pomalé tkáni.`;
    }

    // ---- One moment of the dive ------------------------------------------------------------------------------

    function drawMoment() {
        const dive = dives[state.dive];
        const moment = at(state.time);
        const max = shownUntil();
        const until = state.time <= run.surfacing + 0.05 ? `${duration(state.time)} od začátku` : `${duration(state.time - run.surfacing)} po vynoření`;
        for (const element of root.querySelectorAll('[data-moment]')) element.textContent = until;
        for (const input of root.querySelectorAll('[data-time]')) {
            input.value = state.time / max * 1000;
            input.setAttribute('aria-valuetext', until);
        }

        const deepest = Math.max(...dive.waypoints.map(point => point.depth));
        const p = plot($('profile'), { x: [0, max], y: [0, deepest] });
        for (const input of root.querySelectorAll('[data-time]')) alignSlider(input, p);
        const points = dive.waypoints.map(({ time, depth }) => [p.x(time), p.y(depth)]);
        const depthNow = (run.ambient[moment] - dive.surfacePressure) / dive.pressurePerMetre;
        $('profile').innerHTML = `${axes(p, hourTicks(max, p.right < 480), [0, deepest].map(depth => [depth, `${Math.round(depth)}`]), 'Čas od začátku ponoru', 'Hloubka (m)')}<path d="${path(points)}Z" fill="var(--risk-middle)" opacity="0.16"/>
            <path d="${path([...points, [p.right, p.y(0)]])}" fill="none" stroke="var(--brand)" stroke-width="2"/>
            ${ruler(p.x(run.surfacing), p.top, p.x(run.surfacing), p.bottom, 'stroke-dasharray="4 4"')}${label(p.x(run.surfacing) + 6, p.bottom - 8, 'vynoření', 'start')}
            ${pointer(p.x(state.time), p)}${dot(p.x(state.time), p.y(depthNow), 'var(--text)', 6)}`;

        const ambient = run.ambient[moment];
        const pressures = run.pressures[moment];
        // Near the surface the whole range would squeeze the overpressure into a sliver
        const highest = ambient > dive.surfacePressure * 1.6
            ? Math.max(...run.ambient) + 0.3 : Math.max(dive.surfacePressure * 1.6, ambient * 1.2, ...pressures.map(value => value * 1.03));
        const width = value => `${clamp(value / highest * 100, 0, 100)}%`;
        $('tubes').innerHTML = `${TISSUES.map((name, i) => {
            const over = pressures[i] - ambient;
            return `<div class="tube" style="--key: ${COLORS[i]}"><div><span class="swatch"></span>${name}<br><span class="why-note">poločas ${duration(model.timeConstants[i] * Math.LN2)}</span></div>
                <div class="tube-gas"><i style="width: ${width(Math.min(pressures[i], ambient))}"></i><i style="left: ${width(ambient)}; width: ${width(Math.max(over, 0))}"></i><b style="left: ${width(ambient)}"></b></div>
                <div class="tube-over">${over > 0.0005 ? `<strong>o${NBSP}${num(over, 2)}${NBSP}bar víc</strong>` : 'pod okolním tlakem'}</div></div>`;
        }).join('')}<p class="why-note">Okolní tlak ${num(ambient, 2)}${NBSP}bar. Pruh sahá do${NBSP}${num(highest, 1)}${NBSP}bar.</p>`;

        drawRate(max);
        const now = Math.round(probabilityOf(run.accumulated[moment]) * 1000);
        $('people').innerHTML = Array.from({ length: 1000 }, (_, i) => `<i${i < now ? ' class="ill"' : ''}></i>`).join('');
        write('peopleText', `Z 1000 takových ponorů by se příznaky do této chvíle objevily asi u <b>${now}</b>. Do 24 hodin po vynoření u ${Math.round(run.probability * 1000)}, tedy ${percent(run.probability)}. Je to odhad modelu, ne výsledek pokusu.`);
    }

    function drawRate(max) {
        const end = at(max);
        const perHour = run.hazards.slice(0, end + 1).map(hazard => hazard.map(value => value * 6000));
        const slower = perHour.reduce((high, [, middle, slow]) => Math.max(high, middle + slow), 0.05);
        const step = niceStep(slower * 1.5, 4);
        const top = step * 4;
        const p = plot($('rate'), { x: [0, max], y: [top, 0] });
        const y = value => p.y(Math.min(value, top));
        let floor = perHour.map(() => 0);
        const areas = [2, 1, 0].map(tissue => {
            const ceiling = floor.map((value, i) => value + perHour[i][tissue]);
            const area = until => {
                const range = run.times.slice(0, at(until) + 1);
                const edge = values => {
                    const points = range.map((time, i) => [p.x(time), y(values[i])]);
                    return until > range.at(-1) ? [...points, [p.x(until), y(valueAt(run.times, values, until))]] : points;
                };
                return `${path([...edge(ceiling), ...edge(floor).reverse()])}Z`;
            };
            const shapes = `<path d="${area(run.times[end])}" fill="${COLORS[tissue]}" opacity="0.22"/><path d="${area(Math.min(state.time, run.times[end]))}" fill="${COLORS[tissue]}"/>`;
            floor = ceiling;
            return shapes;
        });
        $('rate').innerHTML = areas.join('')
            + axes(p, hourTicks(max, p.right < 480), ticks(0, top, step, value => num(value, step < 0.1 ? 2 : 1)), 'Čas od začátku ponoru', 'Riziko (% za hodinu)')
            + ruler(p.x(run.surfacing), p.top, p.x(run.surfacing), p.bottom, 'stroke-dasharray="4 4"') + pointer(p.x(state.time), p);
    }

    // ---- The middle tissue during the dive -------------------------------------------------------------------

    /** Stops on the way up and the surface, with the last moment of each. */
    function restingPlaces() {
        const { waypoints, gases } = dives[state.dive];
        const deepest = Math.max(...waypoints.map(({ depth }) => depth));
        const leaves = waypoints.findLastIndex(({ depth }) => depth === deepest);
        const places = [];
        let gas = gases[0];
        waypoints.forEach((point, i) => {
            const next = waypoints[i + 1];
            gas = gases.find(({ id }) => id === point.gasId) ?? gas;
            if (i < leaves || next?.depth !== point.depth || !(next.time > point.time) || !point.depth) return;
            const last = places.at(-1);
            if (last?.depth === point.depth && last.gas === gasName(gas)) last.time = next.time;
            else places.push({ depth: point.depth, gas: gasName(gas), time: next.time });
        });
        return [...places, { depth: 0, gas: 'vzduch', time: run.surfacing + 1 }];
    }

    /** What decides the slope at a moment of the dive: boundary, breathed pressure and the gas in the tissue. */
    function slopeAt(moment) {
        const boundary = run.ambient[moment] + model.crossover * FSW;
        const breathed = run.breathed[moment];
        const gas = run.pressures[moment][1];
        const perMinute = (boundary - breathed) / model.timeConstants[1];
        const straight = gas > boundary && breathed < boundary;
        return { boundary, breathed, gas, perMinute, straight, change: straight ? -perMinute : (breathed - gas) / model.timeConstants[1] };
    }

    /** The whole dive and a part of the time after it, so that the ascent isn't squeezed. */
    const slopeUntil = () => run.surfacing + clamp(run.surfacing * 0.5, 30, 90);

    function drawSlope() {
        const dive = dives[state.dive];
        const max = slopeUntil();
        const moment = at(state.slopeTime);
        const times = run.times.slice(0, at(max) + 1);
        const all = times.map((_, i) => slopeAt(i));
        const highest = Math.max(...all.map(({ gas }) => gas));
        // The axis starts just under the lowest pressure: from zero, the slopes of the stops look all the same
        const lowest = Math.max(Math.min(...all.map(({ gas, breathed }) => Math.min(gas, breathed))), 0);
        const step = niceStep((highest - lowest) * 1.05, 6);
        const top = Math.ceil((highest + (highest - lowest) * 0.05) / step) * step;
        const bottom = Math.floor(lowest / step) * step;
        const p = plot($('slope'), { x: [0, max], y: [top, bottom] });
        alignSlider($('slopeTime'), p);
        const points = key => all.map((values, i) => [p.x(times[i]), p.y(values[key])]);
        const gas = points('gas');
        const straight = [];
        all.forEach((values, i) => {
            if (!values.straight) return;
            if (all[i - 1]?.straight) straight.at(-1).push(gas[i]); else straight.push([gas[i]]);
        });
        const stroke = (line, look) => `<path d="${path(line)}" fill="none" ${look}/>`;
        const scale = value => num(value, step < 0.1 ? 2 : step < 1 ? 1 : 0);
        const now = all[Math.min(moment, all.length - 1)];
        const steady = [[p.x(state.slopeTime), p.y(now.gas)], [p.x(max), p.y(now.gas + now.change * (max - state.slopeTime))]];
        $('slope').innerHTML = axes(p, hourTicks(max, p.right < 480).length > 2 ? hourTicks(max, p.right < 480) : ticks(0, max, 20, value => `${value}${NBSP}min`), ticks(bottom, top, step, scale), 'Čas od začátku ponoru', 'Tlak (bar)')
            + `<clipPath id="slopeClip"><rect x="${px(p.left)}" y="${px(p.top)}" width="${px(p.right - p.left)}" height="${px(p.bottom - p.top)}"/></clipPath><g clip-path="url(#slopeClip)">
            <path d="${path([...points('boundary'), ...points('breathed').reverse()])}Z" fill="var(--soft)" opacity="0.2"/>`
            + stroke(points('breathed'), 'stroke="var(--soft)" stroke-width="2" stroke-dasharray="5 4"') + stroke(points('boundary'), 'stroke="var(--text)" stroke-width="2"')
            + stroke(steady, 'stroke="var(--risk-middle)" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round"') + '</g>'
            + stroke(gas, 'stroke="var(--risk-middle)" stroke-width="3" stroke-dasharray="6 5"') + straight.map(line => stroke(line, 'stroke="var(--risk-middle)" stroke-width="3"')).join('')
            + ruler(p.x(run.surfacing), p.top, p.x(run.surfacing), p.bottom, 'stroke-dasharray="4 4"') + label(p.x(run.surfacing) + 6, p.bottom - 8, 'vynoření', 'start')
            + pointer(p.x(state.slopeTime), p) + dot(p.x(state.slopeTime), p.y(now.gas), 'var(--risk-middle)');

        const depth = (run.ambient[moment] - dive.surfacePressure) / dive.pressurePerMetre;
        const where = depth < 0.05 ? 'na hladině' : `hloubka ${num(depth, depth % 1 < 0.05 || depth % 1 > 0.95 ? 0 : 1)}${NBSP}m`;
        $('slopeMoment').textContent = `${duration(state.slopeTime)}, ${where}`;
        $('slopeTime').value = state.slopeTime / max * 1000;
        $('slopeTime').setAttribute('aria-valuetext', $('slopeMoment').textContent);
        const sum = `(${num(now.boundary, 3)} − ${num(now.breathed, 3)})${NBSP}bar / ${num(model.timeConstants[1], 1)}${NBSP}min`;
        if (now.straight) {
            write('slopeFact', `Ubývá ${num(now.perMinute * 60, 2)}${NBSP}bar za hodinu, po přímce`);
            write('slopeText', `Sklon: ${sum} = ${num(now.perMinute, 4)}${NBSP}bar za minutu. V tkáni je teď ${num(now.gas, 2)}${NBSP}bar, ale do výpočtu to nevstupuje.`);
        } else {
            write('slopeFact', `${now.change > 0 ? 'Přibývá' : 'Ubývá'} ${num(Math.abs(now.change) * 60, 2)}${NBSP}bar za hodinu, po křivce`);
            write('slopeText', `Po křivce je změna za minutu (dýchaný tlak − tlak v tkáni) / časová konstanta, a tak se zpomaluje, jak se k sobě oba tlaky blíží. V tkáni je ${num(now.gas, 2)}${NBSP}bar a hranice je ${num(now.boundary, 2)}${NBSP}bar. Tkáň je pod ní, takže přímka teď neplatí.`);
        }
        const peak = Math.max(...all.map(({ boundary }) => boundary));
        write('slopeTerms', `Dýchaný tlak je tlak dusíku ve vdechovaném plynu a k němu plyny z látkové výměny. Časová konstanta střední tkáně je ${num(model.timeConstants[1], 1)}${NBSP}min, tedy její poločas vydělený 0,693. U Bühlmanna má úlohu dýchaného tlaku alveolární tlak ${pressure('alv')}. Ten plyny z látkové výměny neobsahuje a počítá s vodní párou.`);
        drawGap();
        write('slopeNote', [bottom ? `Osa tlaku začíná na ${scale(bottom)}${NBSP}bar, aby byly vidět i malé změny sklonu.` : '', peak > top ? `Na dně je hranice mimo graf, nejvýš ${num(peak, 2)}${NBSP}bar.` : ''].join(' ').trim());
        $('slopeTable').innerHTML = `<table><thead><tr><th scope="col">Hloubka a${NBSP}plyn</th><th scope="col">Mezera</th><th scope="col">Úbytek za hodinu</th></tr></thead><tbody>${restingPlaces().map(({ depth: level, gas: name, time }) => {
            const { boundary, breathed, perMinute, straight: applies } = slopeAt(at(time));
            return `<tr><td>${level ? `${num(level, Math.abs(level - Math.round(level)) < 0.05 ? 0 : 1)}${NBSP}m` : 'hladina'}, ${name}</td><td>${num(boundary - breathed, 2)}${NBSP}bar</td><td>${applies ? `${num(perMinute * 60, 2)}${NBSP}bar` : 'tkáň je pod hranicí'}</td></tr>`;
        }).join('')}</tbody></table>`;
    }

    /** The gap as boundary minus breathed pressure, so that the share of ambient pressure left in it is seen. */
    function drawGap() {
        const { surfacePressure, pressurePerMetre, gases } = dives[state.dive];
        const [crossover, metabolic] = [model.crossover * FSW, model.metabolic * FSW];
        const around = pressure('okol');
        const signed = value => `${value < 0 ? '−' : '+'} ${num(Math.abs(value), 3)}`;
        const row = (name, share, constant) => `<span>${name}</span><span>= ${num(share, 2)} · ${around}</span><span>${signed(constant)}</span>`;
        $('gapSum').innerHTML = row(pressure('hranice'), 1, crossover) + row(pressure('dýchaný'), 0.79, metabolic) + row('mezera', 0.21, crossover - metabolic);

        const worked = (depth, n2) => {
            const ambient = surfacePressure + depth * pressurePerMetre;
            return `${num(1 - n2, 2)} · ${num(ambient, 2)} ${signed(crossover - metabolic)} = ${num((1 - n2) * ambient + crossover - metabolic, 2)} bar`;
        };
        const nitrogenOf = name => gases.find(gas => gasName(gas) === name)?.n2 ?? 0.7902;
        const stops = restingPlaces().slice(0, -1);
        const metres = depth => num(depth, Math.abs(depth - Math.round(depth)) < 0.05 ? 0 : 1);
        const nitrogen = '<var>f</var><sub>N₂</sub>';
        write('gapText', `Číslo 0,79 je objemový zlomek dusíku ${nitrogen} ve vzduchu a 0,21 je zbytek, 1,00 − 0,79, tedy hlavně kyslík. Kyslík z vdechovaného plynu model do dýchaného tlaku nepočítá, a proto mezera s hloubkou roste.`
            + (stops.length ? ` Na první zastávce (${metres(stops[0].depth)} m, ${stops[0].gas}) je ${worked(stops[0].depth, nitrogenOf(stops[0].gas))}, na` : ' Na') + ` hladině ${worked(0, 0.7902)}.`);
        const other = [...new Set(stops.map(({ gas }) => gas))].filter(name => name !== 'vzduch').map(name => [name, nitrogenOf(name)]);
        const atSix = n2 => `${num((1 - n2) * (surfacePressure + 6 * pressurePerMetre) + crossover - metabolic, 2)} bar`;
        write('gapGas', `Pro jiný plyn platí mezera = (1 − ${nitrogen}) · ${around} ${signed(crossover - metabolic)}. ${(other.length ? other : [['EAN50', 0.5]]).map(([name, n2]) =>
            `${name} má ${nitrogen} = ${num(n2, 2)}, a tak je mezera v 6 m ${atSix(n2)}, na vzduchu jen ${atSix(0.7902)}.`).join(' ')}`);
    }

    // ---- The middle tissue after surfacing -------------------------------------------------------------------

    function drawWashout() {
        const { surfacePressure } = dives[state.dive];
        const start = run.pressures[at(run.surfacing)][1];
        const breathed = breathedAtSurface();
        const follow = crossover => {
            let gas = start;
            let risk = 0;
            const over = [Math.max(gas - surfacePressure, 0)];
            for (let time = 2; time <= 1440; time += 2) {
                gas = tissueAfter(gas, breathed, surfacePressure, 2, model.timeConstants[1], crossover);
                over.push(Math.max(gas - surfacePressure, 0));
                risk += model.gains[1] * (over.at(-1) + over.at(-2)) / surfacePressure;
            }
            return { over, risk: -Math.expm1(-risk), gone: timeAbove(1, crossover) };
        };
        const line = follow(model.crossover * FSW);
        const curve = follow(null);
        const nothing = line.over[0] <= model.crossover * FSW;
        $('washout').style.display = nothing ? 'none' : '';
        $('washoutFact').hidden = nothing;
        if (nothing) {
            write('washoutNote', 'U tohoto ponoru střední tkáň po vynoření nemá skoro žádné přesycení, není tedy co kreslit. Zkus jeden z pokusných ponorů nahoře.');
            return;
        }
        const max = Math.min(Math.ceil((line.gone + 60) / 60) * 60, 1440);
        const top = Math.ceil(line.over[0] * 10 + 0.2) / 10;
        const p = plot($('washout'), { x: [0, max], y: [top, 0] });
        const points = ({ over }) => over.slice(0, max / 2 + 1).map((value, i) => [p.x(i * 2), p.y(value)]);
        const chosen = state.curve === 'line' ? line : curve;
        const overAt = ({ over }, part) => over[Math.round(max * part / 2)];
        $('washout').innerHTML = axes(p, hourTicks(max, p.right < 480), ticks(0, top, niceStep(top, 5), value => num(value, top < 0.3 ? 2 : 1)), 'Čas po vynoření', 'Přesycení (bar)')
            + `<path d="${path([[p.left, p.y(0)], ...points(chosen), [p.right, p.y(0)]])}Z" fill="var(--risk-middle)" opacity="0.26"/>
            <path d="${path(points(curve))}" fill="none" stroke="var(--risk-middle)" stroke-width="2.5" stroke-dasharray="6 5"/>
            <path d="${path(points(line))}" fill="none" stroke="var(--risk-middle)" stroke-width="3"/>`
            + label(p.x(max * 0.42) + 6, p.y(overAt(line, 0.42)) - 10, 'přímka', 'start') + label(p.x(max * 0.13) + 8, p.y(overAt(curve, 0.13)) - 2, 'křivka', 'start');
        write('washoutFact', `${state.curve === 'line' ? 'Přímka' : 'Křivka'}: ${percent(chosen.risk, 2)} z této tkáně po vynoření`);
        write('washoutNote', `Na okolní tlak klesne po přímce za ${duration(line.gone)}, po křivce za ${duration(curve.gone)}. Křivku jsme jen vyměnili a ostatní čísla nechali, autoři by je pro ni nastavili znovu.`);
    }

    // ---- Trial dives ------------------------------------------------------------------------------------------

    function readTrials({ parker: known, noStop }) {
        const records = known.rows.map(([set, depth, bottomTime, surfacing, divers, outcome, fine, ill]) => ({
            set: known.sets[set], depth: depth * METRES_PER_FOOT, bottomTime, surfacing, divers, outcome, fine, ill, cases: outcome === 1 ? divers : 0
        }));
        const squares = noStop.rows.map(([, depth, bottomTime, ascentRate, descentRate, divers, cases]) => ({
            depth: depth * METRES_PER_FOOT, bottomTime, divers, cases, doses: squareDiveDoses({ depth, bottomTime, ascentRate, descentRate }, parker)
        }));
        return { records, squares };
    }

    const total = (rows, key) => rows.reduce((sum, row) => sum + row[key], 0);

    function drawTrials() {
        const sets = Object.entries(TRIALS).map(([code, text]) => {
            const rows = trials.records.filter(record => record.set === code);
            return { code, text, divers: total(rows, 'divers'), cases: total(rows, 'cases') };
        });
        const largest = Math.max(...sets.map(({ divers }) => divers));
        $('trials').innerHTML = sets.map(({ code, text, divers, cases }) => `<div class="trial">
            <div>${tidy(text)} <span class="why-note">${code}</span></div>
            <div class="trial-size"><i style="width: ${cases / largest * 100}%"></i><i style="width: ${(divers - cases) / largest * 100}%"></i></div>
            <div class="trial-cases"><strong>${cases} z${NBSP}${divers}</strong><br><span class="why-note">${percent(cases / divers, 0)}</span></div></div>`).join('');
        const saturated = sets.filter(({ code }) => SATURATION.includes(code));
        const share = key => percent(total(saturated, key) / total(sets, key), 0);
        write('saturationText', `Ponory, které trvaly celé dny (poslední tři řádky). Je jich jen ${share('divers')}, ale patří k nim ${share('cases')} případů DCS. Rekreačním ponorům se nepodobají, a přesto ovlivňují i jejich procento. Hlavně podle nich se nastavila pomalá tkáň.`);
    }

    function nextRecord(onlyCases) {
        // A step without a common divisor with the length visits all records in a mixed order
        do state.record = (state.record + 311) % trials.records.length;
        while (onlyCases && trials.records[state.record].outcome !== 1);
        drawRecord();
    }

    function drawRecord() {
        const { set, depth, bottomTime, surfacing, divers, outcome, fine, ill } = trials.records[state.record];
        const people = divers === 1 ? `1${NBSP}člověk` : divers < 5 ? `${divers}${NBSP}lidé` : `${divers}${NBSP}lidí`;
        const max = Math.max(surfacing * 1.15, ill ?? 0) * 1.05;
        const p = plot($('record'), { x: [0, max], y: [0, depth], top: 26 });
        const step = niceStep(max, 5);
        const hours = max >= 150 ? 60 * Math.max(Math.round(niceStep(max / 60, 5)), 1) : 0;
        const timeTicks = hours ? ticks(0, max, hours, value => `${value / 60}`) : ticks(0, max, step, value => num(value, step < 1 ? 1 : 0));
        const band = outcome === 1 ? `<rect x="${p.x(fine)}" y="${p.top - 8}" width="${Math.max(p.x(ill) - p.x(fine), 3)}" height="${p.bottom - p.top + 8}" fill="var(--case)" opacity="0.3"/>` : '';
        $('record').innerHTML = `${axes(p, timeTicks, [0, depth].map(value => [value, `${Math.round(value)}`]), `Čas od začátku ponoru (${hours ? 'h' : 'min'})`, 'Hloubka (m)')}${band}<path d="${path([[p.x(0), p.y(0)], [p.x(0), p.y(depth)], [p.x(bottomTime), p.y(depth)]])}" fill="none" stroke="var(--brand)" stroke-width="3"/>
            <path d="${path([[p.x(bottomTime), p.y(depth)], [p.x(surfacing), p.y(0)]])}" fill="none" stroke="var(--brand)" stroke-width="2" stroke-dasharray="5 5"/>
            <path d="${path([[p.x(surfacing), p.y(0)], [p.right, p.y(0)]])}" fill="none" stroke="var(--brand)" stroke-width="3"/>
            ${outcome === 1 ? label(clamp((p.x(fine) + p.x(ill)) / 2, p.left + 30, p.right - 30), 12, 'příznaky') : ''}`;
        write('recordFact', `${people}, ${['bez příznaků', 'DCS', 'jen lehké příznaky'][outcome]}`);
        const time = minutes => (surfacing < 5 ? `${num(minutes, 1)}${NBSP}min` : duration(minutes));
        write('recordText', `${set}: ${Math.round(depth)} m, na dně do ${time(bottomTime)}, zpátky na hladině v čase ${time(surfacing)}.${outcome === 1 ? ` V čase ${time(fine)} ještě nic, v čase ${time(ill)} už příznaky.` : ''}`);
    }

    function drawOnset() {
        const cases = trials.records.filter(({ outcome }) => outcome === 1)
            .map(({ fine, ill, surfacing, divers }) => ({ from: fine - surfacing, to: ill - surfacing, divers }))
            .sort((a, b) => a.to - b.to);
        const narrow = $('onset').clientWidth < 480;
        const p = plot($('onset'), { x: [-720, 1440], y: [0, cases.length], left: 38, right: 26 });
        $('onset').innerHTML = axes(p, ticks(-720, 1440, narrow ? 720 : 360, value => `${value / 60}${NBSP}h`.replace('-', '−')), [], 'Čas od vynoření', `Záznamy s${NBSP}DCS`)
            + cases.map(({ from, to }, i) => `<line x1="${px(p.x(clamp(from, -720, 1440)))}" x2="${px(Math.max(p.x(clamp(to, -720, 1440)), p.x(clamp(from, -720, 1440)) + 2))}" y1="${px(p.y(i + 0.5))}" y2="${px(p.y(i + 0.5))}" stroke="var(--case)" stroke-width="1.6"/>`).join('')
            + `<line x1="${p.x(0)}" x2="${p.x(0)}" y1="${p.top - 6}" y2="${p.bottom}" stroke="var(--text)" stroke-width="2"/>` + label(p.x(0) - 6, p.bottom - 8, 'vynoření', 'end');
        const sick = total(cases, 'divers');
        const under = total(cases.filter(({ to }) => to <= 0), 'divers');
        let passed = 0;
        const half = cases.find(({ divers }) => (passed += divers) >= sick / 2).to;
        write('onsetText', `U ${under} ze ${sick} případů přišly příznaky ještě před vynořením, u poloviny nejpozději ${duration(half)} po něm. Některé čárky jsou dlouhé, protože se lékař na příznaky ptal až po několika hodinách. I tohle je důvod, proč model dává většinu rizika až po vynoření. Čárky delší než graf jsou uříznuté.`);
    }

    // ---- Error and learning ------------------------------------------------------------------------------------

    /** One real record: NEDU trial of 2008, 130 fsw for 20 minutes. */
    const FORECAST = { divers: 84, cases: 2 };
    /** The slider runs from 0.1 to 50 percent, evenly in the logarithm. */
    const forecastAt = part => 0.001 * 500 ** (part / 100);

    function drawPenalty() {
        const { divers, cases } = FORECAST;
        const probability = forecastAt(Number($('forecast').value));
        const top = 62;
        const p = plot($('penalty'), { x: [0.001, 0.5], y: [top, 0], log: true });
        alignSlider($('forecast'), p);
        const points = Array.from({ length: 101 }, (_, i) => forecastAt(i)).map(value => [p.x(value), p.y(forecastError(value, divers, cases))]);
        const now = forecastError(probability, divers, cases);
        const well = -Math.log1p(-probability);
        const ill = -Math.log(probability);
        $('penalty').innerHTML = axes(p, [0.001, 0.003, 0.01, 0.03, 0.1, 0.3].map(value => [value, percent(value, value < 0.01 ? 1 : 0)]), ticks(0, 60, 20, value => `${value}`), 'Předpověď pro každého z 84 lidí', 'Chyba')
            + `<path d="${path(points)}" fill="none" stroke="var(--brand)" stroke-width="3"/>` + dot(p.x(probability), p.y(now), 'var(--case)');
        $('forecastValue').textContent = percent(probability);
        $('forecast').setAttribute('aria-valuetext', percent(probability));
        write('penaltyFact', `Chyba ${num(now, 1)}`);
        write('penaltyText', `Za ${divers - cases} lidí bez DCS po ${num(well, 3)} je to ${num((divers - cases) * well, 1)}, za ${cases} lidi s DCS po ${num(ill, 2)} je to ${num(cases * ill, 1)}. Dohromady ${num(now, 1)}.`);
    }

    const weightText = value => num(value * 1e4, 2);

    function drawValley() {
        const max = 4e-4;
        const valley = Array.from({ length: 61 }, (_, i) => max * i / 60).map(weight => [weight, errorOf(trials.squares, [gains[0], weight, gains[2]])]);
        const lowest = Math.min(...valley.map(([, error]) => error));
        const base = Math.floor((lowest - 4) / 10) * 10;
        const top = base + 50;
        const p = plot($('valley'), { x: [0, max], y: [top, base] });
        alignSlider($('weight'), p);
        const now = errorOf(trials.squares, gains);
        const inside = valley.filter(([, error]) => error <= top);
        $('valley').innerHTML = axes(p, ticks(0, max, 1e-4, value => num(value * 1e4, 0)), ticks(base, top, 10, value => `${value}`), 'Váha střední tkáně (desetitisíciny)', 'Součet chyb')
            + `<path d="${path(inside.map(([weight, error]) => [p.x(weight), p.y(error)]))}" fill="none" stroke="var(--brand)" stroke-width="3"/>`
            + dot(p.x(Math.min(gains[1], max)), clamp(p.y(now), p.top, p.bottom), 'var(--case)');
        $('weight').value = gains[1] * 1e6;
        $('weightValue').textContent = weightText(gains[1]);
        write('learningFact', `Součet chyb ${num(now, 1)}`);
        write('learningText', `Model čeká ${num(expectedCases(trials.squares, gains), 0)} případů DCS, doopravdy jich bylo 55. ${state.learning ?? 'Začínáme s Parkerovými vahami.'}`);
        $('weights').innerHTML = TISSUES.map((name, i) => `<span class="chip" style="--key: ${COLORS[i]}">${name.replace(' tkáň', '')} ${weightText(gains[i])} <span class="why-note">Parker ${weightText(parker.gains[i])}</span></span>`).join(' ');
    }

    function learn(free, limit) {
        let steps = 0;
        const before = errorOf(trials.squares, gains);
        while (steps < limit) {
            const next = learningStep(trials.squares, gains, free);
            const gained = errorOf(trials.squares, gains) - errorOf(trials.squares, next);
            if (gained < 0.001) break;
            gains = next;
            steps += 1;
        }
        const now = errorOf(trials.squares, gains);
        const many = steps === 1 ? '1 krok' : steps < 5 ? `${steps} kroky` : `${steps} kroků`;
        if (!steps) state.learning = 'Jsme na dně, další krok už nepomůže.';
        else if (limit === 1) state.learning = `Krok zmenšil chybu o ${num(before - now, 2)}.`;
        else {
            state.learning = `Na dno stačily ${many}.`.replace('stačily 1 krok', 'stačil 1 krok').replace(/stačily (\d+) kroků/, 'stačilo $1 kroků');
            if (free.length > 1) state.learning += ' Rychlá tkáň skončila na nule, tahle data ji k ničemu nepotřebují.';
        }
        drawValley();
    }

    // ---- Map of the trial dives -------------------------------------------------------------------------------

    function drawMap() {
        const wide = state.map === 'parker';
        const from = 4;
        const to = wide ? 12000 : 420;
        // Escapes from a submarine take seconds and reach 184 m, they would squeeze the rest
        const all = wide ? trials.records : trials.squares;
        const rows = all.filter(row => row.bottomTime >= from && row.depth <= 90);
        const p = plot($('map'), { x: [from, to], y: [0, 90], log: true });
        const circle = (row, size, look) => `<circle cx="${px(p.x(row.bottomTime))}" cy="${px(p.y(row.depth))}" r="${px(Math.sqrt(size) * 1.7)}" ${look}/>`;
        const times = wide ? [[5, 5], [15, 15], [60, '1 h'], [240, '4 h'], [1440, '1 den'], [7200, '5 dnů']] : [5, 10, 20, 40, 90, 180, 360].map(value => [value, value]);
        const box = [p.x(Math.max(state.bottomTime * 0.8, from)), p.x(state.bottomTime * 1.2)];
        $('map').innerHTML = axes(p, times.map(([value, text]) => [value, `${text}`.replace(' ', NBSP)]), ticks(0, 80, 20, value => `${value}`), wide ? 'Čas na dně (min, hodiny, dny)' : 'Čas na dně (min)', 'Hloubka (m)')
            + label(p.left + 8, p.y(5) + 4, 'Mělko a krátce:', 'start') + label(p.left + 8, p.y(5) + 21, 'skoro žádná data', 'start')
            + rows.map(row => circle(row, row.divers, 'fill="var(--soft)" fill-opacity="0.14" stroke="var(--soft)" stroke-opacity="0.7"')).join('')
            + rows.filter(({ cases }) => cases).map(row => circle(row, row.cases, 'fill="var(--case)"')).join('')
            + `<rect x="${box[0]}" y="${p.y(state.depth - 3)}" width="${Math.max(box[1] - box[0], 4)}" height="${p.y(6) - p.y(0)}" rx="4" fill="var(--risk-middle)" fill-opacity="0.2" stroke="var(--text)" stroke-width="2.5"/>`;
        $('map').onclick = event => {
            const frame = $('map').getBoundingClientRect();
            const [time, depth] = p.invert(event.clientX - frame.left, event.clientY - frame.top);
            [state.bottomTime, state.depth] = [clamp(time, 5, 360), clamp(depth, 6, 80)];
            drawMap();
        };

        const near = all.filter(row => Math.abs(row.depth - state.depth) <= 3 && Math.abs(row.bottomTime / state.bottomTime - 1) <= 0.2);
        const divers = total(near, 'divers');
        const cases = total(near, 'cases');
        $('mapDepth').value = state.depth;
        $('mapDepthValue').textContent = `${Math.round(state.depth)}${NBSP}m ± 3`;
        $('mapTime').value = Math.log(state.bottomTime / 5) / Math.log(72) * 100;
        $('mapTimeValue').textContent = `${Math.round(state.bottomTime)}${NBSP}min ± 20${NBSP}%`;
        write('nearFact', divers ? `${cases} DCS z ${divers} ponorů` : 'Tady žádné pokusné ponory nejsou.');
        const [low, high] = divers ? shareRange(cases, divers) : [];
        write('nearText', `${divers ? `${divers < 30 ? 'To je málo na jakýkoli závěr. ' : ''}Skutečný podíl může být zhruba od ${percent(low)} do ${percent(high)}.` : 'Model procento klidně spočítá, ale opírá se jen o to, co se děje v jiných hloubkách a časech.'} ${
            wide ? 'Jsou tu ponory se zastávkami i bez nich, na vzduch i na nitrox, takže podobná hloubka a čas ještě neznamenají stejný ponor.' : 'Všechny jsou bez zastávek. Pokud tvůj ponor zastávky má, není to stejný ponor.'}`);
        write('mapText', `${wide ? 'Přesně na těchhle ponorech se učil Parkerův model. 58 úniků z ponorky se do mapy nevešlo.' : 'Pokusné ponory na vzduch bez zastávek. Na nich jsme nahoře upravovali váhy. 26 z 55 případů pochází z jediné náročné série.'} Čím větší kolečko, tím víc lidí. Červený střed ukazuje, kolik z nich dostalo DCS. Klepni do mapy nebo posuň rámeček.`);
    }

    // ---- The guessed pressure ---------------------------------------------------------------------------------

    function drawGuess() {
        const dive = dives[state.dive];
        const now = followDive(dive, model, state.metabolic).probability;
        const top = Math.max(...guesses.map(([, probability]) => probability)) * 1.06;
        const p = plot($('guess'), { x: [0, 6], y: [top, 0] });
        alignSlider($('metabolic'), p);
        const step = niceStep(top * 100, 4);
        const band = [p.x(model.metabolic - 1.5), p.x(Math.min(model.metabolic + 1.5, 6))];
        $('guess').innerHTML = `<rect x="${band[0]}" y="${p.top}" width="${band[1] - band[0]}" height="${p.bottom - p.top}" fill="var(--risk-middle)" opacity="0.14"/>`
            + axes(p, [0, 0.05, 0.1, 0.15].map(value => [value / FSW, num(value, 2)]), ticks(0, top * 100, step, value => num(value, step < 0.1 ? 2 : step < 1 ? 1 : 0)).map(([value, text]) => [value / 100, text]), 'Doplněný tlak kyslíku a CO₂ (bar)', 'Riziko DCS (%)')
            + `<path d="${path(guesses.map(([value, probability]) => [p.x(value), p.y(probability)]))}" fill="none" stroke="var(--brand)" stroke-width="3"/>`
            + `<circle cx="${p.x(model.metabolic)}" cy="${p.y(run.probability)}" r="6" fill="var(--surface)" stroke="var(--brand)" stroke-width="2.5"/>`
            + label(p.x(model.metabolic) - 10, p.y(run.probability) - 10, 'naše volba', 'end') + dot(p.x(state.metabolic), p.y(now), 'var(--case)');
        const around = [-1.5, 1.5].map(change => percent(followDive(dive, model, model.metabolic + change).probability));
        $('metabolic').value = state.metabolic;
        $('metabolicValue').textContent = `${num(state.metabolic * FSW, 3)}${NBSP}bar`;
        write('guessFact', `Riziko vyjde ${percent(now)}. Ve vyznačeném pásu ${around[0]} až ${around[1]}.`);
    }

    // ---- Events ------------------------------------------------------------------------------------------------

    root.addEventListener('click', event => {
        const button = event.target.closest('[data-set]');
        if (!button) return;
        const { set, value } = button.dataset;
        state[set] = value;
        if (set === 'dive' || set === 'model') open();
        else {
            drawChoices();
            if (set === 'curve') drawWashout(); else if (trials) drawMap();
        }
        root.querySelector(`[data-set="${set}"][data-value="${value}"]`).focus();
    });
    for (const input of root.querySelectorAll('[data-time]')) {
        input.addEventListener('input', () => {
            state.time = input.value / 1000 * shownUntil();
            drawMoment();
        });
    }
    const onInput = (id, change) => $(id).addEventListener('input', event => change(Number(event.target.value)));
    onInput('slopeTime', value => { state.slopeTime = value / 1000 * slopeUntil(); drawSlope(); });
    onInput('forecast', drawPenalty);
    onInput('metabolic', value => { state.metabolic = value; drawGuess(); });

    const slowly = ['weight', 'mapDepth', 'mapTime', 'nextRecord', 'nextCase', 'oneStep', 'toBottom', 'allWeights', 'parkerWeights'];
    for (const id of slowly) $(id).disabled = true;
    const ready = trialsLoading.then(data => {
        trials = readTrials(data);
        for (const id of slowly) $(id).disabled = false;
        onInput('weight', value => { gains[1] = value / 1e6; state.learning = ''; drawValley(); });
        onInput('mapDepth', value => { state.depth = value; drawMap(); });
        onInput('mapTime', value => { state.bottomTime = 5 * 72 ** (value / 100); drawMap(); });
        $('nextRecord').addEventListener('click', () => nextRecord(false));
        $('nextCase').addEventListener('click', () => nextRecord(true));
        $('oneStep').addEventListener('click', () => learn([1], 1));
        $('toBottom').addEventListener('click', () => learn([1], 50));
        $('allWeights').addEventListener('click', () => learn([0, 1, 2], 50));
        $('parkerWeights').addEventListener('click', () => { gains = [...parker.gains]; state.learning = undefined; drawValley(); });
        // Opens on the first record with DCS
        state.record = trials.records.findIndex(({ outcome }) => outcome === 1);
        drawTrials();
        drawAll();
    }).catch(error => {
        console.error(error);
        write('recordFact', 'Data o pokusných ponorech se nenačetla. Zkus stránku obnovit.');
    });

    $('forecast').value = 37; // 1 %
    open();
    let width = root.clientWidth;
    new ResizeObserver(() => {
        if (root.clientWidth === width) return;
        width = root.clientWidth;
        drawAll();
    }).observe(root);
    // The page is taller now than when the browser looked for the section in the address
    const jump = () => window.location.hash.length > 1 && $(window.location.hash.slice(1))?.scrollIntoView();
    jump();
    return ready.then(jump);
}

/** Wilson's 95% interval of a share. */
function shareRange(cases, all) {
    const z2 = 1.96 ** 2;
    const share = cases / all;
    const middle = (share + z2 / 2 / all) / (1 + z2 / all);
    const half = 1.96 * Math.sqrt(share * (1 - share) / all + z2 / 4 / all ** 2) / (1 + z2 / all);
    return [Math.max(middle - half, 0), middle + half];
}

const gasName = ({ name, o2 }) => (Math.abs(o2 - 0.21) < 0.005 ? 'vzduch' : name);

function describe(dive) {
    const deepest = Math.max(...dive.waypoints.map(({ depth }) => depth));
    return { ...dive, depth: deepest, bottomTime: dive.waypoints.findLast(({ depth }) => depth === deepest).time };
}

function fixedDive(which) {
    return describe({
        ...neduDive(which), surfacePressure: 1.01325, pressurePerMetre: 0.1,
        name: which === 'shallow' ? 'Pokus s mělkými zastávkami' : 'Pokus s hlubokými zastávkami',
        text: `52${NBSP}m, 30${NBSP}min na dně, vzduch, 174${NBSP}min zastávek`
    });
}

/** The dive open in the sandbox, or why it can't be used. */
function readOwnDive(extraStop) {
    const setup = loadCurrentProfile() ?? loadProfiles()[0];
    if (hasHelium(setup)) return { error: 'Tvůj ponor používá helium a modely ho neznají. Proto je tu ponor z pokusu.' };
    try {
        const { waypoints, gases, gfLow, gfHigh, environment } = setupDive(setup, extraStop);
        const dive = describe({
            waypoints, gases, surfacePressure: environment.surfacePressure, pressurePerMetre: getDiveSetupPressurePerMeter(setup), name: 'Tvůj ponor'
        });
        if (!(dive.depth > 0 && waypoints.at(-1).depth === 0)) throw new Error('not a dive');
        const names = gases.map(gasName).join(' a ');
        return { dive: { ...dive, text: `${num(dive.depth, 0)}${NBSP}m, ${num(dive.bottomTime, 0)}${NBSP}min na dně, ${names}, GF${NBSP}${gfLow}/${gfHigh}` } };
    } catch (error) {
        console.warn('Own dive not used:', error);
        return { error: 'Tvůj ponor se nepodařilo přečíst. Proto je tu ponor z pokusu.' };
    }
}
