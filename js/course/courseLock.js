/**
 * Zámek kurzu na webu. Publikované `p1/*.html` a `p2/*.html` obsahují jen šifrovaný obsah (šifruje
 * `scripts/course-encrypt.mjs` při sestavení). Každý kurz má vlastní klíč a vydává ho evidence studentů
 * (student-evidence) jen tomu, kdo je v ní zapsaný v kurzu dané úrovně (P1 → `p1`, P2 → `p2`), nebo
 * instruktorovi. Evidence klíč pošle zpátky v kotvě adresy (`#klic=…`), takže ho nevidí žádný server;
 * prohlížeč si ho zapamatuje a kotvu hned smaže.
 * Ze zdroje (`python3 -m http.server`) stránky běží čitelně a tenhle zámek se nespouští.
 *
 * Soubor načítá prohlížeč i Node (sestavení), proto žádné importy a nic na úrovni modulu bez `document`.
 */

/** Sestavení v `_site` přepíše na `true`. Řídí jen to, jestli je kurz vidět v menu a na úvodní stránce. */
export const COURSE_ENCRYPTED = false;

/** Kurzy se zámkem; jméno je složka webu i parametr pro evidenci. */
export const COURSES = ['p1', 'p2'];

/** Evidence studentů, která klíče vydává (`GET /api/kurz/<kurz>?stranka=<soubor>`). */
export const EVIDENCE_ORIGIN = 'https://student-evidence.matej-hron.workers.dev';

/** Kotva, ve které evidence vrací klíč, a ta, kterou hlásí „nejsi v kurzu“. */
const KEY_HASH = '#klic=';
const DENIED_HASH = '#bez-pristupu';

/** Starý společný klíč z doby jednoho kódu pro oba kurzy: už nic neodemkne. */
const LEGACY_KEY_STORAGE = 'deco-theory-p1-course-key';
const keyStorage = course => `deco-theory-course-key-${course}`;

/** @param {Uint8Array} bytes @returns {string} */
export function toBase64(bytes) {
    let binary = '';
    for (const b of bytes) binary += String.fromCharCode(b);
    return btoa(binary);
}

/** @param {string} text base64 i base64url, s doplněním i bez @returns {Uint8Array} */
export function fromBase64(text) {
    const plain = text.replace(/-/g, '+').replace(/_/g, '/');
    return Uint8Array.from(atob(plain + '='.repeat((4 - plain.length % 4) % 4)), c => c.charCodeAt(0));
}

/**
 * Klíč kurzu z tajemství sdíleného s evidencí: HMAC-SHA-256(tajemství, `decotheory-course:<kurz>`).
 * Evidence ho počítá stejně (`src/domain/course/siteCourse.ts`).
 * @param {string} secret COURSE_KEY_SECRET
 * @param {string} course `p1` nebo `p2`
 * @returns {Promise<Uint8Array>} 256 bitů pro AES-GCM
 */
export async function deriveCourseKey(secret, course) {
    if (!COURSES.includes(course)) throw new Error(`unknown course ${course}`);
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`decotheory-course:${course}`)));
}

/**
 * @param {{iv: string, data: string}} cipher
 * @param {Uint8Array} rawKey
 * @returns {Promise<{bodyAttrs: [string, string][], main: string, footer: string, module: string}>}
 * @throws když klíč nesedí (AES-GCM obsah zároveň ověřuje)
 */
export async function decryptPage(cipher, rawKey) {
    const key = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(cipher.iv) }, key, fromBase64(cipher.data));
    return JSON.parse(new TextDecoder().decode(plain));
}

/**
 * @param {string} pathname
 * @returns {{course: string, page: string}|null} kurz a soubor stránky (`/p1/` je `index.html`)
 */
export function coursePage(pathname) {
    const m = pathname.match(/\/(p\d+)\/([\w-]+\.html)?$/);
    if (!m || !COURSES.includes(m[1])) return null;
    return { course: m[1], page: m[2] ?? 'index.html' };
}

/** @returns {string} adresa v evidenci, která po přihlášení vrátí na tutéž stránku s klíčem */
export function evidenceUrl(course, page) {
    return `${EVIDENCE_ORIGIN}/api/kurz/${course}?${new URLSearchParams({ stranka: page })}`;
}

/** @returns {string|null} uložený klíč; úložiště může být zablokované */
function readStoredKey(course) {
    try {
        return localStorage.getItem(keyStorage(course));
    } catch {
        return null;
    }
}

function storeKey(course, rawKey) {
    try {
        localStorage.setItem(keyStorage(course), toBase64(rawKey));
        localStorage.removeItem(LEGACY_KEY_STORAGE);
    } catch { /* bez úložiště se student přihlásí znovu na další stránce */ }
}

function forgetKey(course) {
    try {
        localStorage.removeItem(keyStorage(course));
    } catch { /* není co mazat */ }
}

/**
 * Patří kurz do menu a na úvodní stránku? Ze zdroje vždy, na webu až po odemčení.
 * @param {string} [course] bez kurzu: aspoň jeden z nich
 * @param {boolean} [encrypted]
 * @param {(course: string) => string|null} [storedKey]
 * @returns {boolean}
 */
export function courseVisible(course, encrypted = COURSE_ENCRYPTED, storedKey = readStoredKey) {
    if (!encrypted) return true;
    return (course ? [course] : COURSES).some(c => Boolean(storedKey(c)));
}

/** Vloží obsah a teprve pak načte modul stránky: ten počítá s hotovým obsahem. */
async function reveal(page) {
    for (const [name, value] of page.bodyAttrs) document.body.setAttribute(name, value);
    document.querySelector('main').outerHTML = page.main;
    document.querySelector('footer').outerHTML = page.footer;
    document.dispatchEvent(new CustomEvent('courseunlocked'));
    await import(`./${page.module}`);
}

const COURSE_LABEL = { p1: 'P★', p2: 'P★★' };

function showForm(where, message = '') {
    const main = document.querySelector('main');
    main.innerHTML = `<section class="course-section"><div class="course-slide" data-slide-type="content">
        <h1>Kurz</h1>
        <div class="course-core">
            <div class="course-lock-form">
                <p>Stránka je jen pro účastníky kurzu CMAS ${COURSE_LABEL[where.course]} zapsané v evidenci DeepBlue a pro instruktory.</p>
                <p><a class="btn course-step-btn" href="${evidenceUrl(where.course, where.page)}">Přihlásit se v evidenci</a></p>
                <p class="course-lock-error" role="alert"></p>
            </div>
        </div>
    </div></section>`;
    main.querySelector('.course-lock-error').textContent = message;
}

/**
 * Klíč z kotvy (právě se vrátil z evidence), jinak zapamatovaný. Kotvu smaže dřív, než cokoli
 * dalšího: klíč nesmí zůstat v historii ani v záložce.
 */
async function initCourseLock(cipher) {
    const where = coursePage(location.pathname);
    if (!where) return;
    const hash = location.hash;
    if (hash.startsWith(KEY_HASH) || hash === DENIED_HASH) history.replaceState(null, '', location.pathname + location.search);

    if (hash === DENIED_HASH) {
        showForm(where, `Tvůj účet v evidenci nemá kurz ${COURSE_LABEL[where.course]}. Když si myslíš, že by měl, napiš instruktorovi.`);
        return;
    }

    if (hash.startsWith(KEY_HASH)) {
        try {
            const rawKey = fromBase64(decodeURIComponent(hash.slice(KEY_HASH.length)));
            const page = await decryptPage(cipher, rawKey);
            storeKey(where.course, rawKey);
            await reveal(page);
            return;
        } catch {
            showForm(where, 'Odemknout se nepovedlo. Zkus to prosím znovu.');
            return;
        }
    }

    const stored = readStoredKey(where.course);
    if (stored) {
        let page = null;
        try {
            page = await decryptPage(cipher, fromBase64(stored));
        } catch {
            forgetKey(where.course);
        }
        if (page) {
            await reveal(page);
            return;
        }
    }
    showForm(where);
}

const cipherElement = typeof document !== 'undefined' ? document.getElementById('course-cipher') : null;
if (cipherElement) initCourseLock(JSON.parse(cipherElement.textContent));
