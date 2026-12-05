/**
 * Kurz P2 – Fyzika (CMAS P★★, osnova T1): pořadí kapitol a motivační otázky. Jen data,
 * pomocné funkce jsou v `js/course/courses.js`. Rozdělení P1/P2: `docs/course/p1-p2-rozdeleni.md`.
 *
 * Hotové kapitoly přešly z kurzu P1, nové („planned“) se píšou podle Jahnse (Fyzika pro potápěče, SPČR 2008).
 * Kapitola se stavem 'ready' má stránku `p2/<slug>.html`; 'planned' je na rozcestníku jako „připravujeme“.
 */

/** Počet slidů rozcestníku `p2/index.html` (titulní slide až Obsah); čísluje se od nich. */
export const P2_INDEX_SLIDES = 5;

/** @type {import('./p1Course.js').Chapter[]} */
export const P2_CHAPTERS = [
    { slug: 'stavova-rovnice', title: 'Stavová rovnice plynu', slides: 'nové', level: 'P★★', status: 'ready', courseSlides: 11,
        topics: ['teplota v kelvinech', 'stavová rovnice', 'lahev na slunci', 'zamrzání automatiky'] },
    { slug: 'vypocty-s-plyny', title: 'Výpočty s plyny', slides: 'nové', level: 'P★★', status: 'ready', courseSlides: 7,
        topics: ['přepouštění mezi lahvemi', 'plnění z kaskády', 'vzduch na výstup'] },
    { slug: 'dalton', title: 'Parciální tlak a Daltonův zákon', slides: '39–41 a nové', level: 'P★★', status: 'ready', courseSlides: 8,
        topics: ['Daltonův zákon', 'parciální tlak', 'meze dýchaných plynů', 'nitrox: MOD a EAD'] },
    { slug: 'henry', title: 'Rozpouštění plynů v kapalinách', slides: '42–47 a nové', level: 'P★★', status: 'ready', courseSlides: 12,
        topics: ['Henryho zákon', 'sycení tkání', 'bubliny při výstupu'] },
    { slug: 'videni', title: 'Vidění pod vodou', slides: '48–54 a nové', level: 'P★★', status: 'ready', courseSlides: 10,
        topics: ['barvy pod vodou', 'Snellovo okno', 'lom světla', 'vidění bez masky'] },
    { slug: 'slyseni', title: 'Slyšení pod vodou', slides: '55–56 a nové', level: 'P★★', status: 'ready', courseSlides: 5,
        topics: ['rychlost zvuku ve vodě', 'kostní vedení', 'zvuk z hladiny', 'odkud zvuk přichází'] },
    { slug: 'teplo', title: 'Přenos tepla', slides: '57–60 a nové', level: 'P★★', status: 'ready', courseSlides: 11,
        topics: ['vedení, proudění a záření', 'neoprenový oblek', 'tepelná bilance', 'suchý vzduch'] },
];

/**
 * Otázky ze slidu „Fyzika – proč“ přednášky, na které odpovídá až P2.
 * @type {{question: string, answeredIn: string[]}[]}
 */
export const P2_QUESTIONS = [
    { question: 'Jak hluboko můžu?', answeredIn: ['dalton'] },
    { question: 'Co mám dělat, když chci hloub?', answeredIn: ['dalton'] },
    { question: 'Jak dlouho tam můžu být?', answeredIn: ['henry'] },
];

/** Kurz P2 pro `js/course/courses.js`. */
export const P2_COURSE = {
    id: 'p2', title: 'Kurz P2 – Fyzika', short: 'P2 – Fyzika', level: 'P★★',
    chapters: P2_CHAPTERS, questions: P2_QUESTIONS, indexSlides: P2_INDEX_SLIDES,
};
