# Model-05 — Gradient Factors

> The code on this page is from [deco](https://github.com/matej-hron/deco), the Rust library that calculates everything on decotheory.eu since v0.6.350. The repository is private, so the parts that matter are quoted here. Depths, times and pressures are the types `Metres`, `Minutes` and `Bar`: thin wrappers around a number (`.0` takes it out) that stop the compiler from accepting one in place of another.

Bühlmann M-values represent the DCS-threshold supersaturation. Diving right up to M is "on the line" — any error, poor perfusion, or individual susceptibility and you cross over. **Gradient Factors** (Erik Baker, 1998; see [References](References.md#24-erik-baker--gradient-factors-articles)) add a configurable safety margin by treating the supersaturation budget as a fraction of the raw Bühlmann allowance. `GF 100/100` means Bühlmann-native. `GF 30/70` means deeper first stops (30% of the supersaturation budget used when the first stop triggers) and a more conservative surfacing (only 70% used at the surface).

## Two-parameter form

- $GF_{low}$: fraction of the supersaturation budget permitted at the **first stop depth**.
- $GF_{high}$: fraction permitted at the surface.

Between first stop and surface, the active GF is linearly interpolated. At and below the first stop depth, $GF = GF_{low}$. At and above the surface, $GF = GF_{high}$.

## DecoJS storage convention

The UI, the dive-setup JSON and the requests to the library store GF as **percent**; the formulas use **fractions**. Conversion happens at the boundary.

The defaults are 100 % for both.

```rust
// src/algorithm.rs
/// Everything a calculation depends on besides the dive itself.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Settings {
    pub variant: Variant,
    /// Gradient factor allowed at the first stop, 1.0 = 100 %. The NDL doesn't use it.
    pub gf_low: f64,
    /// Gradient factor allowed on reaching the surface, 1.0 = 100 %.
    pub gf_high: f64,
    pub environment: Environment,
    pub policy: Policy,
}
```

Every function of the library core and of `decoModel.js` that takes a `gf` expects the 0–1 form.

## Where the ramp is anchored

DecoJS first attempts a direct ascent checked at $GF_{high}$. If it succeeds,
the dive has no decompression anchor. Otherwise `pAnchor` is the ambient
pressure of the first decompression level: the shallowest stop-grid depth
(3 m grid, or 0.1 m in continuous-deco mode) that the dive ceiling at
$GF_{low}$ allows after a simulated ascent.

That depth depends on the actual tissue state at the moment ascent would begin, so two dives with the same maximum depth but different bottom times produce different `pAnchor` values — which is the intended behaviour, since their ascent ceilings genuinely differ.

At ambient pressures $\ge p_{anchor}$ the active GF is clamped at $GF_{low}$. From $p_{anchor}$ up to the surface it ramps linearly to $GF_{high}$.

The M-value and GF charts obtain this anchor from the same scheduler decision.
When the direct ascent passes, they therefore show neither a `pAnchor` marker
nor a GF Low-to-GF High corridor; no decompression ramp exists for that profile.

## How the anchor is found

`first_stop` answers for an ascent on one gas, `schedule` also counts with gas switches on the way. Both use
the same search:

```rust
// src/algorithm/schedule.rs
/// Where the first stop of an ascent on one gas would be, or 0 m when the diver can go straight up.
pub fn first_stop(tissues: &Tissues, depth: Metres, gas: Gas, settings: &Settings) -> Metres {
    find_first_stop(tissues, depth, gas, &[], settings, |_| {})
}
```

The answer is a depth, 0 m when the diver can go straight up. `pAnchor` is the ambient pressure there. The
search itself, step by step, is in [Algo-03-First-Stop-Ramped-GF](Algo-03-First-Stop-Ramped-GF.md).

## Interpolation

Once `pAnchor` is fixed, the GF at any ambient pressure is:

$$GF(P_{amb}) = \begin{cases} GF_{low} & P_{amb} \ge p_{anchor} \\ GF_{low} + (GF_{high} - GF_{low}) \cdot \dfrac{p_{anchor} - P_{amb}}{p_{anchor} - p_{surface}} & p_{surface} < P_{amb} < p_{anchor} \\ GF_{high} & P_{amb} \le p_{surface} \end{cases}$$

```rust
// src/model.rs
/// The gradient factor at `ambient`: low at the anchor and deeper, high at the surface, a straight line between.
pub fn gradient_factor_at(ambient: Bar, anchor: Bar, low: f64, high: f64, surface: Bar) -> f64 {
    if ambient >= anchor {
        low
    } else if ambient <= surface {
        high
    } else {
        low + (anchor.0 - ambient.0) / (anchor.0 - surface.0) * (high - low)
    }
}
```

`surface` is 1.01325 bar at sea level and the local air pressure at altitude, so GF High is reached at the
actual dive-site surface rather than at sea level.

## Visual — the GF corridor

The GFChart (`js/charts/GFChart.js`) renders the ramp as a shaded band:

- Left edge at `pAnchor`, height = $GF_{low}$.
- Right edge at the surface, height = $GF_{high}$.
- Linear ramp between.
- Per-compartment tissue trails show how each compartment's instantaneous GF evolved through the dive. Negative trails represent undersaturation. The black **Highest GF** envelope follows the largest positive instantaneous GF; it is not labeled as the controlling tissue because the compartment with the deepest GF-adjusted ceiling can differ.
- Each current tissue point carries its compartment number inside the coloured marker, so overlapping points remain identifiable without relying on hover text. On sufficiently wide charts, a table on the right ranks visible supersaturated tissues by their current instantaneous GF. Negative GF values remain available in the plot but are omitted from the ranking because they represent undersaturation rather than a decompression constraint.

The M-value chart renders the same ramp projected onto the P-P diagram: a segment from `(pAnchor, M_adj at GF_low)` to `(1.0 bar, M_adj at GF_high)`. Its `T` ruler evaluates fixed GF Low/High references and solves the horizontal tissue-pressure intersection with this ramp. The solution returns both the tolerated ambient pressure and the interpolated GF at that pressure.

Both P-P charts show a separate information icon next to **Anchor pressure**.
Hovering or focusing the icon explains that it is the ambient pressure at the
deepest decompression stop: GF Low applies there and the ramp starts toward GF
High at the surface. The icon is independent of the clickable legend item, so
opening its help does not hide the anchor line.

## Gas-switch wrinkle

During ascent, switching from back gas to a richer deco mix abruptly changes $P_{alv}$. The search therefore simulates every ascent with the switches on the way, deepest first; otherwise the ceiling on arrival would be computed as if the diver kept the back gas and come out too deep. See [Algo-04-Deco-Stop-Loop](Algo-04-Deco-Stop-Loop.md#gas-switch-points).

## Why the convention matters

Two implementation choices show up in the GF literature:

1. Anchor at the unrounded GF_low ceiling depth.
2. Anchor at the rounded first-stop depth (this is what DecoJS does, what decotengu does, and what dive computers ship).

DecoJS originally used (1); aligning with (2) brought the 3900-scenario decotengu cross-check from 69% pass / 6.1 min mean error to 100% pass / 0.6 min mean error. See [Validation-and-Testing](Validation-and-Testing.md#decotengu-cross-check).

## Worked example

40 m dive on air, 25 min bottom time, GF 30/85, ZH-L16C.

1. The descent (2 min) and 23 min at 40 m load the tissues.
2. Going straight up is not allowed: the ceiling on reaching the surface at $GF_{high}$ would be 6.3 m.
   At $GF_{low}$ the ceiling at the bottom is 17.7 m, so the search starts at 18 m. On arrival there the
   ceiling is 16.8 m, which still rounds to 18 m: the first stop is **18 m**.
3. `pAnchor` = ambient pressure at 18 m = $1.01325 + 1.8 = 2.81$ bar.
4. At $P_{amb} \ge 2.81$ bar (18 m or deeper): $GF = 0.30$.
5. At surface ($P_{amb} = 1.01325$ bar): $GF = 0.85$.
6. Linear ramp between. E.g., at 6 m ($P_{amb} = 1.61$ bar): $GF = 0.30 + 0.55 \cdot (2.81 - 1.61)/(2.81 - 1.01) = 0.30 + 0.55 \cdot 0.667 \approx 0.67$.

The schedule has 6 stops, 30 min in total: 18 m/1, 15 m/1, 12 m/2, 9 m/3, 6 m/6, 3 m/17. The command line version of the library prints it with every decision: `deco plan 40 25 --gf 30/85 --explain`.

## Cross-references

- [Model-04-M-Values](Model-04-M-Values.md) — $M$, $M_{adj}$, and the ceiling equation that drives the first-stop search.
- [Algo-03-First-Stop-Ramped-GF](Algo-03-First-Stop-Ramped-GF.md) — the strict GF_low first-stop search and its role in the deco scheduler.
- [Algo-04-Deco-Stop-Loop](Algo-04-Deco-Stop-Loop.md) — how the loop uses the destination GF for ascent permission.
- [Algo-06-Ceiling-Time-Series](Algo-06-Ceiling-Time-Series.md) — how pAnchor is computed once and reused for the chart-overlay ceiling.
- [References](References.md#24-erik-baker--gradient-factors-articles) — Baker's original GF papers.
