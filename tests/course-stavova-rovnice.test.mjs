// Kurz P2 – kapitola Stavová rovnice plynu (nová, osnova T1): stavba slidů, výsledky příkladů přepočtené
// ze stavové rovnice, animace studené a teplé nádoby, procvičování z testu fyziky.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

import { chapterBySlug, chapterNeighbours, courseOfChapter } from '../js/course/courses.js';
import { createParticles } from '../js/course/gasParticles.js';
import { lahevState, lahevReadout, lahevSvg, LAHEV_PARAMS } from '../js/course/lahevModel.js';
import { pressureAfterTemperatureChange } from '../js/physics/gasLaw.js';
import { readParams } from '../js/course/modelParams.js';

const ROOT = new URL('../', import.meta.url);
const read = (rel) => readFileSync(new URL(rel, ROOT), 'utf8');
const doc = new JSDOM(read('p2/stavova-rovnice.html')).window.document;
const slides = [...doc.querySelectorAll('main > section > .course-slide')];
const section = (id) => doc.getElementById(id);
const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();
const K = (t) => t + 273;

test('Stavová rovnice: první kapitola P2, před Výpočty s plyny', () => {
    const c = chapterBySlug('stavova-rovnice');
    assert.equal(c.status, 'ready');
    assert.equal(courseOfChapter('stavova-rovnice').id, 'p2');
    assert.equal(doc.body.dataset.courseChapter, 'stavova-rovnice');
    assert.equal(chapterNeighbours('stavova-rovnice').prev, null);
    assert.equal(chapterNeighbours('stavova-rovnice').next?.slug, 'vypocty-s-plyny');
    assert.equal(slides.length, c.courseSlides);
});

test('Stavová rovnice: titulní slide, šest slidů výkladu a dvě Procvič si; čísla přednášky nemá', () => {
    assert.deepEqual([...doc.querySelectorAll('main > section')].map(s => s.id),
        ['stavova-rovnice', 'opakovani', 'rozcvicka', 'kelviny', 'stavova', 'izochoricky', 'lahev', 'izobaricky', 'adiabaticky', 'procvic-stav', 'procvic']);
    assert.ok(slides.every(s => !s.dataset.slideNumber), 'kapitola v přednášce zatím není');
    assert.equal(text(slides[0].querySelector('h1')), 'Stavová rovnice plynu');
    assert.deepEqual(slides.slice(-2).map(s => s.dataset.slideType), ['practice', 'practice']);
});

test('Stavová rovnice: výsledky příkladů sedí se stavovou rovnicí', () => {
    // Lahev 200 bar při 20 °C: na slunci 50 °C, ve vodě 8 °C.
    assert.equal(Math.round(200 * K(50) / K(20)), 220);
    assert.equal(Math.round(200 * K(8) / K(20)), 192);
    assert.match(text(section('lahev')), /a\) asi 220 bar, b\) asi 192 bar/);
    // Bublina 1 l ze 30 m (4 bar, 8 °C) k hladině (1 bar, 18 °C).
    assert.equal((1 * 4 / 1 * K(18) / K(8)).toFixed(1), '4.1');
    assert.match(text(section('priklad-bublina')), /≈ 4,1 l/);
    // Nádech: 1 l při 7 °C se v plicích (37 °C) roztáhne na 1,1 l.
    assert.equal((K(37) / K(7)).toFixed(1), '1.1');
    assert.match(text(section('izobaricky')), /z 1 l při 7 °C je 1,1 l \(310\/280\)/);
    // Požár: 100 bar při 27 °C → 327 °C dvojnásobek.
    assert.equal(100 * K(327) / K(27), 200);
    // Lahev z plnírny 40 → 10 °C (stejné jako zajímavost v kapitole Tlak).
    assert.equal(Math.round(200 * K(10) / K(40)), 181);
});

test('Stavová rovnice: tabulka dějů se jmény podle testů SPČR (Gay-Lussac = stálý tlak, Charles = stálý objem)', () => {
    const rows = [...section('stavova').querySelectorAll('tbody tr')].map(tr => [...tr.cells].map(text));
    assert.deepEqual(rows.map(r => [r[0], r[1]]), [['izotermický', 'teplota'], ['izochorický', 'objem'], ['izobarický', 'tlak']]);
    assert.match(rows[1][2], /Charles/);
    assert.match(rows[2][2], /Gay-Lussac/);
    assert.match(text(section('adiabaticky')), /stavová rovnice nespočítá/, 'otázka 27: teplotu při stlačení rovnice nepopíše');
});

test('Stavová rovnice: animace dvou nádob, teplá má rychlejší částice', () => {
    const [cold, warm] = section('izochoricky').querySelectorAll('[data-gas-particles]');
    assert.ok(Number(warm.dataset.speed) > Number(cold.dataset.speed));
    assert.equal(cold.dataset.count, warm.dataset.count, 'stejně částic');
    const box = { x: 0, y: 0, width: 254, height: 314 };
    assert.equal(createParticles(box, { count: 20 }).length, 20);
});

test('Stavová rovnice: procvičování z otázek fyziky plynu a odkazy do P1', () => {
    const blocks = [...doc.querySelectorAll('.course-practice')].map(el => [el.dataset.quizSource, el.dataset.questionIds]);
    assert.deepEqual(blocks, [['data/quiz-physics.json', '54,43,62'], ['data/quiz-physics.json', '21,22,24,27'], ['data/quiz-physics.json', '25,26,28']]);
    const quiz = JSON.parse(read('data/quiz-physics.json')).questions;
    for (const id of [21, 22, 24, 25, 26, 27, 28]) assert.equal(quiz.find(q => q.id === id)?.category, 'fyzika-plynu', String(id));
    for (const id of [54, 43, 62]) assert.ok(quiz.find(q => q.id === id), `rozcvička ${id}`);
    for (const href of ['../p1/tlak.html#celkovy', '../p1/stlacovani-plynu.html#spotreba', '../p1/stlacovani-plynu.html#boyle', '../p1/tlak.html#plyn', '../p1/tlak.html#zajimavost-lahev', '../sandbox/gas-law.html']) {
        assert.ok(doc.querySelector(`a[href="${href}"]`), href);
    }
});

test('Stavová rovnice: model lahve na slidu Lahev na slunci, stejný výpočet jako Pískoviště', () => {
    const sec = section('lahev');
    assert.ok(sec.querySelector('.course-slide button.course-thumb[data-open-model="model-lahev"] #nahled-lahev'));
    assert.ok(sec.querySelector('dialog.course-sim #model-lahev #lahev-plot'));
    for (const href of ['?tlak=200&t1=20&t2=50#model-lahev', '?tlak=200&t1=20&t2=8#model-lahev']) {
        assert.ok(sec.querySelector(`a[data-preset-link][href="${href}"]`), href);
    }
    assert.match(read('sandbox/gas-law.html'), /from '\.\.\/js\/physics\/gasLaw\.js'/, 'Pískoviště počítá stejnou funkcí');
    // výsledky příkladu na slidu (asi 220 a 192 bar)
    assert.equal(Math.round(pressureAfterTemperatureChange(200, 20, 50)), 220);
    assert.equal(Math.round(pressureAfterTemperatureChange(200, 20, 8)), 192);
    const sun = lahevReadout(lahevState({ tlak: 200, t1: 20, t2: 50 }));
    assert.equal(sun.main, 'Manometr ukáže 220,5\u00a0bar (+20,5\u00a0bar)');
    assert.match(sun.sub, /pracovním tlakem/);
    assert.match(lahevReadout(lahevState({ tlak: 200, t1: 20, t2: 8 })).sub, /neubylo/);
    assert.deepEqual(readParams('?tlak=999&t1=40&t2=x', LAHEV_PARAMS), { tlak: 300, t1: 40, t2: 50 });
    assert.ok(!lahevSvg(lahevState({ tlak: 200, t1: 20, t2: 50 })).includes('NaN'));
});
