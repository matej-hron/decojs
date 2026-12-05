import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
    COURSE_ENCRYPTED, EVIDENCE_ORIGIN, coursePage, courseVisible, decryptPage, deriveCourseKey, evidenceUrl, fromBase64, toBase64,
} from '../js/course/courseLock.js';
import { encryptCoursePage, encryptPayload, requireCourseSecret } from '../scripts/course-encrypt.mjs';
import { registerServiceWorker } from '../js/swRegister.js';

const ROOT = new URL('..', import.meta.url).pathname;
const SECRET_VALUE = 'jen-pro-test-tajemstvi-aspon-32-znaku';
const key = (course) => deriveCourseKey(SECRET_VALUE, course);
const source = (page) => readFileSync(join(ROOT, page), 'utf8');
const cipherOf = (html) => JSON.parse(html.match(/<script type="application\/json" id="course-cipher">(.*?)<\/script>/)[1]);

/** Věty ze slidů a výkladu, které bez kódu nesmí být vidět. */
const SECRET = {
    'p1/hustota.html': ['„Těžká“ voda vlivem gravitace klesá dolů', 'Led je lehčí než voda, plave na hladině', 'Proč při sestupu v&nbsp;létě najednou ucítíš chlad?', 'Modelový lom, ne měření'],
    'p1/index.html': ['Fyzika – plán', 'Deco for Divers', 'Základy potápěčské fyziky', 'Přednáška fyziky pro kurz'],
    'p1/stlacovani-plynu.html': ['V&nbsp;potápěčském zvonu je na hladině', 'Nikdy nezadržujte dech', 'Pan Eustach', 'Stanovte jeho hladinovou spotřebu'],
    'p1/zdroje.html': ['Peter Southwood (Pbsouthwood)', 'Anatomy of the Human Ear blank.svg', 'Charles Turner (mezzotinta, 1834)'],
    'p1/archimeduv-zakon.html': ['Neoprenový oblek o&nbsp;hmotnosti', 'Nikdy nic nevynášíme', 'vypuštěným BCD a&nbsp;téměř prázdnou lahví', 'vynést partnera v&nbsp;nesnázích'],
};

const runBuild = (out, code) => {
    const env = { ...process.env };
    delete env.COURSE_KEY_SECRET;
    if (code !== undefined) env.COURSE_KEY_SECRET = code;
    return spawnSync(process.execPath, ['scripts/build-pages.mjs', out], { cwd: ROOT, env, encoding: 'utf8' });
};

describe('šifra kurzu', () => {
    it('tam a zpět s klíčem kurzu', async () => {
        const cipher = await encryptPayload({ main: 'Příliš žluťoučký' }, await key('p1'));
        assert.deepEqual(await decryptPage(cipher, await key('p1')), { main: 'Příliš žluťoučký' });
    });

    it('klíč P1 neodemkne P2 a jiné tajemství nic', async () => {
        const cipher = await encryptPayload({ main: 'x' }, await key('p2'));
        await assert.rejects(decryptPage(cipher, await key('p1')));
        await assert.rejects(decryptPage(cipher, await deriveCourseKey('jine-tajemstvi-taky-aspon-32-znaku', 'p2')));
    });

    it('klíč je HMAC-SHA-256 stejně jako v evidenci (pevný vektor)', async () => {
        // Tentýž vektor kontroluje student-evidence: src/domain/course/__tests__/siteCourse.test.ts
        assert.equal(toBase64(await deriveCourseKey('test-secret-for-both-repositories!', 'p1')),
            'Fzas9jE2tdfH6tt8SnYtrjFe55RyTEXnzmJUvh/5UeQ=');
        assert.equal((await key('p2')).length, 32);
        await assert.rejects(deriveCourseKey(SECRET_VALUE, 'p3'));
    });

    it('klíč z kotvy přijde v base64url', async () => {
        const raw = await key('p1');
        const url = toBase64(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        assert.deepEqual(fromBase64(url), raw);
    });

    it('každé zašifrování má jiné IV', async () => {
        const k = await key('p1');
        const [a, b] = await Promise.all([encryptPayload({}, k), encryptPayload({}, k)]);
        assert.notEqual(a.iv, b.iv);
    });

    it('prázdné nebo krátké tajemství se nepřijme', () => {
        for (const code of [undefined, '', '   ']) assert.throws(() => requireCourseSecret(code), /COURSE_KEY_SECRET/);
        assert.throws(() => requireCourseSecret('kratke'), /32/);
    });

    it('stránka kurzu z adresy a odkaz do evidence', () => {
        assert.deepEqual(coursePage('/p1/'), { course: 'p1', page: 'index.html' });
        assert.deepEqual(coursePage('/p2/vypocty-s-plyny.html'), { course: 'p2', page: 'vypocty-s-plyny.html' });
        assert.equal(coursePage('/p3/index.html'), null);
        assert.equal(coursePage('/pressure.html'), null);
        assert.equal(evidenceUrl('p2', 'dalton.html'), `${EVIDENCE_ORIGIN}/api/kurz/p2?stranka=dalton.html`);
    });
});

describe('stránka kurzu', () => {
    for (const page of Object.keys(SECRET)) {
        it(`${page} má ve zdroji noindex a věty z kontroly`, () => {
            assert.match(source(page), /<meta name="robots" content="noindex">/);
            for (const text of SECRET[page]) assert.ok(source(page).includes(text), text);
        });
    }

    it('stránku bez noindex nebo bez známé stavby šifrování odmítne', async () => {
        const k = await key('p1');
        await assert.rejects(encryptCoursePage(source('p1/index.html').replace(/<meta name="robots"[^>]*>/, ''), k), /noindex/);
        await assert.rejects(encryptCoursePage('<main>text</main>', k));
    });

    it('zdroj zůstává čitelný a kurz je v něm v menu; na webu až po odemčení', () => {
        assert.equal(COURSE_ENCRYPTED, false);
        const only = (course) => (c) => (c === course ? 'klic' : null);
        assert.equal(courseVisible(undefined, false, only(null)), true);
        assert.equal(courseVisible(undefined, true, only(null)), false);
        assert.equal(courseVisible(undefined, true, only('p2')), true);
        assert.equal(courseVisible('p1', true, only('p2')), false);
        assert.equal(courseVisible('p2', true, only('p2')), true);
    });

    it('úvodní stránka má kartu kurzu ve výchozím stavu skrytou', () => {
        assert.match(source('index.html'), /<div class="topic-card available" data-course-card="p1" hidden>/);
        assert.match(source('index.html'), /<div class="topic-card available" data-course-card="p2" hidden>/);
    });

    it('zámek je v STATIC_ASSETS', () => {
        assert.match(source('sw.js'), /'\.\/js\/course\/courseLock\.js'/);
    });

    it('workflow: Pages bere tajemství ze secretu, CI má jen testovací hodnotu', () => {
        assert.match(source('.github/workflows/pages.yml'), /COURSE_KEY_SECRET: \$\{\{ secrets\.COURSE_KEY_SECRET \}\}/);
        assert.match(source('.github/workflows/ci.yml'), /COURSE_KEY_SECRET: ci-test-value/);
    });
});

describe('service worker po odemčení', () => {
    const run = (readyState) => {
        const registered = [];
        const waiting = [];
        const saved = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
        Object.defineProperty(globalThis, 'navigator', {
            configurable: true,
            value: { serviceWorker: { register: async (url) => { registered.push(url); } } },
        });
        globalThis.document = { readyState };
        globalThis.window = { addEventListener: (name, fn) => waiting.push([name, fn]) };
        try {
            registerServiceWorker('../sw.js');
            return { registered, waiting };
        } finally {
            Object.defineProperty(globalThis, 'navigator', saved);
            delete globalThis.document;
            delete globalThis.window;
        }
    };

    it('modul načtený až po události load se zaregistruje hned', () => {
        assert.deepEqual(run('complete'), { registered: ['../sw.js'], waiting: [] });
    });

    it('během načítání stránky čeká na load', () => {
        const { registered, waiting } = run('interactive');
        assert.deepEqual(registered, []);
        assert.deepEqual(waiting.map(w => w[0]), ['load']);
    });
});

describe('sestavení', () => {
    const dir = mkdtempSync(join(tmpdir(), 'course-lock-'));
    const out = join(dir, 'site');
    let built;

    before(() => { built = runBuild(out, SECRET_VALUE); });
    after(() => rmSync(dir, { recursive: true, force: true }));

    it('bez COURSE_KEY_SECRET selže a nic nepublikuje', () => {
        for (const code of [undefined, '']) {
            const failed = join(dir, 'failed');
            const r = runBuild(failed, code);
            assert.equal(r.status, 1);
            assert.match(r.stderr, /COURSE_KEY_SECRET/);
            assert.equal(existsSync(failed), false);
        }
    });

    it('s tajemstvím projde', () => {
        assert.equal(built.status, 0, built.stderr);
        assert.ok(!built.stdout.includes(SECRET_VALUE), 'tajemství se nevypisuje');
    });

    for (const page of Object.keys(SECRET)) {
        it(`${page}: věty ze slidů a výkladu ani kód v něm nejsou, noindex ano`, () => {
            const html = readFileSync(join(out, page), 'utf8');
            for (const text of [...SECRET[page], SECRET_VALUE]) assert.ok(!html.includes(text), text);
            assert.ok(!/course-slide|data-slide-number|<section/.test(html), 'žádná kostra slidů');
            assert.match(html, /<meta name="robots" content="noindex">/);
            assert.ok(!html.includes('<meta name="description"'));
        });

        it(`${page}: klíč kurzu obsah vrátí, klíč druhého kurzu ne`, async () => {
            const cipher = cipherOf(readFileSync(join(out, page), 'utf8'));
            const course = page.split('/')[0];
            const decrypted = await decryptPage(cipher, await key(course));
            for (const text of SECRET[page].slice(0, 3)) assert.ok(decrypted.main.includes(text), text);
            assert.match(decrypted.module, /Page\.js$/);
            assert.ok(existsSync(join(out, 'js/course', decrypted.module)));
            await assert.rejects(decryptPage(cipher, await key(course === 'p1' ? 'p2' : 'p1')));
        });
    }

    it('každá stránka má vlastní IV a kapitola si nese body atributy', async () => {
        const cipher = (p) => cipherOf(readFileSync(join(out, p), 'utf8'));
        const [hub, chapter, boyle] = ['p1/index.html', 'p1/hustota.html', 'p1/stlacovani-plynu.html'].map(cipher);
        assert.equal(new Set([hub.iv, chapter.iv, boyle.iv]).size, 3);
        const k = await key('p1');
        assert.deepEqual((await decryptPage(chapter, k)).bodyAttrs, [['data-course-chapter', 'hustota']]);
        assert.deepEqual((await decryptPage(boyle, k)).bodyAttrs, [['data-course-chapter', 'stlacovani-plynu']]);
    });

    it('příznak zámku je přepnutý jen ve výstupu', () => {
        assert.match(readFileSync(join(out, 'js/course/courseLock.js'), 'utf8'), /export const COURSE_ENCRYPTED = true;/);
    });

    it('pojmy kurzu zůstávají veřejné', () => {
        assert.equal(readFileSync(join(out, 'concepts/cs/lake-stratification.html'), 'utf8'), source('concepts/cs/lake-stratification.html'));
    });
});
