# Model-01 — Compartments

> The code on this page is from [deco](https://github.com/matej-hron/deco), the Rust library that calculates everything on decotheory.eu since v0.6.350. The repository is private, so the parts that matter are quoted here. Depths, times and pressures are the types `Metres`, `Minutes` and `Bar`: thin wrappers around a number (`.0` takes it out) that stop the compiler from accepting one in place of another.

Bühlmann ZH-L16 is a parallel-compartment model: 16 theoretical tissue groups, each with a half-time $T_{1/2}$ (how fast it on-/off-gasses) and two Bühlmann coefficients $a$ (bar) and $b$ (dimensionless) defining its M-value line. The letter suffix (A/B/C) picks one of three coefficient tables — same half-times, different `a` values (plus one $b$ quirk at TC1). See [References](References.md#6-zh-l16-constant-tables).

## All 16 compartments — full A/B/C table

The numbers in `src/model.rs`. **Bold** values differ from variant A.

| ID | $T_{1/2}$ (min)¹ | $b$ ² | $a$ (16A) | $a$ (16B) | $a$ (16C) | Category |
|----|------------------|--------|-----------|-----------|-----------|----------|
| 1  | 4 / 5            | 0.5050 / 0.5578 | 1.2599 | **1.1696** | **1.1696** | Fast |
| 2  | 8                | 0.6514 | 1.0000 | 1.0000 | 1.0000 | Fast |
| 3  | 12.5             | 0.7222 | 0.8618 | 0.8618 | 0.8618 | Fast |
| 4  | 18.5             | 0.7825 | 0.7562 | 0.7562 | 0.7562 | Medium |
| 5  | 27               | 0.8126 | 0.6667 | 0.6667 | **0.6200** | Medium |
| 6  | 38.3             | 0.8434 | 0.5933 | **0.5600** | **0.5043** | Medium |
| 7  | 54.3             | 0.8693 | 0.5282 | **0.4947** | **0.4410** | Medium |
| 8  | 77               | 0.8910 | 0.4710 | **0.4500** | **0.4000** | Medium |
| 9  | 109              | 0.9092 | 0.4187 | 0.4187 | **0.3750** | Slow |
| 10 | 146              | 0.9222 | 0.3798 | 0.3798 | **0.3500** | Slow |
| 11 | 187              | 0.9319 | 0.3497 | 0.3497 | **0.3295** | Slow |
| 12 | 239              | 0.9403 | 0.3223 | 0.3223 | **0.3065** | Slow |
| 13 | 305              | 0.9477 | 0.2971 | **0.2850** | **0.2835** | Slow |
| 14 | 390              | 0.9544 | 0.2737 | 0.2737 | **0.2610** | Slow |
| 15 | 498              | 0.9602 | 0.2523 | 0.2523 | **0.2480** | Slow |
| 16 | 635              | 0.9653 | 0.2327 | 0.2327 | 0.2327 | Slow |

¹ TC1 is the only half-time that varies across variants: 4 min in A, 5 min in B/C.
² TC1 is the only $b$ that varies across variants: 0.5050 in A, 0.5578 in B/C. The half-time and $b$ swap together as a pair.

Pattern at a glance: **B** changes TC1 + TC6-8 + TC13 (4 compartments). **C** changes TC1 + TC5-15 (12 compartments). TC2-4 and TC16 are identical across all three variants. Smaller $a$ = more conservative (lower M-value at any depth).

The TC1 pairing is immutable — half-time and $b$ swap together when the variant changes. `Variant::compartments` starts from the shared tables and exchanges both at once:

```rust
// src/model.rs
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Variant {
    /// The original experimental values.
    A,
    /// For printed tables.
    B,
    /// For dive computers.
    C,
}

/// One tissue compartment with its nitrogen parameters.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Compartment {
    /// 1 (fastest) to 16 (slowest).
    pub id: usize,
    pub half_time: Minutes,
    pub a: Bar,
    pub b: f64,
}

pub fn compartments(self) -> [Compartment; COMPARTMENT_COUNT] {
    let a = match self {
        Variant::A => A_FOR_A,
        Variant::B => A_FOR_B,
        Variant::C => A_FOR_C,
    };
    let mut compartments = std::array::from_fn(|i| Compartment {
        id: i + 1,
        half_time: Minutes(HALF_TIMES[i]),
        a: Bar(a[i]),
        b: B[i],
    });
    // Only ZH-L16A keeps the original 4 min first compartment
    if self == Variant::A {
        compartments[0].half_time = Minutes(4.0);
        compartments[0].b = 0.5050;
    }
    compartments
}
```

## Rate constant

The exponential loading/unloading rate follows directly from the half-time:

$$k = \frac{\ln 2}{T_{1/2}}$$

```rust
// src/physics.rs
fn rate_constant(half_time: Minutes) -> f64 {
    std::f64::consts::LN_2 / half_time.0
}
```

Used by [Model-02-Haldane-Equation](Model-02-Haldane-Equation.md) and [Model-03-Schreiner-Equation](Model-03-Schreiner-Equation.md) equations.

## Bühlmann a/b — where they come from

Tabulated in `src/model.rs` rather than computed at runtime, but they follow Baker's half-time formulas (see [References](References.md#24-erik-baker--gradient-factors-articles)):

$$a = 2 \cdot T_{1/2}^{-1/3} \quad (\text{bar}) \qquad b = 1.005 - T_{1/2}^{-1/2}$$

These give the **ZH-L16A** (experimental) values exactly. The **B** and **C** variants share A's $b$ values for TC2–TC16 (TC1 has its own pairing) and selectively lower the $a$ coefficient on a subset of compartments to produce tables / computer firmware that proved more conservative in practice. See the table above for which compartments differ in B vs. C.

See also: [Sandbox: M-Values](https://decotheory.eu/sandbox/m-values.html), whose bottom playground visualizes these formulas alongside the 16 stored compartment values — toggling between A and C lifts the adjusted dots off the analytical curves.

## Variant semantics

| Variant | Purpose | Conservatism |
|---------|---------|--------------|
| ZH-L16A | Experimental (derived from formulas) | Least — found too permissive in middle compartments in use |
| ZH-L16B | Printed dive tables | More conservative $a$ for TC6–8 and TC13 |
| ZH-L16C | Dive computers (**DecoJS default**) | Most conservative — lowered $a$ for TC5 through TC15 |

The library has no current variant: every calculation gets one in its `Settings`. The site keeps the choice in `js/tissueCompartments.js`, starts with ZH-L16C and sends it with every request.

## Runtime switching

On the site, `setZHL16Variant()` asks the library for the numbers of the new variant (`buildCompartments`), adds names and colours, and mutates the exported `COMPARTMENTS` array in place (no reassignment) so downstream modules holding a reference pick up the change:

```javascript
// js/tissueCompartments.js
export function setZHL16Variant(variant) {
    if (!Object.values(ZHL16_VARIANTS).includes(variant)) {
        console.warn(`Unknown ZH-L16 variant: ${variant}, defaulting to ZH-L16C`);
        variant = ZHL16_VARIANTS.C;
    }
    currentVariant = variant;
    const newCompartments = buildCompartments(variant);
    COMPARTMENTS.length = 0;
    COMPARTMENTS.push(...newCompartments);
}
```

Callers must recalculate any cached tissue loading after switching (the charts in `js/charts/MValueChart.js` do this on the variant-select handler).

## Color coding

Used by the M-value and profile charts for quick visual grouping:

- **Reds / oranges** (TC1–4): fast compartments
- **Greens** (TC5–8): medium-fast
- **Blues** (TC9–12): medium-slow
- **Purples / magentas** (TC13–16): slow

See [Model-04-M-Values](Model-04-M-Values.md) for how $a$ and $b$ are actually used to compute the M-value line.
