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
        '../sandbox/transfilling.html', '../sandbox/cascade-filling.html', '../p1/archimeduv-zakon.html#ubytek-vzduchu']) {
        assert.ok(doc.querySelector(`a[href="${href}"]`), href);
    }
});

test('Výpočty s plyny: model přepouštění na slidu, stejný výpočet jako Pískoviště', async () => {
    const { transfillState, transfillReadout, transfillSvg, PREPOUSTENI_PARAMS } = await import('../js/course/prepousteniModel.js');
    const { readParams } = await import('../js/course/modelParams.js');
    const sec = doc.getElementById('prepousteni');
    assert.ok(sec.querySelector('.course-slide button.course-thumb[data-open-model="model-prepousteni"] #nahled-prepousteni'));
    assert.ok(sec.querySelector('dialog.course-sim #model-prepousteni #prepousteni-plot'));
    assert.ok(sec.querySelector('a[data-preset-link][href="?v1=18&p1=200&v2=15&p2=80#model-prepousteni"]'));
    assert.match(read('sandbox/transfilling.html'), /const calculateFinalPressure = equalizedPressure;/, 'Pískoviště počítá stejnou funkcí');
    const st = transfillState({ v1: 18, p1: 200, v2: 15, p2: 80 });
    assert.equal(Math.round(st.final), 145, 'výsledek příkladu na slidu');
    assert.equal(transfillReadout(st, false).main, 'Zásoby: 3 600 l + 1 200 l = 4 800 l vzduchu na hladině');
    assert.equal(transfillReadout(st, true).main, 'Tlak se vyrovná na 145,5 bar');
    assert.deepEqual(readParams('?v1=50&p1=200&v2=x', PREPOUSTENI_PARAMS), { v1: 20, p1: 200, v2: 15, p2: 80 });
    assert.ok(!transfillSvg(st, { open: true }).includes('NaN'));
});

test('Výpočty s plyny: model kaskády, postupně 179 bar, naráz jen 154 bar jako příklad na slidu', async () => {
    const { initialCascade, fillFrom, canFill, singleFill, cascadeReadout, cascadeSvg } = await import('../js/course/kaskadaModel.js');
    const sec = doc.getElementById('kaskada');
    assert.ok(sec.querySelector('.course-slide button.course-thumb[data-open-model="model-kaskada"] #nahled-kaskada'));
    assert.equal(sec.querySelectorAll('dialog.course-sim #model-kaskada [data-kaskada]').length, 4);
    assert.match(read('sandbox/cascade-filling.html'), /equalizedPressureMany\(\[/, 'Pískoviště počítá stejnou funkcí');
    let s = initialCascade();
    assert.match(cascadeReadout(s).sub, /Kterým začneš/);
    s = fillFrom(s, 0); assert.equal(Math.round(s.bottle), 52);
    s = fillFrom(s, 1); assert.equal(Math.round(s.bottle), 123);
    s = fillFrom(s, 2); assert.equal(Math.round(s.bottle), 179);
    assert.ok([0, 1, 2].every(i => !canFill(s, i)), 'po třech krocích už nic nepřiteče');
    assert.equal(Math.round(singleFill()), 154);
    assert.match(cascadeReadout(s).sub, /naráz by to bylo 154 bar/);
    assert.equal(Math.round(fillFrom(initialCascade(), 2).bottle), 154, 'jen ze 200 bar');
    assert.ok(!cascadeSvg(s, { active: 2 }).includes('NaN'));
});
