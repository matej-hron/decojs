# Slovníček veličin

Kanonický registr značek používaných v DecoJS. **Zavádíš-li novou veličinu, zapiš ji sem.**

Pravidla, proč se značky píšou takto, jsou ve `style-guide.md`.
Jak je zapsat v HTML, LaTeXu a v kódu, je v `authoring.md`.

## 1. Jak slovníček číst

1. **Značka veličiny se sází kurzívou** — *p*, *t*, *V*. Jednotka stojatě — bar, m, min.
2. **Index se řídí svým významem, ne vzhledem.** Popisný index (zkratka slova, chemická
   značka, číslo) je **stojatě**. Index, který je sám veličinou nebo běžícím indexem, je
   **kurzívou**.
3. **Víceznakové zkratky stojatě** — GF, NDL, MOD. Kurzíva by je četla jako součin (*G*·*F*).

**Test na index** (IUPAC): *veličině lze přiřadit hodnotu, štítku ne.*

| Zápis | Index znamená | Písmo |
|---|---|---|
| *p*<sub>amb</sub> | zkratka slova *ambient* | stojatě |
| *p*<sub>N₂</sub> | chemická značka | stojatě |
| *p*<sub>t,0</sub> | *t* = tissue, 0 = číslo | stojatě |
| *c*<sub>*p*</sub> | *p* = tlak, tedy veličina | **kurzívou** |
| *a*<sub>*i*</sub> | *i* = číslo kompartmentu | **kurzívou** |

Past: *p*<sub>t</sub> (tkáňový tlak, „t" = tissue → stojatě) vs. *c*<sub>*p*</sub>
(index *p* = tlak → kurzívou). Rozhoduje význam.

## 2. Základní veličiny

| Symbol | Veličina (CZ) | Quantity (EN) | Jednotka | Pozn. | V kódu (kanonicky) | Legacy alias, ponechat | Doloženo | Zdroj |
|---|---|---|---|---|---|---|---|---|
| *p* | tlak | pressure | bar | SI: Pa | — | — | — | ISO 80000-4 |
| *p*<sub>amb</sub> | okolní (absolutní) tlak | ambient pressure | bar | SI: Pa | `pAmb` | `ambientPressure` | 29 × / 31 × | Bühlmann |
| *p*<sub>atm</sub> | atmosférický tlak | atmospheric pressure | bar | SI: Pa | — | — | — | ISO 80000-4 |
| *p*<sub>h</sub> | hydrostatický tlak | hydrostatic pressure | bar | SI: Pa | — | — | — | čes. konvence |
| *p*<sub>abs</sub> | absolutní tlak | absolute pressure | bar | SI: Pa | — | — | — | čes. konvence |
| *p*<sub>e</sub> | přetlak | gauge pressure | bar | SI: Pa | — | — | — | ISO 80000-4 |
| *V* | objem | volume | l | SI: m³ | — | — | — | ISO 80000-4 |
| *ρ* | hustota | density | kg/m³ | — | — | — | — | ISO 80000-4 |
| *T* | termodynamická teplota | thermodynamic temperature | K | — | — | — | — | ISO 80000-5 |
| *t* (nesází se, viz pozn.) | Celsiova teplota | Celsius temperature | °C | v DecoJS se píše **slovem** + jednotkou („teplota 4&nbsp;°C“, osa „teplota / °C“), protože *t* je vždy čas — style-guide §3.3 | — | — | — | ISO 80000-5 (alt. značka *ϑ*) |
| *t* | **čas** | time | min | SI: s | — | — | — | ISO 80000-3 |
| *h* | hloubka / výška | depth / height | m | — | — | — | — | čes. konvence |
| *m* | hmotnost | mass | kg | — | — | — | — | ISO 80000-4 |
| *F* | síla | force | N | — | — | — | — | ISO 80000-4 |
| *F*<sub>vz</sub> | vztlaková (Archimédova) síla | buoyancy force | N | — | — | — | — | čes. škola |
| *F*<sub>G</sub> | tíhová síla | weight force | N | — | — | — | — | čes. škola |
| *S* | plocha, obsah | area | m² | — | — | — | — | čes. škola (ISO: *A*) |
| *g* | tíhové zrychlení | gravitational acceleration | m/s² | — | — | — | — | ISO 80000-3 |
| *v* | rychlost | velocity | m/min | SI: m/s | — | — | — | ISO 80000-3 |
| *n* | látkové množství | amount of substance | mol | — | — | — | — | ISO 80000-9 |
| *n* | index lomu | refractive index | — (bezrozměrný) | **stejná značka jako látkové množství** (obojí ISO); význam určuje kontext. V kurzu P1 (Vidění pod vodou) hlavně slovy „index lomu vody 1,33“, značka jen ve slidu 53 | — | — | — | ISO 80000-7 |
| *α*, *β* | úhel dopadu, úhel lomu (od kolmice) | angle of incidence, angle of refraction | ° | rovinný úhel; stupeň bez mezery (`48,6°`), ISO výjimka. Kurz P1, slide 48 | — | — | — | ISO 80000-3 |
| *R* | molární plynová konstanta | gas constant | — | SI: J/(mol·K); *R* má i jiný význam, viz §5 | — | — | — | ISO 80000-9 |
| *c* | koncentrace | concentration | — | SI: mol/m³ | — | — | — | ISO 80000-9 |
| *γ* | povrchové napětí | surface tension | N/m | v modelu mechaniky bublin | — | — | — | Laplaceův tlak |
| *r* | poloměr bubliny | bubble radius | μm | SI: m; v modelu mechaniky bublin | — | — | — | geometrie / Laplaceův tlak |

> Odchylky české školy od ISO: plocha *S* (ISO: *A*), tíhová síla *F*<sub>G</sub> nebo *G*
> (ISO: *F*<sub>g</sub>), vztlak *F*<sub>vz</sub> (mezinárodně *F*<sub>A</sub>). Pro
> českého čtenáře držíme českou variantu a mezinárodní uvádíme v závorce.

> **„Doloženo" je počet výskytů v `js/`, ne počet řádků.** Reprodukce pro daný
> identifikátor: `grep -roE "\b<identifikátor>\b" js/ | wc -l`.

### Jednotky tlaku

Primární jednotka tlaku v DecoJS je **bar** (style-guide §4). Ostatní jen tam, kde je používá zdroj.

| Jednotka | Název | Vztah | Kde | Zdroj |
|---|---|---|---|---|
| bar | bar | 1&nbsp;bar = 100&nbsp;kPa = 0,1&nbsp;MPa (přesně) | všude | ISO 80000-4 (jednotka mimo SI) |
| Pa, kPa, MPa | pascal | 1&nbsp;MPa = 1&nbsp;000&nbsp;kPa = 1&nbsp;000&nbsp;000&nbsp;Pa | kvízy SPČR, kurz P1 (slidy 11, 12, 17) | SI |
| atm | fyzikální atmosféra | 1&nbsp;atm = 101&nbsp;325&nbsp;Pa = 101,325&nbsp;kPa ≈ 1,013&nbsp;bar | jen převod na slidu 12 kurzu P1 | CGPM 1954; mimo SI |

## 3. Popisné indexy CZ↔EN

Indexy jsou dvojího druhu a zachází se s nimi různě:

- **Chemické** (O₂, N₂, He, CO₂, H₂O) — značka prvku. **Nikdy se nepřekládají**,
  ve všech jazycích stejné.
- **Popisné** (celkový, okolní, tkáňový) — zkrácená *slova*, a slova se překládají.

ISO 80000 určuje jen to, že popisný index je stojatě; jazyk neřeší. Garant (#61) žádá
`p_celk`, takže český čtenář dostane český index.

| Význam | Index CZ | Index EN | Příklad CZ | Příklad EN |
|---|---|---|---|---|
| celkový | celk | tot | *p*<sub>celk</sub> | *p*<sub>tot</sub> |
| okolní (absolutní) | okol | amb | *p*<sub>okol</sub> | *p*<sub>amb</sub> |
| atmosférický | atm | atm | *p*<sub>atm</sub> | *p*<sub>atm</sub> |
| hydrostatický | h | h | *p*<sub>h</sub> | *p*<sub>h</sub> |
| tkáňový | tk | t | *p*<sub>tk</sub> | *p*<sub>t</sub> |
| alveolární | alv | alv | *p*<sub>alv</sub> | *p*<sub>alv</sub> |
| počáteční | 0 | 0 | *p*<sub>tk,0</sub> | *p*<sub>t,0</sub> |
| tolerovaný | tol | tol | *p*<sub>okol,tol</sub> | *p*<sub>amb,tol</sub> |
| maximální | max | max | *p*<sub>max</sub> | *p*<sub>max</sub> |
| upravený (s GF) | upr | adj | *M*<sub>upr</sub> | *M*<sub>adj</sub> |
| těleso (Archimédův zákon, kurz P1) | t | b | *ρ*<sub>t</sub>, *m*<sub>t</sub> | *ρ*<sub>b</sub>, *m*<sub>b</sub> |
| voda, kapalina (Archimédův zákon, kurz P1) | v | w | *ρ*<sub>v</sub>, *m*<sub>v</sub> | *ρ*<sub>w</sub>, *m*<sub>w</sub> |

**Slova psaná ve vzorci celá.** Některé indexy nejsou zkratkou, ale běžným slovem;
ve vzorci se sázejí stojatě a překládají stejně jako zkratky.

| Význam | Zdroj (EN) | CZ | Příklad |
|---|---|---|---|
| hloubka | depth | hloubka | *p*<sub>okol</sub> = 1 + hloubka / 10 |
| lahev | cyl | lahev | *V*<sub>lahev</sub> |
| počáteční tlak | start | poč | *p*<sub>poč</sub> |
| rezerva | reserve | rez | *p*<sub>rez</sub> |
| průměrný | avg | prům | *p*<sub>prům</sub> |
| hranice přímky (modely rizika) | crossover | hranice | *p*<sub>hranice</sub> |
| dýchaný, k němuž tkáň směřuje (modely rizika) | breathed | dýchaný | *p*<sub>dýchaný</sub> |
| práh rizika | threshold | práh | *p*<sub>práh</sub> |

**Zkratky se nepřekládají** (§5): `SAC`, `MOD`, `OTU`, `NDL`, `GF` zůstávají ve všech
jazycích stejné — ve vzorci ale musí být stojatě (`\mathrm{SAC}`), jinak je KaTeX
vysází jako součin kurzívních písmen *S*·*A*·*C*.

**Vyřešeno ve fázi 2:** vzorce se sázejí z jednoho anglického zdroje a překládá je
`localizeLatex()` v `js/format.js` — tabulka `UPRIGHT_CS` je strojovým protějškem
obou tabulek výše. Do HTML se tedy píše kanonický anglický tvar
(`p_{\mathrm{tot}}`) a český čtenář dostane `p_{\mathrm{celk}}`. Popisky grafů
jdou přes `locales/*.json` a řídí se stejným pravidlem.

## 4. Parciální tlaky a podíly plynů

| Symbol | Veličina (CZ) | Quantity (EN) | Poznámka | V kódu (kanonicky) | Legacy alias, ponechat | Doloženo |
|---|---|---|---|---|---|---|
| *p*<sub>O₂</sub> | parciální tlak kyslíku | oxygen partial pressure | index stojatě, číslice stojatě | `ppO2` | — | 45 × |
| *p*<sub>N₂</sub> | parciální tlak dusíku | nitrogen partial pressure | — | `ppN2` | — | 13 × |
| *p*<sub>He</sub> | parciální tlak helia | helium partial pressure | — | — | — | — |
| *p*<sub>CO₂</sub> | parciální tlak oxidu uhličitého | carbon dioxide partial pressure | — | — | — | — |
| *p*<sub>H₂O</sub> | tlak vodní páry | water vapour pressure | 0,0627&nbsp;bar při 37&nbsp;°C | — | — | — |
| *f*<sub>O₂</sub> | objemový zlomek kyslíku | oxygen fraction | bezrozměrný, 0–1 | — | — | — |
| *f*<sub>N₂</sub> | objemový zlomek dusíku | nitrogen fraction | 0,7902 pro vzduch | `fN2` | — | 3 × |
| *f*<sub>He</sub> | objemový zlomek helia | helium fraction | — | — | — | — |

> **`ppO₂` je hovorové synonymum, ne značka.** Kanonicky *p*<sub>O₂</sub>. `ppO₂` smí
> zůstat ve varovných hláškách a popiscích grafů; **ve vzorci nikdy**. Anglické a
> španělské stránky dnes používají *p*O₂ — sjednotí se na *p*<sub>O₂</sub>.

## 5. Dekompresní model

| Symbol | Veličina (CZ) | Quantity (EN) | Jednotka | Zdroj | V kódu (kanonicky) | Legacy alias, ponechat | Doloženo |
|---|---|---|---|---|---|---|---|
| *i* | číslo kompartmentu (1–16) | compartment index | — | Bühlmann | — | — | — |
| *t*<sub>1/2</sub> | poločas (nasycení) tkáně | tissue half-time | min | Bühlmann (*Halbwertszeit*) | `halfTime` | — | 65 × |
| *k* | rychlostní konstanta, *k* = ln 2 / *t*<sub>1/2</sub> | rate constant | min⁻¹ | standard | — | — | — |
| *a* | Bühlmannův koeficient *a* | Bühlmann a-coefficient | bar | ZH-L16 | — | — | — |
| *b* | Bühlmannův koeficient *b* | Bühlmann b-coefficient | — | ZH-L16 | — | — | — |
| *p*<sub>alv</sub> | alveolární tlak inertního plynu | alveolar inert gas pressure | bar | Bühlmann | `pAlv` | `alveolarPressure` | 3 × / 4 × |
| *p*<sub>alv,0</sub> | počáteční alveolární tlak inertního plynu | initial alveolar inert gas pressure | bar | Schreiner | — | — | — |
| *p*<sub>t</sub> | tlak inertního plynu v tkáni | tissue inert gas pressure | bar | Bühlmann | `pTissue` | `tissuePressure` | 16 × / 9 × |
| *p*<sub>t,0</sub> | počáteční tlak v tkáni | initial tissue pressure | bar | Schreiner | — | — | — |
| Δ*p* | okamžitý rozdíl alveolárního a tkáňového tlaku, Δ*p* = *p*<sub>alv</sub> − *p*<sub>t</sub> | instantaneous alveolar–tissue pressure difference | bar | místní značení stránky Schreinerovy rovnice | — | — | — |
| d*p*<sub>t</sub>/d*t* | okamžitá rychlost změny tlaku inertního plynu v tkáni | instantaneous rate of tissue inert-gas pressure change | bar/min | Haldaneův diferenciální zákon | — | — | — |
| *p*<sub>amb,tol</sub> | tolerovaný okolní tlak (strop) | tolerated ambient pressure | bar | Bühlmann | — | — | — |
| *R* | rychlost změny tlaku | rate of pressure change | bar/min | Schreiner | — | — | — |
| *M* | M-hodnota | M-value | bar | Workman | — | — | — |
| *M*<sub>0</sub> | povrchová M-hodnota | surfacing M-value | bar | Workman | — | — | — |
| Δ*M* | sklon M-hodnoty | M-value slope | — | Workman | — | — | — |
| *M*<sub>adj</sub> | upravená M-hodnota (s GF) | adjusted M-value | bar | Baker | — | — | — |
| GF | gradientový faktor | gradient factor | % / 0–1 | Baker | — | — | — |
| GF<sub>low</sub> | GF na první zastávce | GF low | % | Baker | `gfLow` | — | 139 × |
| GF<sub>high</sub> | GF na hladině | GF high | % | Baker | `gfHigh` | — | 102 × |
| GF<sub>inst</sub> | okamžitý GF; počítače Shearwater ukazují nejvyšší ze všech tkání jako GF99 | instantaneous GF | % | DecoJS | — | — | — |
| SurfGF | GF, který by potápěč měl, kdyby byl v té chvíli rovnou na hladině | surfacing GF | % | Shearwater | — | — | — |
| *p*<sub>ceiling</sub> | tlak stropu | ceiling pressure | bar | DecoJS | `ceiling` | — | 49 × |
| *p*<sub>anchor</sub> | kotevní tlak rampy GF | anchor pressure | bar | DecoJS | `pAnchor` | — | 87 × |
| *τ* | časová konstanta tkáně, *τ* = *t*<sub>1/2</sub> / ln 2 | tissue time constant | min | Parker 1992 | `timeConstants` | — | — |
| *p*<sub>crossover</sub> | hranice, nad kterou se tkáň vyprazdňuje po přímce | crossover pressure | bar | Parker 1992 | `crossover` (nad okolním tlakem) | — | — |
| *p*<sub>breathed</sub> | dýchaný tlak: dusík ve vdechovaném plynu a plyny z látkové výměny; v modelech rizika má úlohu *p*<sub>alv</sub> | inspired nitrogen plus metabolic gases | bar | Parker 1992 | `breathed` | — | — |
| *p*<sub>threshold</sub> | přesycení, od kterého se počítá dávka rizika | supersaturation above which the risk dose counts | bar | Parker 1992 | `thresholds` | — | — |
| *w* | váha tkáně v modelu rizika | tissue gain | min⁻¹ | Parker 1992 | `gains` | — | — |
| *r* | dávka rizika, která v tkáni přibude za minutu | risk dose per minute (hazard) | min⁻¹ | Parker 1992 | `hazards` | — | — |
| *R* | dávka rizika (kumulativní riziko), sečtená přes čas a tkáně; pravděpodobnost DCS je *P*(DCS) = 1 − e<sup>−*R*</sup> | risk dose (cumulative hazard) | — | Parker 1992 | `accumulated` | — | — |
| *n* | počet stejných úseků, na které se při výkladu dělí dávka rizika | number of equal parts of the risk dose | — | DecoJS | `parts` | — | — |

> *τ* **není totéž.** Časová konstanta *τ* se váže vztahem *t*<sub>1/2</sub> = *τ* · ln 2.
> Wiki dnes používá *T*<sub>1/2</sub> — sjednotit na *t*<sub>1/2</sub>.

> *R* **znamená tři různé veličiny.** V §2 je *R* molární plynová konstanta
> (J·K⁻¹·mol⁻¹); zde, ve Schreinerově rovnici, je *R* rychlost změny tlaku
> (bar·min⁻¹); v modelech rizika DCS je *R* dávka rizika bez jednotky. Rozlišuje je jen kontext, nikdy značka — každý vzorec s *R* musí mít
> kontext jednoznačný.

> *r* **znamená dvě různé veličiny.** V §2 je *r* poloměr bubliny (μm); v modelech
> rizika DCS je *r* dávka rizika, která přibude za minutu (min⁻¹). *p*<sub>t</sub> v těchto
> modelech kromě inertního plynu zahrnuje i plyny z látkové výměny.

## 6. Zkratky

České potápěčské prostředí používá **anglické zkratky nepřeložené**; český opis se
uvádí při prvním výskytu.

| Zkratka | Český termín | English | V kódu (kanonicky) | Legacy alias, ponechat | Doloženo |
|---|---|---|---|---|---|
| NDL | nulový čas (termín testů SPČR a kurzu P1), též bezdekompresní limit | no-decompression limit | — | — | — |
| MOD | maximální operační (provozní) hloubka | maximum operating depth | — | — | — |
| EAD | ekvivalentní vzduchová hloubka | equivalent air depth | — | — | — |
| DCS | dekompresní nemoc (dříve kesonová nemoc) | decompression sickness | — | — | — |
| CNS | toxicita centrálního nervového systému | CNS oxygen toxicity | — | — | — |
| OTU | jednotky kyslíkové toxicity | oxygen tolerance units | — | — | — |
| GF | gradientový faktor | gradient factor | — | — | — |
| SAC | hladinová spotřeba (spotřeba vzduchu na povrchu), l/min — „hladinová spotřeba“ je termín testů SPČR a kurzu P1 | surface air consumption | — | — | — |
| TTS / TDT | doba do vynoření / celková doba dekomprese | time to surface / total deco time | — | — | — |
| SI | povrchový interval | surface interval | — | — | — |
| EAN | obohacený vzduch (nitrox) | enriched air nitrox | — | — | — |
| BCD | kompenzátor vztlaku (žaket, křídlo); v přednášce P1 i „BC“, kurz píše BCD | buoyancy control device | — | — | — |

Další termíny: **kompartment** (přejaté, běžné), **sycení/nasycení tkáně**,
**vysycování**, **přesycení**, **inertní plyn**, **dekompresní zastávka**,
**bezpečnostní zastávka**, **rychlost výstupu**, **dusíková narkóza** (hovorově
*hloubkové opojení*), **kyslíková toxicita**, **M-hodnota**, **hladinový objem
plynu** (objem plynu přepočtený na tlak 1&nbsp;bar).

## 7. Špatně × správně

| ✗ Špatně | ✓ Správně | Proč |
|---|---|---|
| ✗ `20m`, `1,4bar` | `20&nbsp;m`, `1,4&nbsp;bar` | mezera povinná a nedělitelná (ÚJČ §785, §880) |
| ✗ `2.81 bar` (v češtině) | `2,81&nbsp;bar` | desetinná čárka |
| ✗ `10-20 m` | `10–20&nbsp;m` | pomlčka U+2013, ne spojovník |
| ✗ `-273,15 °C` | `−273,15&nbsp;°C` | minus U+2212 |
| ✗ `20°C` | `20&nbsp;°C` | mezera před °C |
| ✗ `20 ° C` | `20&nbsp;°C` | ale ne mezi ° a C |
| ✗ `℃` | `°C` | U+2103 je kompatibilní znak z CJK bloku |
| ✗ `<em>p</em>` | `<var>p</var>` | `<em>` nese větný důraz, ne význam veličiny |
| ✗ `P` (tlak) | *p* | ISO 80000-4, IUPAC, česká škola |
| ✗ `ppO2`, `CO2` | *p*<sub>O₂</sub>, CO₂ | ASCII index |
| ✗ `P_{amb}` (LaTeX) | `p_{\mathrm{amb}}` | index by se vysázel kurzívou |
| ✗ `T_{1/2}` | `t_{1/2}` | Bühlmannova notace |
| ✗ `t½` v HTML | `<var>t</var><sub>1/2</sub>` | U+00BD je kompatibilní znak, jako ℃ výše |
| ✗ `GF` kurzívou | GF stojatě | kurzíva se čte jako součin *G*·*F* |
| ✗ `5 mů`, `5 ms` | `5 m` | značky se neskloňují |

**Není chyba:**

- `12litrový` — správná česká složenina, ne chybějící mezera.
- `60°`, `17° 15′` — úhlový stupeň se připojuje **bez** mezery.
- `kPa` v kvízech — doslovná citace zadání SPČR.
- `32% nitrox` — přídavné jméno („dvaatřicetiprocentní"); `obsah je 32 %` je podstatné jméno.
