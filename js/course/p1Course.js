/**
 * Kurz P1 – Fyzika (CMAS P★, osnova T4): pořadí kapitol a motivační otázky. Jen data,
 * pomocné funkce (číslování, sousední kapitoly…) jsou v `js/course/courses.js`.
 *
 * Kostra kurzu = pořadí kapitol přednášky FyzikaP12_2025 (od jednoduchého ke složitému), osekané
 * podle osnovy P★. Témata P★★ (Dalton, Henry, vidění, slyšení, teplo) jsou v kurzu P2 (`p2Course.js`).
 * Kapitola se stavem 'ready' má stránku `p1/<slug>.html` a odkaz na rozcestníku;
 * 'planned' se jen vypíše na rozcestníku jako „připravujeme“.
 *
 * Otázky ze slidu 6 jsou motivační háčky — neřídí pořadí. `answeredIn` říká, ve které
 * kapitole je student poprvé umí zodpovědět (rozcestník na ni odkáže, i do kurzu P2).
 * Otázky přednášky, na které odpovídá až P2 („Jak hluboko můžu?“…), jsou na rozcestníku P2.
 */

/** @typedef {'ready'|'planned'} ChapterStatus */

/**
 * @typedef {Object} Chapter
 * @property {string} slug    Název souboru bez přípony (`p1/<slug>.html`)
 * @property {string} title   Název kapitoly (česky, jako v přednášce)
 * @property {string} slides  Slidy přednášky, ze kterých kapitola vychází (jen pro dohledání v PowerPointu)
 * @property {'P★'|'P★★'} level
 * @property {ChapterStatus} status
 * @property {number} [courseSlides] Počet slidů kapitoly v kurzu, včetně titulního a „Procvič si“ (bez překryvů
 *   modelů), tj. počet zastávek `collectStops` na stránce. Povinný u hotové kapitoly, hlídá ho test proti HTML.
 * @property {string[]} [topics] Témata kapitoly pod nadpisem titulního slidu (2–4, z nadpisů jejích slidů, malým
 *   písmenem, pokud nejde o jméno). Povinná u hotové kapitoly.
 */

/** Počet slidů rozcestníku `p1/index.html` (titulní slide až Obsah); čísluje se od nich. */
export const P1_INDEX_SLIDES = 6;

/** @type {Chapter[]} */
export const P1_CHAPTERS = [
    { slug: 'hustota', title: 'Hustota a složení vzduchu', slides: '8–9, 38', level: 'P★', status: 'ready', courseSlides: 5,
        topics: ['hustota látek', 'anomálie vody', 'složení vzduchu'] },
    { slug: 'tlak', title: 'Tlak', slides: '10–22', level: 'P★', status: 'ready', courseSlides: 14,
        topics: ['jednotky', 'atmosférický a hydrostatický tlak', 'celkový tlak', 'tlak v plynu'] },
    { slug: 'stlacovani-plynu', title: 'Stlačování plynů', slides: '23–30', level: 'P★', status: 'ready', courseSlides: 11,
        topics: ['Boyle-Mariottův zákon', 'tělní dutiny', 'výpočet spotřeby'] },
    { slug: 'archimeduv-zakon', title: 'Archimédův zákon a kontrola vztlaku', slides: '31–37', level: 'P★', status: 'ready', courseSlides: 10,
        topics: ['Archimédův zákon', 'kontrola vztlaku', 'změna vztlaku během ponoru'] },
];

/**
 * Otázky ze slidu 6 („Fyzika – proč“) a kapitoly, které je zodpoví.
 * @type {{question: string, answeredIn: string[]}[]}
 */
export const P1_QUESTIONS = [
    { question: 'Jak mám naplánovat ponor? Jak rychle dolů, jak zpátky?', answeredIn: ['tlak', 'henry'] },
    { question: 'Jak dlouho mi vydrží vzduch v lahvi?', answeredIn: ['stlacovani-plynu'] },
    { question: 'Jak předcházet nehodám?', answeredIn: ['tlak', 'stlacovani-plynu', 'archimeduv-zakon', 'henry'] },
];

/** Kurz P1 pro `js/course/courses.js`. */
export const P1_COURSE = {
    id: 'p1', title: 'Kurz P1 – Fyzika', short: 'P1 – Fyzika', level: 'P★',
    chapters: P1_CHAPTERS, questions: P1_QUESTIONS, indexSlides: P1_INDEX_SLIDES,
};

