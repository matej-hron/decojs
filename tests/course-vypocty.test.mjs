// Kurz P2 – kapitola Výpočty s plyny (nová, osnova T1 „přepouštění plynů“): stavba slidů, výsledky příkladů
// přepočtené ze vzorců, procvičování z testu fyziky (spotřeba a plánování).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

import { chapterBySlug, chapterNeighbours } from '../js/course/courses.js';

const ROOT = new URL('../', import.meta.url);
const read = (rel) => readFileSync(new URL(rel, ROOT), 'utf8');
const doc = new JSDOM(read('p2/vypocty-s-plyny.html')).window.document;
const slides = [...doc.querySelectorAll('main > section > .course-slide')];
const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();
const section = (id) => text(doc.getElementById(id));
/** Tlak po přepuštění mezi lahvemi [tlak, objem]. */
const mix = (...tanks) => tanks.reduce((s, [p, v]) => s + p * v, 0) / tanks.reduce((s, [, v]) => s + v, 0);

test('Výpočty s plyny: hotová kapitola P2 mezi Stavovou rovnicí a Daltonem', () => {
    const c = chapterBySlug('vypocty-s-plyny');
    assert.equal(c.status, 'ready');
    assert.equal(slides.length, c.courseSlides);
    assert.equal(chapterNeighbours('vypocty-s-plyny').prev?.slug, 'stavova-rovnice');
    assert.equal(chapterNeighbours('vypocty-s-plyny').next?.slug, 'dalton');
    assert.deepEqual([...doc.querySelectorAll('main > section')].map(s => s.id),
        ['vypocty-s-plyny', 'prepousteni', 'prepousteni-priklad', 'kaskada', 'vystup', 'procvic-plneni', 'procvic']);
    assert.ok(slides.every(s => !s.dataset.slideNumber));
});

test('Výpočty s plyny: přepouštění 18 l / 200 bar + 15 l / 80 bar → 145 bar (Jahns s. 36, bez tiskové chyby)', () => {
    assert.equal(Math.round(mix([200, 18], [80, 15])), 145);
    assert.match(section('prepousteni-priklad'), /obě lahve asi 145 bar/);
    assert.equal(mix([200, 15], [80, 15]), 140, 'stejné lahve: průměr');
    assert.match(section('prepousteni-priklad'), /dají 140 bar/);
});

test('Výpočty s plyny: kaskáda od nejnižšího tlaku 179 bar, naráz jen 154 bar', () => {
    const s1 = Math.round(mix([60, 40], [30, 15]));
    const s2 = Math.round(mix([150, 40], [s1, 15]));
    const s3 = Math.round(mix([200, 40], [s2, 15]));
    assert.deepEqual([s1, s2, s3], [52, 123, 179]);
    assert.equal(Math.round(mix([200, 40], [30, 15])), 154);
    assert.match(section('kaskada'), /postupně 179 bar, naráz jen 154 bar/);
});

test('Výpočty s plyny: vzduch na výstup ze 30 m se zastávkou 3 min v 5 m = 360 l = 30 bar ve 12 l', () => {
    const p = (h) => 1 + h / 10;
    const s0 = 30;
    const liters = s0 * p(17.5) * 2.5 + s0 * p(5) * 3 + s0 * p(2.5) * 0.5;
    assert.equal(liters, 360);
    assert.equal(liters / 12, 30);
    assert.match(section('vystup'), /celkem ≈ 360 l, 360 \/ 12 = 30 bar/);
});

test('Výpočty s plyny: procvičování ze spotřeby a plánování, odkazy do P1 a Pískoviště', () => {
    const blocks = [...doc.querySelectorAll('.course-practice')].map(el => el.dataset.questionIds);
    assert.deepEqual(blocks, ['30,77,78', '75,79']);
    for (const href of ['../p1/stlacovani-plynu.html#zasoba', '../p1/stlacovani-plynu.html#spotreba', 'stavova-rovnice.html#adiabaticky',
        '../sandbox/transfilling.html', '../sandbox/cascade-filling.html']) {
        assert.ok(doc.querySelector(`a[href="${href}"]`), href);
    }
});

test('Výpočty s plyny: přepouštění a kaskáda v překryvu jsou modely z Pískoviště (stejné komponenty)', async () => {
    const { initTransfillSim } = await import('../js/components/TransfillSim.js');
    const { initCascadeSim } = await import('../js/components/CascadeFillSim.js');
    const { KASKADA_PRIKLAD, PREPOUSTENI_PARAMS } = await import('../js/course/vypoctyPage.js');
    const { readParams } = await import('../js/course/modelParams.js');
    for (const [id, host] of [['prepousteni', 'prepousteni-sim'], ['kaskada', 'kaskada-sim']]) {
        const sec = doc.getElementById(id);
        assert.ok(sec.querySelector(`.course-slide button.course-thumb[data-open-model="model-${id}"] svg`), id);
        assert.ok(sec.querySelector(`dialog.course-sim #model-${id} #${host}.course-sandbox-sim`), id);
    }
    assert.ok(doc.querySelector('a[data-preset-link][href="?v1=18&p1=200&v2=15&p2=80#model-prepousteni"]'));
    assert.match(read('sandbox/transfilling.html'), /initTransfillSim\(document\.getElementById\('transfillSim'\)\)/);
    assert.match(read('sandbox/cascade-filling.html'), /initCascadeSim\(document\.getElementById\('cascadeSim'\)\)/);
    assert.deepEqual(readParams('?v1=18&p1=200&v2=x', PREPOUSTENI_PARAMS), { v1: 18, p1: 200, v2: 15, p2: 80 });
    const t = (k, f) => f;

    // přepouštění: lahve ze slidu → 145,5 bar
    let dom = new JSDOM('<div id="h"></div>');
    let host = dom.window.document.getElementById('h');
    // animace vyrovnání doběhne v jednom snímku (komponenta měří čas globálním performance.now)
    globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now() + 5000), 0);
    initTransfillSim(host, { t, i18n: false, lang: 'cs', idPrefix: 'p-', initial: { v1: 18, p1: 200, v2: 15, p2: 80 } });
    assert.equal(host.querySelector('#p-volumeA').value, '18');
    assert.equal(host.querySelector('#p-pressureBDisplay').textContent, '80\u00a0bar');
    host.querySelector('#p-openValvesBtn').click();
    await new Promise(r => setTimeout(r, 20));
    assert.equal(host.querySelector('#p-finalPressure').textContent, '145,5\u00a0bar');

    // kaskáda z příkladu: postupně 52 → 123 → 179 bar
    dom = new JSDOM('<div id="h"></div>');
    host = dom.window.document.getElementById('h');
    initCascadeSim(host, { t, i18n: false, lang: 'cs', idPrefix: 'k-', urlSync: false, ...KASKADA_PRIKLAD });
    assert.match(host.querySelector('#k-cascadeBankTitle').textContent, /3\u00a0×\u00a040\u00a0l/);
    const valves = () => [...host.querySelectorAll('.valve-switch')];
    const target = () => host.querySelectorAll('#k-targetCylinders .cylinder-unit')[0].textContent.replace(/\s+/g, ' ');
    const step = async (i) => { valves()[i].click(); await new Promise(r => setTimeout(r, 30)); };
    await step(3); // ventil lahve
    await step(0); assert.match(target(), /51,8 bar/); await step(0);
    await step(1); assert.match(target(), /123,2 bar/); await step(1);
    await step(2); assert.match(target(), /179,1 bar/);
    delete globalThis.requestAnimationFrame;
});
