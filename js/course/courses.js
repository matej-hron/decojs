/**
 * Kurzy fyziky P1 (CMAS P★) a P2 (CMAS P★★): seznam kurzů a pomocné funkce nad jejich kapitolami
 * (číslování slidů, sousední kapitoly, odkazy mezi kurzy). Data kurzů jsou v `p1Course.js` a `p2Course.js`.
 *
 * Kurz stránky se pozná ze složky v adrese (`/p2/` → P2, jinak P1; v Node bez `location` je to P1).
 * Slug kapitoly je jedinečný napříč kurzy, takže kapitolu lze najít bez udání kurzu.
 */

import { P1_COURSE } from './p1Course.js';
import { P2_COURSE } from './p2Course.js';

export { P1_CHAPTERS, P1_QUESTIONS, P1_INDEX_SLIDES, P1_COURSE } from './p1Course.js';
export { P2_CHAPTERS, P2_QUESTIONS, P2_INDEX_SLIDES, P2_COURSE } from './p2Course.js';

/**
 * @typedef {Object} Course
 * @property {'p1'|'p2'} id složka kurzu
 * @property {string} title
 * @property {string} short krátký název do patičky slidu
 * @property {'P★'|'P★★'} level
 * @property {import('./p1Course.js').Chapter[]} chapters
 * @property {{question: string, answeredIn: string[]}[]} questions
 * @property {number} indexSlides počet slidů rozcestníku
 */

/** @type {Course[]} */
export const COURSES = [P1_COURSE, P2_COURSE];

/**
 * @param {string} path cesta stránky (`location.pathname`)
 * @returns {Course} kurz podle složky v cestě, výchozí P1
 */
export function courseForPath(path) {
    return COURSES.find(c => path.includes(`/${c.id}/`)) ?? P1_COURSE;
}

/** @returns {Course} kurz právě otevřené stránky */
export function activeCourse() {
    return courseForPath(globalThis.location?.pathname ?? '');
}

/**
 * @param {string|null} slug
 * @returns {Course|undefined} kurz, ve kterém kapitola je
 */
export function courseOfChapter(slug) {
    return COURSES.find(c => c.chapters.some(ch => ch.slug === slug));
}

/** Kurz pro kapitolu: ten, kde kapitola je; rozcestník a neznámá kapitola → kurz stránky. */
function courseFor(slug) {
    return (slug !== null && courseOfChapter(slug)) || activeCourse();
}

/**
 * @param {string} slug
 * @returns {import('./p1Course.js').Chapter|undefined} kapitola z kteréhokoli kurzu
 */
export function chapterBySlug(slug) {
    return courseOfChapter(slug)?.chapters.find(c => c.slug === slug);
}

/**
 * Odkaz na kapitolu vůči stránce kurzu `from`: ve stejném kurzu `slug.html`, v jiném `../p2/slug.html`.
 * @param {string} slug
 * @param {Course} [from]
 * @returns {string}
 */
export function chapterHref(slug, from = activeCourse()) {
    const course = courseOfChapter(slug);
    return !course || course === from ? `${slug}.html` : `../${course.id}/${slug}.html`;
}

/**
 * Číslování slidů v patičce: pořadí slidu v celém kurzu (rozcestník, pak hotové kapitoly v pořadí obsahu),
 * včetně titulních slidů a „Procvič si“. Číslo z přednášky (`data-slide-number`) se nezobrazuje.
 * Každý kurz se čísluje zvlášť od 1.
 * @param {string|null} slug kapitola, `null` rozcestník
 * @param {import('./p1Course.js').Chapter[]} [chapters]
 * @param {number} [indexSlides] slidy rozcestníku
 * @returns {{first: number, total: number}|null} číslo prvního slidu stránky a počet slidů kurzu;
 *   `null` pro stránku, která se nečísluje (nehotová nebo neznámá kapitola)
 */
export function courseSlideNumbering(slug, chapters = courseFor(slug).chapters, indexSlides = courseFor(slug).indexSlides) {
    const ready = chapters.filter(c => c.status === 'ready');
    const total = ready.reduce((sum, c) => sum + (c.courseSlides ?? 0), indexSlides);
    if (slug === null) return { first: 1, total };
    const i = ready.findIndex(c => c.slug === slug);
    if (i < 0) return null;
    const first = ready.slice(0, i).reduce((sum, c) => sum + (c.courseSlides ?? 0), indexSlides + 1);
    return { first, total };
}

/**
 * Sousední kapitoly v pořadí kurzu (jen hotové — na nehotovou se nedá přejít, do jiného kurzu se nepřechází).
 * @param {string} slug
 * @returns {{prev: import('./p1Course.js').Chapter|null, next: import('./p1Course.js').Chapter|null}}
 */
export function chapterNeighbours(slug) {
    const ready = (courseOfChapter(slug)?.chapters ?? []).filter(c => c.status === 'ready');
    const i = ready.findIndex(c => c.slug === slug);
    if (i < 0) return { prev: null, next: null };
    return { prev: ready[i - 1] || null, next: ready[i + 1] || null };
}

/**
 * České číslovky: 1 kapitola, 2–4 kapitoly, 5 a víc kapitol.
 * @param {number} n
 * @param {[string, string, string]} forms
 */
function czCount(n, [one, few, many]) {
    return `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;
}

/**
 * Drobný řádek nad nadpisem titulního slidu: v kapitole „Kapitola 2 z 4“, na rozcestníku „4 kapitoly · 46 slidů“.
 * Počty se počítají z dat kurzu, nic natvrdo.
 * @param {string|null} slug kapitola, `null` rozcestník
 * @param {import('./p1Course.js').Chapter[]} [chapters]
 * @param {number} [indexSlides]
 * @returns {string} prázdný pro neznámou kapitolu
 */
export function titleKicker(slug, chapters = courseFor(slug).chapters, indexSlides = courseFor(slug).indexSlides) {
    if (slug === null) {
        const { total } = courseSlideNumbering(null, chapters, indexSlides);
        return `${czCount(chapters.length, ['kapitola', 'kapitoly', 'kapitol'])} · ${czCount(total, ['slide', 'slidy', 'slidů'])}`;
    }
    const i = chapters.findIndex(c => c.slug === slug);
    return i < 0 ? '' : `Kapitola ${i + 1} z ${chapters.length}`;
}
