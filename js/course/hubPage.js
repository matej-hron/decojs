/**
 * Rozcestník kurzu (P1 nebo P2 podle složky stránky): kapitoly v pořadí přednášky a motivační otázky.
 * Otázka může odkázat i na kapitolu druhého kurzu (odkaz `../p2/…` se štítkem kurzu).
 * Slidy ukazují jen otázky a názvy kapitol; kapitolu, kde student otázku poprvé umí
 * zodpovědět (zatím často „připravujeme“), řekne až „Více“. Je to jen prezentace —
 * žádný stav per student.
 */

import { activeCourse, chapterBySlug, chapterHref, courseOfChapter } from './courses.js';
import { initExpandAll, renderTitleSlide } from './chapter.js';
import { initSlideNav } from './slideNav.js';
import { registerServiceWorker } from '../swRegister.js';

/**
 * @param {import('./p1Course.js').Chapter} c
 * @param {import('./courses.js').Course} [from] kurz rozcestníku
 * @returns {string} odkaz na hotovou kapitolu, jinak název se štítkem „připravujeme“;
 *   kapitola jiného kurzu nese jeho úroveň („Henry (P★★)“)
 */
export function chapterRef(c, from = activeCourse()) {
    const course = courseOfChapter(c.slug);
    const other = course && course !== from ? ` (${course.level})` : '';
    return c.status === 'ready'
        ? `<a href="${chapterHref(c.slug, from)}">${c.title}</a>${other}`
        : `${c.title}${other} (připravujeme)`;
}

/** Slide 7: jen názvy kapitol; hotové jsou odkazy, ostatní tlumené (vysvětlí řádek pod seznamem). */
export function chaptersHtml(chapters = activeCourse().chapters) {
    return chapters.map(c => c.status === 'ready'
        ? `<li class="is-ready"><a href="${c.slug}.html">${c.title}</a></li>`
        : `<li class="is-planned">${c.title}</li>`
    ).join('');
}

/** „Více“ pod slidem 7: úroveň a slidy každé kapitoly. */
export function chapterDetailsHtml(chapters = activeCourse().chapters) {
    return chapters.map(c => `<li>${c.title}: ${c.level}, ${c.slides === 'nové' ? 'nová kapitola, v přednášce zatím není' : `slidy ${c.slides}`}</li>`).join('');
}

/** Slide 6: jen otázky. */
export function questionsHtml(questions = activeCourse().questions) {
    return questions.map(q => `<li>${q.question}</li>`).join('');
}

/** „Více“ pod slidem 6: kde student otázku poprvé zodpoví. */
export function answersHtml(questions = activeCourse().questions, from = activeCourse()) {
    return questions.map(q => {
        const where = q.answeredIn.map(s => chapterRef(chapterBySlug(s), from)).join(', ');
        return `<li>${q.question}<span class="course-question-where">Odpověď v kapitole: ${where}</span></li>`;
    }).join('');
}

if (typeof document !== 'undefined') {
    registerServiceWorker('../sw.js');
    renderTitleSlide(document.querySelector('main .course-slide[data-slide-type="title"]'), null);
    document.getElementById('course-chapters').innerHTML = chaptersHtml();
    document.getElementById('course-chapter-details').innerHTML = chapterDetailsHtml();
    document.getElementById('course-questions').innerHTML = questionsHtml();
    document.getElementById('course-answers').innerHTML = answersHtml();
    initExpandAll();
    initSlideNav(null)();
}
