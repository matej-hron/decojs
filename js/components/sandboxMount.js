/**
 * Vložení modelu z Pískoviště do kořenového prvku: jedna definice značek pro stránku Pískoviště
 * i pro překryv v kurzu (stejně jako `renderTissueSimMarkup`).
 *
 * - Pískoviště (`i18n: true`): prvky si nechají `data-i18n`, přeloží je `initI18n` a přepnutí jazyka.
 * - Kurz (`i18n: false`): texty se hned přeloží pevným překladačem (např. `createTranslator('cs')`)
 *   a `data-i18n` se odstraní, aby je jazyk webu nepřepsal.
 * - `idPrefix`: v kurzu může být na jedné stránce víc modelů; id dostanou předponu a `label[for]` s nimi.
 */

/**
 * @param {HTMLElement} root
 * @param {string} html značky modelu
 * @param {{t: (key: string, fallback?: string) => string, i18n?: boolean, idPrefix?: string}} options
 * @returns {(id: string) => HTMLElement|null} vyhledání prvku podle původního id uvnitř modelu
 */
export function mountSandboxMarkup(root, html, { t, i18n = true, idPrefix = '' }) {
    root.innerHTML = html;
    if (!i18n) {
        root.querySelectorAll('[data-i18n]').forEach((el) => {
            const value = t(el.getAttribute('data-i18n'), undefined);
            if (value !== undefined && value !== '') el.innerHTML = value;
            el.removeAttribute('data-i18n');
        });
    }
    if (idPrefix) {
        root.querySelectorAll('[id]').forEach((el) => { el.id = idPrefix + el.id; });
        root.querySelectorAll('label[for]').forEach((el) => { el.htmlFor = idPrefix + el.htmlFor; });
    }
    return (id) => root.querySelector(`#${idPrefix}${id}`);
}
