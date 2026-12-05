# Šablona slidů kurzu P1

Každá zastávka kurzu je slide jednoho z **typů** níže. Nová kapitola (Tlak, Stlačování plynů, Archimedes, … až po
slide 60 přednášky) se píše jen skládáním těchto typů: **žádné vlastní třídy ani rozměry pro jednotlivý slide.**
Typy a jejich vzhled si prohlédneš ve vzorníku `docs/course/vzornik-slidu.html`. `docs/` se nepublikuje, vzorník proto
otevři z lokálního serveru, například `python3 -m http.server 5591` v kořeni repa a pak
`http://127.0.0.1:5591/docs/course/vzornik-slidu.html`.

Rozložení odpovídá originálu přednášky (`resources/FyzikaP12_2025.pdf`, slidy 1 a 2) a pevné scéně z P6
(spec `docs/superpowers/specs/2026-11-02-p1-lecture-port-design.md` §7).

## 1. Pravidla

- **Jedno místo pro rozměry:** polohy a velikosti jsou jen proměnné scény v `:root` v `css/course.css` (tabulka v §2).
  Typy je používají, slide sám žádné číslo nemá. Kontrolu drží test `tests/course-p1.test.mjs` (žádné `class` ani
  `style` na slidu, typ z povoleného seznamu).
- **Kostra zastávky:** `<section id="…" class="course-section">`, v ní `<div class="course-slide" data-slide-type="…">`,
  první potomek je nadpis (`h1` na prvním slidu kapitoly, jinak `h2`), za ním tělo `<div class="course-core">`.
  Pod slidem může být jedno `<details class="course-more">` (Více).
- **Číslo slidu v patičce je pořadí v kurzu** („12 / 74“): všechny slidy za sebou, rozcestník a pak hotové kapitoly
  v pořadí obsahu, včetně titulních slidů a Procvič si. Překryvy modelů se nečíslují (nejsou to zastávky). Patičku
  doplní `js/course/slideNav.js` sám podle `courseSlideNumbering` v `js/course/courses.js` (každý kurz zvlášť); celkový počet se sečte
  z dat kurzu, nikde není natvrdo.
- **Počet slidů kapitoly je v datech kurzu:** `courseSlides` u každé hotové kapitoly v `P1_CHAPTERS` (rozcestník
  `P1_INDEX_SLIDES`). Přidáš nebo ubereš slide, uprav číslo; nová kapitola ho dostane, když přejde na `ready`.
  Test v `tests/course-slide-nav.test.mjs` ho porovná se stránkou. Data jsou nutná, protože stránka zná jen svoje
  slidy (a na webu jsou ostatní kapitoly šifrované).
- **Číslo slidu z přednášky zůstává skryté:** `data-slide-number="12"` slouží k dohledání slidu v PowerPointu,
  nezobrazuje se. Titulní slide a Procvič si ho nemají.
- **V textech se na slidy neodkazuje číslem,** ale názvem s proklikem na kotvu: „(viz <a href="#ubytek-vzduchu">Úbytek
  vzduchu</a>)“, v jiné kapitole `tlak.html#plyn`. Název je krátké jméno slidu podle jeho nadpisu nebo zvýrazněného
  podnadpisu. Platí pro `p1/*.html` i `concepts/cs/*.html`, včetně popisků v obrázcích a `aria-label`; komentáře
  v HTML čísla přednášky mít smí. Hlídá to test.
- **Na obsah kurzu se dá jít vždycky** (`index.html#kapitoly`):
  - v patičce každého slidu je vlevo odkaz „☰ Obsah“ (orámovaný jako ‹ ›), kromě slidu Obsah samotného; na telefonu
    zbude jen ☰ s `aria-label="Obsah kurzu"`, patička se nezalomí;
  - v hlavičce překryvu modelu je „☰ Obsah“ před „Celá obrazovka“ (doplní ho `js/course/modelOverlay.js`, stránka
    ho v HTML nemá); na celé obrazovce se schová jako ostatní tlačítka hlavičky;
  - **klávesa O** (bez Ctrl, Alt a Cmd) odkudkoli v kurzu, i z překryvu a celé obrazovky; na rozcestníku skočí na
    slide Obsah. Nekoliduje se šipkami, mezerníkem ani Esc v simulátorech; v textovém poli se O normálně píše;
  - stránka Použité materiály (`zdroje.html`) má nahoře „← Obsah kurzu P1 – Fyzika“ a klávesu O taky.
- **Stejné místo na všech zastávkách (desktop):** stejný rámeček, nadpis v 10 % výšky slidu, začátek těla v 28 %,
  okraje textu kolem 8 % šířky. Titulní slide má vlastní pevnou polohu (nadpis ve spodní třetině).
  Po skoku na zastávku není vidět další slide.
- **Žádné přetečení:** tělo se musí vejít na 1280×720 až 1920×1080. Když se nevejde, použij variantu
  `data-slide-fit="compact"` (§4). Polohu nadpisu ani těla nikdy neměň. Kdyby nestačila ani ona, slide rozděl na dva.
- **Telefon (do 768 px):** normální tok bez pevné výšky, kompaktní varianta tam písmo nezmenšuje.
- **Model** je simulátor v `<dialog class="course-sim">` a otevírá se z náhledu na slidu typu `models`. Simulátor má
  vlastní kompaktní hlavičku (`.chart-header`), protože graf potřebuje výšku. Není to zastávka a typ nemá.
- **Text slidu** se přepisuje přesně podle přednášky. Výklad navíc patří do Více.
- **Jednopísmenná slova:** za předložkami a spojkami k, s, v, z, o, u, a, i (i velkými) stojí `&nbsp;`, aby
  nezůstaly samy na konci řádku: `v&nbsp;hloubce`, `a&nbsp;proto`, `S&nbsp;hloubkou`. Platí pro text prvků
  (odstavce, odrážky, popisky, `figcaption`, `summary`, SVG `<text>`), ne pro atributy, komentáře, `<script>`,
  `<style>` a proměnné v `<var>`. Když ve zdrojovém HTML připadne mezera na konec řádku, slovo se přesune na
  začátek dalšího (`v&nbsp;hloubce` zůstane pohromadě). Na `p1/` a `concepts/cs/` to hlídá `tests/course-nbsp.test.mjs`.

## 2. Proměnné scény (`css/course.css`, `:root`)

| Proměnná | Desktop | Telefon | Co řídí |
|---|---|---|---|
| `--course-slide-height` | výška okna − hlavička − řádek Více | (nepoužije se) | výška rámečku |
| `--course-slide-pad` | `clamp(1rem, 7.5vw, 8.2rem)`, kolem 8 % šířky | `clamp(1rem, 4vw, 4rem)` | levý a pravý okraj textu |
| `--course-slide-title-top` | 10 % výšky slidu | `--space-3` | horní hrana nadpisu |
| `--course-slide-body-top` | 28 % výšky slidu | výška hlavičky | začátek těla |
| `--course-slide-title` | `clamp(1.6rem, min(3.4vw, 6.5vh), 3.4rem)` | stejné | písmo nadpisu |
| `--course-slide-text` | `clamp(1.15rem, min(2.3vw, 4.1vh), 2.6rem)` | stejné | písmo těla |
| `--course-slide-text-compact` | 0,8 × písmo těla | písmo těla | varianta `compact` |
| `--course-quote-scale` | 0,75 | 0,9 | písmo výstřižku vůči tělu |
| `--course-title-slide-title` | 1,35 × písmo nadpisu | stejné | nadpis titulního slidu |
| `--course-title-slide-top` | 67 % výšky slidu (začátek spodní třetiny) | (nepoužije se) | horní hrana nadpisu titulního slidu |
| `--course-practice-text` | `clamp(0.9rem, 2.05vh, 1.4rem)` | stejné | písmo Procvič si |
| `--course-model-ui` | `clamp(0.95rem, 1.7vh, 1.25rem)`, na 1920×1080 kolem 18 px | stejné | přepínače, popisky a poznámka `.course-simplification` v simulátorech |

Barvy stylu Hladina jsou proměnné `--slide-*` na `.course-page` (výstřižek citace: `--slide-card-bg`, `--slide-card-fg`).

## 3. Typy

### `title`: titulní slide

Velký nadpis ve spodní třetině, bez odstavce. Úvodní text patří do Více.
Má ho kurz (`p1/index.html`) a každá kapitola jako první zastávku (T29). V přednášce je titulní slide jen u Tlaku
(slide 10), proto `data-slide-number` nese jen ten. Kotva sekce je slug kapitoly, nadpis je název kapitoly
z `P1_CHAPTERS` a pod ním ve Více úvod kapitoly (`course-chapter-intro`, u kapitol P★★ i věta o osnově).

Pozadí (jen tenhle typ): světlo od hladiny, tedy tlumená síť odlesků a paprsky mizející do 60 % výšky, a sloupec
bublin vpravo (`--slide-title-caustics`, `--slide-title-rays`, `--slide-title-bubbles`). Ve spodní třetině
s nadpisem nic není. Statické, bez animace. Bubliny jen od 769 px, na telefonu by do nich narazil dlouhý nadpis.

V HTML je jen nadpis (kurz navíc podnadpis a autora). Zbytek doplní `renderTitleSlide` (`js/course/chapter.js`)
z dat kurzu, nic se nepíše ručně:
- `.course-slide-kicker` nad nadpisem drobně „Kapitola 2 z 9“, na kurzu „9 kapitol · 81 slidů“ (`titleKicker`
  v `p1Course.js` a `p2Course.js`, počty se počítají). Normální písmo, ne verzálky. V HTML je za nadpisem, takže ho čtečka přečte
  až po něm; nad nadpis ho dá CSS (na projektoru absolutně, nadpis se neposune).
- `.course-slide-topics` pod nadpisem témata kapitoly (`topics` u kapitoly v `P1_CHAPTERS`, 2–4) oddělená „·“.

```html
<!-- kapitola -->
<section id="hustota" class="course-section">
    <div class="course-slide" data-slide-type="title">
        <h1>Hustota</h1>
    </div>
    <details class="course-more">
        <summary>Více <span class="course-summary-hint">o&nbsp;kapitole</span></summary>
        <div class="course-more-body"><div class="course-chapter-intro">…</div></div>
    </details>
</section>

<!-- kurz: podnadpis a autor vpravo dole (na telefonu pod nadpisem) -->
<section class="course-section">
    <div class="course-slide" data-slide-type="title">
        <h1>Kurz P1 – Fyzika</h1>
        <p class="course-slide-sub">P★</p>
        <div class="course-slide-byline">
            <p class="course-slide-author">Matej Hron</p>
            <p class="course-slide-org">Svaz potápěčů České republiky</p>
        </div>
    </div>
    …
</section>
```

Novou kapitolu doplň do `P1_CHAPTERS` i s `topics` a `courseSlides` (titulní slide se počítá). Všechny podoby
ukazuje `docs/course/vzornik-titulni.html`.

### `content`: obsahový slide

Nadpis a text nebo odrážky (slidy 2, 5, 6, 7, 8). Tělo ve dvou sloupcích (například text a tabulka, slide 8)
zajistí `course-core-cols` na těle: každý sloupec je jeden `<div>`, od 900 px šířky leží vedle sebe.

```html
<section id="plan" class="course-section">
    <div class="course-slide" data-slide-number="2" data-slide-type="content">
        <h2>Fyzika – plán</h2>
        <div class="course-core">
            <ul>
                <li>Fyzika, teorie (dnes)</li>
                <li>Fyziologie</li>
            </ul>
        </div>
    </div>
</section>
```

```html
<div class="course-slide" data-slide-number="8" data-slide-type="content" data-slide-fit="compact">
    <h1>Hustota</h1>
    <div class="course-core course-core-cols">
        <div><p>…</p></div>
        <div><table class="course-table">…</table></div>
    </div>
</div>
```

Části těla, které typ zná: `.course-highlight` (zvýraznění jako v přednášce), `.course-formula` (vzorec na řádku),
`.course-unit`, `.course-table` (tabulka, čísla ve sloupci `class="num"`), `.course-note` (drobná poznámka).
Řetěz rovností (slide 32) je `<div class="course-formula course-formula-chain">`: v každém řádku tři `<span>` (levá strana,
„=“, pravá strana), pokračovací řádek má levou stranu prázdnou, takže „=“ jsou pod sebou. Hlavní sdělení uprostřed řetězu
je `<p class="course-formula-chain-key"><span class="course-highlight">…</span></p>` přes celou šířku.
Kolem každé rovnosti delší pravé strany `<span class="course-eq">`, aby ji telefon zalomil jen mezi rovnostmi.
Zlomek jako v přednášce (T28, slidy Tlak v plynu): `<span class="course-frac"><span>čitatel</span><span
class="course-frac-slash">/</span><span>jmenovatel</span></span>` uvnitř `.course-formula`. Čitatel stojí nad čarou,
jmenovatel pod ní, čára je ve výšce „=“. Lomítko je skryté, čtečka a kopírování dostanou „nRT/V“. Bez LaTeXu a bez obrázku.
Implikace „příčina ⇒ důsledek“ (T28) jsou `<ul class="course-implications">`: v každém `<li>` dva `<span>`, příčina
a `<span class="course-highlight">⇒ důsledek</span>`. Důsledky stojí ve sloupci pod sebou, užší sloupec příčin se na
telefonu zalomí a důsledek se šipkou zůstane vedle něj. Odrážky nemá, strukturu nese šipka.
Část `.course-warning` je varování jako „Nikdy nezadržujte dech!“ (slide 26): malá ilustrace ve stylu kurzu (výstražná
značka `warn-sign` a `warn-mark` a potápěč, který při výstupu dýchá, výška 15 % slidu) a vedle ní `<p class="course-alert">`
(na telefonu pod ní). Smí být pod textem kteréhokoli typu, slide 26 ji má
pod řadou textu a náhledu modelu, slide 34 pod postupem příkladu (delší text stojí vedle značky, ilustrace je kotva). `.course-alert` funguje i na jednom slově v textu (červené „2×“ ve slidu 26).

### `quote`: citace

Převzatý dokument (osnova SPČR na slidech 3 a 4) jako světlý výstřižek s tmavým textem a se zdrojem pod kartou.
Text citace se nemění, ani pravopisné varianty originálu. Žádné uvozovky ani jiné dekorace.
Ve variantě `compact` jde seznam od 900 px šířky do dvou sloupců.

```html
<div class="course-slide" data-slide-number="3" data-slide-type="quote" data-slide-fit="compact">
    <h2>Fyzika – osnova výcviku</h2>
    <div class="course-core">
        <figure class="course-quote">
            <blockquote>
                <p class="course-quote-head"><strong>P★: T4 Základy potápěčské fyziky</strong> <span>(2&nbsp;×&nbsp;45&nbsp;min)</span></p>
                <ul>
                    <li>…</li>
                </ul>
            </blockquote>
            <figcaption>Citace z osnovy výcviku SPČR (CMAS), kurz P★</figcaption>
        </figure>
    </div>
</div>
```

`.course-quote-head` je řádek hlavičky citovaného dokumentu: název vlevo, rozsah vpravo. Bez něj citace funguje taky.

### `models`: slide s náhledy modelů

Nadpis a řady text + náhled. Klik na náhled otevře simulátor v překryvu přesně v rámečku slidu (slide 9).
Řada `course-row-flip` dává náhled doleva. Náhledy vykreslí modul stránky, simulátory jsou v `<dialog>` pod Více.
Jeden model smí mít náhled na víc slidech (M1 kapitoly Tlak na slidech 15 a 20): překryv se otevře na slidu, odkud
se kliklo. Popisek „Otevřít model“ dej nahoru (`course-thumb-hint-top`), když dole v náhledu je popisek osy.

```html
<div class="course-slide" data-slide-number="9" data-slide-type="models" data-slide-fit="compact">
    <h2>Závislost hustoty na teplotě</h2>
    <div class="course-core">
        <div class="course-row">
            <ul><li>…</li></ul>
            <button type="button" class="course-thumb" data-open-model="model-hustota" aria-label="Otevřít model: hustota vody a teplota">
                <span class="course-thumb-plot" id="nahled-hustota"></span>
                <span class="course-thumb-hint">Otevřít model</span>
            </button>
        </div>
    </div>
</div>
```

### `figure`: text a obrázek nebo schéma

Text vlevo, obrázek vpravo (od 900 px vedle sebe, na telefonu pod sebou), jako slidy 11, 16, 18 a 22.
Obrázek je `<figure class="course-figure course-illustration">` s jedním `<svg>` (styl ilustrací níže) nebo
`<figure class="course-figure">` s `<img>`, oboje s nepovinným `<figcaption>` (popisek, u převzatého obrázku zdroj a licence).
Výška obrázku je nejvýš polovina slidu (`--course-slide-height`), takže se slide vždy vejde.

Schéma kreslíme jako české SVG s `role="img"` a `aria-label` ve stylu ilustrací (oddíl níže). Starší třídy čárových
schémat (`fig-line`, `fig-thin`, `fig-arrow`, `fig-water`, `fig-surface`, `fig-particle`, `fig-piston`, `fig-ground`,
`fig-label-strong`, `fig-label-lg`) v CSS zůstávají pro starší
schémata; nové obrázky je nepoužívají.
Značka veličiny v SVG: `<tspan font-style="italic">F</tspan>`.

Varianty těla:
- **Obrázek pod textem v jednom sloupci** (`content` s `course-core-cols`, dnes žádný slide, dřív 13 a 17): ilustrace na konci
  sloupce, výška nejvýš 22 % slidu. Nízký pás (viewBox 600 × 200) má navíc `course-illustration-band` a nejvýš 20 %.
  Ilustrace ze dvou částí má popisek pod každou částí: `<figcaption class="course-figure-pair">` se dvěma `<span>`.
- **Dvě ilustrace vedle sebe a pod nimi řádek přes celou šířku** (slide 12, vzor stylu ilustrací níže): tělo má dva `<div>`
  (krátký nadpis `<h3 class="course-figure-title">`, ilustrace `course-illustration` s popiskem) a za nimi
  `<div class="course-core-row">` s drobnějším textem a fotkou. Ilustrace jsou nejvýš 25 % slidu, fotka 16 %.
- **Šipka sestupu jako osa mezi dvěma obrázky** (slide 27, U15, jako v originále): `course-core course-core-descent`
  se třemi dětmi: `<div>` s nadpisem a ilustrací, `<div class="course-descent-axis" role="img" aria-label="…">` a druhý
  `<div>`. Šipka je SVG (`viewBox="0 0 100 400"`, `preserveAspectRatio="none"`, polygon `fig-descent`) roztažené přes
  výšku obou sloupců, s gradientem nahoře světlá, dole tmavá (hloubka; zastávky `fig-depth-top`, `-mid`, `-bottom`)
  a nápisem `<p class="course-descent-label">` v horní světlé části. Pod každou ilustrací je v `<figcaption>` nejdřív
  odpověď `<span class="course-figure-answer">` (nejvýš dva řádky, vidět hned, ne po kliknutí), za ní výčet a odkazy
  menším písmem v `course-figure-note`. Na telefonu jsou obrázky pod sebou a mezi nimi menší svislá šipka s nápisem
  vedle. Ilustrace mají nejvýš 36 % výšky slidu.
- **Převzatá fotka:** `<img>` z `images/course/p1/`, pod ní `<figcaption>` jen s drobným odkazem
  `<a class="course-source" href="zdroje.html#kotva">zdroj</a>` (T18). Plná atribuce (autor, licence s odkazem na text,
  stránka souboru, úpravy) je v `p1/zdroje.html` pod vlastní kotvou, záznam v `images/course/p1/SOURCES.md`
  (licence ověřená na stránce souboru). Test `tests/course-zdroje.test.mjs` hlídá, že každý převzatý obrázek odkaz má.
- **Obrázek nese víc než text** (slide 18: nádoby a Pascalův sud v jedné ilustraci): `course-core course-core-figure-wide`
  prohodí šířky sloupců, obrázek dostane 1,35 dílu a text 1 díl. Ilustrace ze dvou částí má `course-figure-pair` (slide 13).
- **Řady text + jeho ilustrace** (slidy 13 a 14, T25, jako strana 13 originálu): tělo má jednu nebo víc řad
  `<div class="course-row">` (stejné řady jako text + náhled u `models`), v každé `<div>` s textem a za ním
  `<figure class="course-figure course-illustration">` s krátkým popiskem. Obrázek tak stojí u textu, který ilustruje,
  ve stejné výšce. Text dostane 1,9 dílu, obrázek 1 díl; text řad je drobnější (0,85 em, jako řádek pod obrázky
  na slidu 12), aby se dvě řady vešly. Výška ilustrace je při jedné řadě nejvýš polovina slidu, při víc řadách 30 %.
  Na telefonu jsou řady pod sebou: text a pod ním jeho kresba. Pokračování se stejným nadpisem (slide 14 po 13) má stejné
  rozložení i `data-slide-fit` (T22).
- **Vysoký obrázek** (slide 21: celá postava z profilu): navíc `course-core-figure-tall`, obrázek smí mít 62 % výšky
  slidu místo poloviny.
- **Výšková stupnice** (slide 17, T26, jako tabulka strany 17 originálu): `course-core-figure-wide course-core-figure-tall`,
  stupnice jako první (vlevo, na telefonu nad odrážkami) `<figure class="course-figure course-illustration
  course-illustration-scale">` s jedním SVG (viewBox 600 × 700): jeden sloupec výšek a tlaků zdola nahoru, řádky se stejným
  rozestupem a pruhy jako tabulka (ne graf s lineární osou), napravo orientační body s ukazatelem na přesné místo (i mezi
  řádky), v pozadí hory a letadlo. Stupnice smí zabrat 64,5 % výšky slidu, čísla jsou pak na 1280×720 asi 20 px.
- **Fotka pod textem vedle velké kresby** (Snellovo okno O5, Tyč do vody ponořená O6: fotka ukazuje jev, schéma proč): ve sloupci textu za odstavcem
  `<figure class="course-figure course-figure-under">` s převzatou fotkou a popiskem se zdrojem. Fotka je menší než kresba
  (nejvýš 34 % výšky slidu, na telefonu 200 px) a doplní prázdné místo pod krátkým textem.
- **Portrét pod textem** (slide 18: Pascal): `<figure class="course-figure course-portrait">` s `<img>` (výška 17 % slidu,
  na telefonu 120 px) a popiskem vedle: jméno a roky, za nimi odkaz `course-source` „zdroj“.
  Jen když se vejde a je k němu volný zdroj.

```html
<div class="course-slide" data-slide-number="11" data-slide-type="figure">
    <h2>Tlak</h2>
    <div class="course-core">
        <div>
            <p>Tlak udává, jak velká síla působí kolmo na jednotku plochy.</p>
            <p class="course-formula"><var>p</var> = <var>F</var>/<var>S</var> <span class="course-unit">[Pa]</span></p>
        </div>
        <figure class="course-figure course-illustration">
            <svg viewBox="0 0 600 420" role="img" aria-label="Tlaková síla F působí kolmo na plochu S">…</svg>
        </figure>
    </div>
</div>
```

Řady text + ilustrace (slide 13):

```html
<div class="course-slide" data-slide-number="13" data-slide-type="figure" data-slide-fit="compact">
    <h2>Tlak a&nbsp;skupenství</h2>
    <div class="course-core">
        <div class="course-row">
            <div>
                <p><span class="course-highlight">Pevné látky</span></p>
                <ul><li>…</li></ul>
            </div>
            <figure class="course-figure course-illustration">
                <svg viewBox="0 0 600 200" role="img" aria-label="Pevná látka: částice v krystalické mřížce">…</svg>
                <figcaption>krystalická mřížka</figcaption>
            </figure>
        </div>
        <div class="course-row">…kapaliny…</div>
    </div>
</div>
```

### Styl ilustrací

Vzor je slide 12 (T6), Matej ho schválil. V Tlaku jsou podle něj všechna schémata (T7: slidy 11–18 a 21, T9: Pascalův sud na slidu 18);
Stlačování a Hustota se projdou zvlášť.

- **Obrázek nese slide.** Ilustrace je hlavní prvek: v těle zabere víc místa než text. Nad ní je krátký nadpis
  (`<h3 class="course-figure-title">` se zvýrazněním), pod ní krátký popisek písmem těla v `<figcaption>`, ne odstavec.
  Doplněk popisku (kratší druhý řádek) je `<span class="course-figure-note">`.
- **Plné tvary a scéna, ne technický nákres.** Siluety a výplně ve světlém rámu (obloha `fig-sky`, papír `fig-paper`),
  silné tahy, kus scény (sníh, kopec, stromy). Barvy jen ze tříd, které berou proměnné scény Hladina, nikdy natvrdo
  v atributech `fill`, `stroke` nebo `style`:
  `fig-silhouette` (postava, uvnitř `fig-limb`, `fig-limb-thick`, `fig-pole`), `fig-snow`, `fig-snow-lip`, `fig-hill`,
  `fig-tree`, `fig-flake`, `fig-track` (mělká stopa), `fig-track-deep` (hluboká stopa), `fig-glass` (průhledný plast),
  `fig-plastic`, `fig-liquid`, `fig-ink` (tmavé detaily), `fig-ticks`, `fig-hub`, `fig-needle`, `fig-pointer`.
- **Síla je výrazná.** `fig-force`: plná bloková šipka v barvě zvýraznění s tmavým obrysem, popisek
  `<tspan font-style="italic">F</tspan>`. Stejná síla = stejný tvar šipky.
  Tíha tělesa vedle sil vody (A10, slide 32) je `fig-force-g`: stejný tvar v hnědé barvě země (`--slide-ground`),
  protože žlutá patří síle vody a plynu.
- **Fotky:** kde je skutečná věc názornější než kresba (manometr, výstroj), fotka z volného zdroje (public domain, CC0,
  CC BY, CC BY-SA) s odkazem „zdroj“ pod obrázkem, položkou v `p1/zdroje.html` a záznamem v `images/course/p1/SOURCES.md`. Žádná loga ani značky
  výrobců, ani vyražené na výrobku. Když volná fotka bez značky není, plná kresba v tomhle stylu.
- **Čitelnost:** popisky v ilustraci mají `fig-label-xl` (36 px ve viewBoxu výšky 270). Na projektoru 1920×1080
  to je aspoň 31 px (ilustrace 25 % slidu), na telefonu aspoň 16 px (obrázek na šířku displeje). Kontrast podle pravidel
  v oddílu 1, tmavé popisky na světlém rámu.
- **Rozměr:** všechny ilustrace mají viewBox šířky 600 (výška podle obsahu), takže mají při stejné šířce stejně velké
  popisky. Na projektoru se to ověřuje měřením: nejmenší popisek v ilustraci aspoň 31 px na 1920×1080.
- **Další třídy (T7):** `fig-air` (částice plynu), `fig-gas` (prostor s plynem), `fig-wall` (stěna nádoby), `fig-guide`
  (čárkovaná vodorovná pomocná čára), `fig-dim` (kóta), `fig-rock` (hora), `fig-sea`, `fig-solid-top`/`-front`/`-side`
  (deska v perspektivě), `fig-atom`, `fig-bond`, `fig-road`, `fig-road-line`, `fig-plane`, `fig-body`, `fig-cavity`,
  `fig-leader` s `fig-halo` (odkazová čára čitelná na tmavém i světlém).
- **Animace částic plynu (slidy Tlak v plynu 22 a 40, T28):** `<g data-gas-particles data-oxygen-every="…"
  data-box="23 83 554 314">` v SVG 600 × 420 s nádobou `fig-wall`, kreslí a pohybuje `js/course/gasParticles.js`
  (stránka ho mountuje, `prefers-reduced-motion` a pauza mimo obrazovku jsou v modulu). Na slidu 22 jsou všechny částice
  `fig-n2` s popiskem „částice plynu“, na slidu 40 je každá pátá `fig-o2` s legendou kyslík a dusík.
- **Další třídy (S7, Stlačování plynů):** `fig-molecule` (částice plynu ve válci), `fig-weight` (závaží), `fig-axis`,
  `fig-curve` a `fig-dot` (křivka a bod grafu), `fig-tissue`
  (tkáň), `fig-tube-wall` s `fig-tube` (trubice). `fig-gas`, `fig-guide` a `fig-cavity` jsou společné s T7.
- **Převzatá kresba ve schématu (U1, slide 27 vpravo):** anatomický řez uchem z Commons (`images/course/p1/ucho-anatomie.svg`,
  ořez přímo ve `viewBox` souboru) se vkládá `<image href="…">` do SVG slidu, popisky a šipky jsou vlastní nad ním:
  `fig-water-push` (modrá šipka tlaku vody, žlutá patří plynu) a `fig-air-arrow` (žlutá šipka vzduchu v Eustachově trubici).
  Rohy obrázku ořezává `clipPath` se zaoblením slidu. Atribuce jako u fotek: odkaz „zdroj“ v popisku, položka v `p1/zdroje.html`.
- **Další třídy (A9, BCD na slidu 35):** vlastní kresba křídla s deskou zezadu, varianty jsou ve
  `docs/course/vzornik-bcd.html` (A jacket zepředu, B křídlo, vybraná, C potápěč z profilu jako záloha).
  `fig-bcd` (vak, tmavý), `fig-bcd-seam` (čárkovaný šev), `fig-bcd-edge` (záhyb), `fig-bcd-inner` (vnitřek vesty, jen varianta A),
  popruh jako dvojice `fig-webbing-edge` + `fig-webbing` (tmavý se světlým okrajem), `fig-buckle` (plastová přezka, inflátor),
  `fig-steel` (deska, kovová přezka, ventil), `fig-tank` (lahev) s odleskem `fig-shine`, vlnitá hadice jako trojice
  `fig-hose-edge` + `fig-hose` + `fig-hose-rib`, opasek `fig-belt` a olovo `fig-weight fig-lead` (šedé, žlutá `fig-weight`
  patří závaží na pístu). Varianta C má navíc ve vzorníku `fig-suit` (neopren) a `fig-reg-hose` (hadice automatiky).
- **Další třídy (T9, Pascalův sud):** `fig-barrel` (dřevo), `fig-stave` (spáry mezi dužinami), `fig-hoop` (obruč, ucho
  konvičky), `fig-jet` (tryskající nebo tekoucí voda), `fig-drop` (kapka), `fig-can` (konvička).
- **Tělo potápěče (T16, T17; slidy 21 a 27):** kresba je jediná definice, symbol `#telo` v `images/course/p1/telo-profil.svg`
  (viewBox 600 × 640). Slide ji vkládá `<use href="../images/course/p1/telo-profil.svg#telo" width="600" height="640"/>`,
  slide 27 zmenšenou v `<g transform>` spolu s maskou (`fig-glass`, pásek `fig-mask-strap`). Popisky a odkazové čáry
  (`fig-halo`, `fig-leader`, tečka `fig-leader-dot`) má každý slide ve svém SVG. Barvy kresby jsou v souboru v atributu
  `style` z proměnných scény (`var(--slide-…)`), protože třídy z `css/course.css` do obsahu `<use>` nepronikají,
  proměnné ano. V komentáři souboru nesmí být dvojitá pomlčka, jinak to není XML a prohlížeč kresbu nevykreslí.
  Obsah: celá postava z profilu (obličej doprava), všechno s plynem žlutě: obličejové dutiny `fig-sinus` mimo oko
  (`fig-eye` jen obrysem), střední ucho `fig-middle-ear` s Eustachovou trubicí `fig-eustachian` šikmo dolů do hltanu,
  nosní a ústní dutina s hltanem `fig-upper-airway`, `fig-mouth`, průdušnice a průdušky jednou plynulou čarou `fig-airway`,
  plíce `fig-lung-gas`, bránice `fig-diaphragm`, žaludek `fig-stomach`, střeva jako volně stočený pás `fig-gut`, páteř
  `fig-spine`. Popisky na slidu 21 o stupeň lehčí (`fig-label-xl fig-label-medium`). Řez uchem na slidu 27 má stejný tvar
  středního ucha a trubice (dutina širší než vysoká, trubice z jejího spodku šikmo dolů).
- **Štítky:** zvýrazněná hodnota je tmavý štítek se žlutým písmem (`fig-tag` + popisek `fig-label-xl fig-label-tag`),
  neutrální popisek přes kresbu světlý štítek (`fig-tag-light`). Bílé písmo na moři: `fig-label-light`.
- **Dvouřádkový popisek:** dva `<tspan>` s `x` a mezi nimi `<tspan font-size="0"> </tspan>`, aby text zněl celý
  („vzduchu ubývá, tlak klesá k 0“) a zarovnání vpravo nerozhodila mezera.

```html
<div>
    <h3 class="course-figure-title"><span class="course-highlight">Stejná síla, menší plocha → větší tlak</span></h3>
    <figure class="course-figure course-illustration">
        <svg viewBox="0 0 600 270" role="img" aria-label="Stejný člověk ve sněhu …">
            <rect class="fig-sky" width="600" height="270" rx="16"/>
            <g class="fig-silhouette">…</g>
            <polygon class="fig-force" points="…"/>
            <text x="…" y="…" class="fig-label-xl"><tspan font-style="italic">F</tspan></text>
        </svg>
        <figcaption>Stejná síla, různě velká plocha</figcaption>
    </figure>
</div>
```

### `calc`: příklad

Zadání je vidět, výsledek se odkrývá (slidy 19 a 20). Dvě podoby, které jdou kombinovat:

- **Výpočet:** postup v jednom `<details class="course-answer">` „Ukázat postup“, řádky v `<ol class="course-calc-steps">`,
  každou rovnost v řádku postupu obal do `<span class="course-eq">` (nezalomí se uprostřed, telefon láme jen mezi rovnostmi), výsledné pravidlo v `.course-calc-result` (první `<span>` je rámeček, vedle smí být odkaz na model). Odkaz `data-preset-link` může otevřít model s předvolbou na tomtéž slidu.
- **Tabulka k doplnění:** `.course-table`, kde buňka s výsledkem je `<details class="course-cell"><summary>?</summary>2</details>`.
  Klik na otazník odkryje hodnotu (nativní `<details>`, funguje i bez JS). Víc tabulek a náhled modelu vedle sebe dává
  `.course-calc-cols` (každý sloupec je jeden `<div>` nebo náhled). Řádek `class="course-alert"` je zvýraznění „pozor“
  jako červená čísla v přednášce (`--slide-alert`).

```html
<div class="course-slide" data-slide-number="20" data-slide-type="calc" data-slide-fit="compact">
    <h2>Celkový tlak</h2>
    <div class="course-core">
        <p><span class="course-highlight">Příklad:</span> doplňme hodnoty celkového tlaku v hloubce.</p>
        <div class="course-calc-cols">
            <div>
                <p>Moře</p>
                <table class="course-table">
                    <thead><tr><th scope="col"><var>h</var> [m]</th><th scope="col"><var>p</var> [bar]</th></tr></thead>
                    <tbody>
                        <tr><td class="num">10</td><td class="num"><details class="course-cell"><summary aria-label="Ukázat tlak v 10&nbsp;m">?</summary>2</details></td></tr>
                        <tr class="course-alert"><td class="num">66</td><td class="num"><details class="course-cell"><summary aria-label="Ukázat tlak v 66&nbsp;m">?</summary>7,6</details></td></tr>
                    </tbody>
                </table>
            </div>
            <button type="button" class="course-thumb" data-open-model="model-tlak" aria-label="Otevřít model: tlak v hloubce">…</button>
        </div>
    </div>
</div>
```

### `practice`: Procvič si

Poslední zastávka kapitoly: otázky z testů SPČR/CMAS vedle sebe. Nemá číslo slidu, otázky vybírá `data-question-ids`.
Těžší otázku navíc dej poslední a označ ji `data-bonus-ids="…"`: dostane štítek „bonus“ (Archimédův zákon, č. 49 a 47).

```html
<section id="procvic" class="course-section">
    <div class="course-slide" data-slide-type="practice">
        <h2>Procvič si</h2>
        <div class="course-core">
            <p class="course-note">Otázky z testů SPČR/CMAS. Klikni na odpověď.</p>
            <div class="course-practice" data-quiz-source="data/quiz-physics.json" data-question-ids="6,7,8"></div>
            <p><a href="../quiz-physics.html?kategorie=…">Všechny otázky z testu … →</a></p>
        </div>
    </div>
</section>
```

## 4. Varianta pro dlouhý obsah: `data-slide-fit="compact"`

Jediná varianta, platí pro každý typ: menší písmo těla (`--course-slide-text-compact`, 0,8 × tělo). Nadpis
ani začátek těla se neposouvají. U citace navíc seznam do dvou sloupců, u odrážek a tabulek menší mezery.
Má ji většina slidů kapitol (přehled dá `grep data-slide-fit p1/*.html`), v Tlaku všechny kromě titulního slidu 10. Procvič si ji nemá: na slide patří tři otázky,
zbytek je v kvízu. Na telefonu písmo nezmenšuje.

**Pokračování mají stejné písmo (T22).** Sousední slidy se stejným nadpisem (pokračování tématu, třeba Tlak 13 a 14,
Stlačování 29 a 30, Henry 42 až 44) mají stejné `data-slide-fit`, i když by se jeden vešel i bez `compact`:
jinak při přechodu poskočí velikost písma. Platí i pro sousední slidy stejného typu, kde to jde (Tlak 11 a 12).
Pravidlo: když se slide s `compact` vejde i bez něj (s rozbaleným postupem), `compact` zruš, jinak ho dej oběma.
Titulní slide (`title`) má vlastní velikosti a nepočítá se. Test `T22` v `tests/course-p1.test.mjs` hlídá stejný nadpis.

Jestli se slide vejde, ověř měřením přes `getBoundingClientRect` na 1280×720, 1440×800, 1728×1000 a 1920×1080:
výška slidu se rovná `--course-slide-height`, obsah těla končí nad patičkou a další slide začíná pod oknem.

## 5. Typy do budoucna (zatím nestavěné)

Už postavené: `title` jako úvod každé kapitoly (v přednášce jen slide 10), `figure` (text a obrázek, slidy 11, 14, 16, 18, 22, 23, 27, 31, 32, 35;
použijí ho i 40, 42–45, 48, 49, 53–55, 59) a `calc` (příklad, slidy 19, 20, 24, 25, 28–30, 33, 34, 37; použije ho i 41).
Slide 36 (`models`) má v textu vedle náhledu dvě řady se šipkou `.course-core-row` + `.course-descent` (slide 27 ji měl do U15).

Prošel jsem všech 60 slidů přednášky (`resources/FyzikaP12_2025.pdf` a `.txt`). Tyhle slidy budou chtít další typy.
Postav je, až na ně dojde kapitola, ve stejném duchu (atribut `data-slide-type`, rozměry jen z proměnných scény):

| Typ | Co obsahuje | Slidy přednášky |
|---|---|---|
| velký obrázek | fotka nebo schéma přes většinu slidu s jednou větou pod ním | 50, 51, 52 |
| tabulka nebo graf s textem | datová tabulka či graf vedle výkladu (tabulka bez grafu stačí `content` s `course-core-cols`) | 38 (koláč složení vzduchu), 46 (saturace v čase), 47 |
| upozornění | výrazné varování se značkou nebezpečí přes celý slide; slide 26 (typ `models`) vystačil s částí `.course-warning` (popsaná v §3 u typu `content`) | 34, 44 |
| velká věta | jedna až dvě krátké věty přes celý slide | 56 („Rychlejší… Není jasné, odkud zvuk přichází“) |
| konec | závěrečný slide s fotkou a jednou větou | 60 („Konec … A hurá do vody“) |

Slidy se vzorcem a odrážkami bez obrázku (například 33, 39, 57, 58) zvládne `content` s `.course-formula`.
