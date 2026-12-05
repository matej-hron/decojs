# Rozdělení kurzu fyziky na P1 a P2

## Rozhodnutí (Matěj, 2026-12-04)

Návrh níže prošel otázku po otázce. Platí tato rozhodnutí, kde se od návrhu liší, mají přednost:

1. **Dalton a Henry z P1 úplně ven.** Mechanismus dekompresní nemoci patří do přednášky o nehodách.
2. **Vidění, Slyšení, Teplo** se přesouvají do P2 beze změny, doplnění z Jahnse přijde později.
3. **Tělní dutiny a vyrovnávání tlaku** nechat na fyziologii, nová kapitola v P1 **nebude**.
4. **Doplnění P1: jen složení vzduchu.** Slide 38 se přesunul do kapitoly Hustota („Hustota a složení vzduchu“).
   Hustota vzduchu ani přetlak/podtlak se nepřidávají.
5. **Slide „Tlak v plynu“ (`pV = nRT`) zůstává v P1** (kapitola Tlak).
6. **Nové obsahy P2 (připravit postupně):** Stavová rovnice a děje, Výpočty s plyny, Dalton: MOD a EAD,
   Henry: dynamika a přesycení.
7. **Postup:** nejdřív struktura (jeden commit), pak nové kapitoly P2 jednu po druhé.

### Stav po kroku 1 (struktura)

- P1 (`p1/`): Hustota a složení vzduchu, Tlak, Stlačování plynů, Archimédův zákon. 4 kapitoly, 46 slidů.
- P2 (`p2/`): Stavová rovnice plynu *(připravujeme)*, Výpočty s plyny *(připravujeme)*,
  Parciální tlak a Daltonův zákon, Henry, Vidění, Slyšení, Teplo. 5 hotových kapitol, 39 slidů.
- Rozcestník P2 (`p2/index.html`) má osnovu P★★ (slide 4), literaturu, otázky a obsah.
- Data kurzů: `js/course/p1Course.js`, `js/course/p2Course.js`; společné funkce v `js/course/courses.js`,
  kurz se pozná ze složky v adrese. Číslování slidů a přechody mezi kapitolami jsou v každém kurzu zvlášť.
- Každý kurz má vlastní klíč odvozený z `COURSE_KEY_SECRET`; vydává ho evidence studentů jen zapsaným v kurzu P1, resp. P2 (a instruktorům), viz `js/course/courseLock.js`. Použité materiály jsou společné v `p1/zdroje.html`.
- Staré adresy `p1/dalton.html` apod. se nepřesměrovávají (šifrování potřebuje celou stránku, stub by neprošel).

---

## Původní návrh

Podklady:
- osnova výcviku SPČR (citovaná na slidech 3–4 v `p1/index.html`):
  **P★ T4 Základy potápěčské fyziky** a **P★★ T1 Potápěčská fyzika**, obojí 2 × 45 min;
- Moodle, kurz P★, kniha *Teorie – Fyzika při potápění* (5 kapitol, už osekaná podle osnovy);
- Jahns: *Fyzika pro potápěče* (SPČR 2008). Přepis je v privátním repozitáři `cmas-elearning`,
  ve složce `zdroje/jahns-fyzika-pro-potapece/`, odkazy „J s. N“ níže míří na jeho strany.

## 1. Současný stav

`p1/` má 9 kapitol a 81 slidů a pokrývá P★ i P★★ dohromady:

| Kapitola | Slidy | Osnova | Poznámka |
|---|---:|---|---|
| Hustota | 4 | P★ | |
| Tlak | 14 | P★ | Slide „Tlak v plynu“ (stavová rovnice `pV = nRT`) je P★★. |
| Stlačování plynů | 11 | P★ | |
| Archimédův zákon | 10 | P★ | |
| Složení vzduchu a Daltonův zákon | 7 | Složení vzduchu P★, Dalton P★★ | |
| Rozpouštění plynů (Henry) | 8 | P★★ | |
| Vidění pod vodou | 9 | P★★ | |
| Slyšení pod vodou | 3 | P★★ | |
| Přenos tepla | 8 | P★★ | |

Body osnovy P★, které v `p1/` chybějí nebo jsou slabé (Moodle P★ je má):

| Bod osnovy | Stav v `p1/` | Kde to má Moodle P★ |
|---|---|---|
| **Přetlak a podtlak** | Podtlak chybí úplně. | kap. 2.6 |
| **Hustota vzduchu** | Jen okrajově v kapitole Archimédův zákon. | kap. 1.7 |
| **Kompenzace tlaku ve středouší a v masce** | Chybí, kapitola Stlačování má jen 1 slide o tělních dutinách. | kap. 4 |
| **Vliv tlaku na plyny, kapaliny a tuhé látky** | Jen slide „Důsledky zvýšeného tlaku“. | kap. 2.7 |

## 2. P1 (P★) – osekaný kurz

Cíl: přesně osnova T4 na 2 × 45 min, zhruba 50–55 slidů.

| # | Kapitola | Změna |
|---|---|---|
| 1 | Hustota → **Základní pojmy a hustota** | Přidat složení vzduchu (slide z kapitoly Dalton) a hustotu vzduchu (J s. 8–9). |
| 2 | Tlak | Vyhodit slide „Tlak v plynu“ (stavová rovnice → P2). Doplnit přetlak a podtlak, tj. co ukazuje manometr a hloubkoměr (J s. 9–16). |
| 3 | Stlačování plynů | Beze změny jádra, tj. B-M, nebezpečí malých hloubek (J s. 19–20) a spotřeba (J s. 29–34). |
| 4 | **Tělní dutiny a vyrovnávání tlaku** *(nová, krátká)* | Středouší, dutiny, maska, obrácený blok, nezadržovat dech. Stačí 4–5 slidů. Rozšiřuje dnešní jediný slide; obsah lze vzít z Moodle kap. 4. |
| 5 | Archimédův zákon a kontrola vztlaku | Beze změny (J s. 20–29). |

Z P1 se přesune do P2: Dalton, Henry, Vidění, Slyšení, Teplo a slide „Tlak v plynu“.

Další úpravy:
- Rozcestník P1 ukáže jen osnovu P★ (slide 3). Slide 4 s osnovou P★★ se přesune do P2.
- Otázky ze slidu „Fyzika – proč“ se přerozdělí:
  - „Jak hluboko můžu?“ a „Jak dlouho tam můžu být?“ odkážou na P2.
  - V P1 zůstanou spotřeba, vztlak, dutiny a malé hloubky.
- Mechanismus dekompresní nemoci v P1 nebude. V P★ patří do přednášky o nehodách
  a fyziologii, kde stačí kvalitativně.

## 3. P2 (P★★) – návrh obsahu

Pořadí sleduje osnovu T1, rozsah je 2 × 45 min, zhruba 55–60 slidů.
Kapitoly označené ↻ už existují v `p1/` a jen se přesunou.

### 1. Opakování a stavová rovnice ideálního plynu *(nová)*
Opakování B-M, pak $pV = nRT$ a z ní tři děje (J s. 38–47):
- **izotermický**: B-M, opakování;
- **izochorický**: láhev na slunci či v ledové vodě, kolik bar přibude nebo ubude o 10 °C
  (J s. 38–42, výpočet J s. 41);
- **izobarický**: objem bubliny nebo vaku při stálém tlaku a změně teploty;
- **adiabatický** (jen kvalitativně): ohřev láhve při plnění, ochlazení a zamrzání automatiky
  (J s. 44–47, obr. 26).

Model: rozšířit existující částicový model (`gasParticles.js`) o ohřev a ochlazení.
Sem se přesune slide „Tlak v plynu“ z P1.

### 2. Výpočty s plyny *(nová)*
- **Přepouštění mezi lahvemi** (J s. 35–38, obr. 21):
  $p = (p_1 V_1 + p_2 V_2)/(V_1 + V_2)$.
  Příklad 18 l / 200 bar + 15 l / 80 bar → 145 bar.
  Pozor, kniha má na s. 37 tiskovou chybu (15 · 5 místo 15 · 8).
- **Hmotnost vzduchu v láhvi** (J s. 38) navazuje na vyvážení: plná a prázdná láhev se liší o 2–3 kg.
- Spotřeba při rovnoměrném výstupu (J s. 34, obr. 20), pro výpočet rezervy.

Model: kalkulačka přepouštění se dvěma lahvemi.

### 3. Parciální tlak a Daltonův zákon ↻
Přesun kapitoly `dalton` bez slidu o složení vzduchu, který zůstane v P1.
Doplnit z J kap. 6 (s. 52–56):
- výpočet parciálního tlaku v hloubce;
- MOD pro vzduch a nitrox;
- ekvivalentní vzduchová hloubka (EAD).

### 4. Rozpouštění a vylučování plynů ↻ + rozšíření
Přesun kapitoly `henry`, doplnit body osnovy, které dnes chybějí (J kap. 7, s. 56–63):
- **dynamika** – poločasy, exponenciální sycení (J obr. 34–37), napojení na Haldane a teoretické stránky DecoJS;
- **přesycení a kritické přesycení** – vznik bublin, souvislost s M-hodnotami (odkaz na `m-values.html`);
- **souvislost s dekompresí** – proč bezpečnostní zastávka, rychlost výstupu.

### 5. Vidění pod vodou ↻
Beze změny (J kap. 11, s. 84–93).

### 6. Slyšení pod vodou ↻
Doplnit z J kap. 12 (s. 93–99), protože dnes má jen 3 slidy:
- proč zvuk z hladiny nepronikne pod vodu (impedance, mezní úhel ~13°);
- kostní vedení;
- odkud zvuk přichází (rozdíl intenzit a časový posun pod vodou ~5× menší).

### 7. Teplo a tepelné ztráty ↻
Přesun kapitoly `teplo` a doplnění z J kap. 10 (s. 70–83):
- bilance ztrát dýcháním: ve 20 m ~118 W, třetina produkce těla (J s. 81–82);
- hélium a dýchání (J s. 82);
- součinitele prostupu tepla neoprénu v hloubce (J Tab. 12).

### Volitelně: Vlhkost vzduchu
J kap. 9, s. 67–70: proč se mlží maska a proč musí být vzduch v láhvi suchý. Osnova to nezmiňuje,
ale je to krátké a praktické – 1–2 slidy na konci kapitoly Teplo.

## 4. Technická realizace (po schválení)

1. Vytvořit `p2/` a do něj `index.html` (rozcestník P★★).
   Kapitoly `dalton`, `henry`, `videni`, `slyseni` a `teplo` přesunout z `p1/` pomocí `git mv`.
2. Z `js/course/p1Course.js` udělat obecný popis kurzu (P1, P2) a vybírat ho podle složky.
   Číslování slidů a sousední kapitoly počítat zvlášť pro každý kurz.
3. `js/nav.js`: přidat položku „P2 – Fyzika“.
4. Přesměrovat staré adresy `p1/dalton.html` apod. (stub s `meta refresh`) a projít `sw.js` a testy.
5. Postupně dopsat nové kapitoly P1 (Tělní dutiny) a P2 (Stavová rovnice, Výpočty s plyny).

## 5. Srovnání s knihou Jahns (prosinec 2026)

Rozhodnutí Mateje: na slidy jen „aha“ momenty, výpočty do Více, P2 do zhruba 68 slidů. Osmóza (J kap. 8) do fyziky nepatří.

| Kniha (J) | Stav v kurzu |
|---|---|
| 1–4 Úvod, látky, tlak, Archimédes | P1, pokryto; nádech (3.6) a slanost a zátěž (4.3) jen ve Více |
| 5 Stavové změny | P1 Stlačování + P2 Stavová rovnice, Výpočty s plyny |
| 6 Dalton | P2 Dalton, doplněno MOD a EAD |
| 7 Rozpouštění | P2 Henry, doplněny poločasy, přesycení a model „Pokus: píst nad vodou“ (obr. 31–32) |
| 9 Vlhkost | P2 Teplo, slide „Vzduch v lahvi je suchý“ |
| 10 Termika | P2 Teplo, model tepelné bilance, slide „Dýchání tě chladí“, výpočty ve Více |
| 11 Optika | P2 Vidění, doplněn slide „Viditelnost a tma“ |
| 12 Akustika | P2 Slyšení, doplněny slidy „Pod vodou slyšíš kostmi“ a „Z hladiny pod vodu zvuk neprojde“, ultrazvuk ve Více |

Chyby knihy, které kurz nepřebírá: s. 37 přepouštění (15 · 5 místo 15 · 8), s. 74 trojný bod 605 kPa (správně asi 0,6 kPa),
s. 77 nerez λ = 151 (správně asi 15), s. 61 odkaz na obr. 26 (správně obr. 37).
