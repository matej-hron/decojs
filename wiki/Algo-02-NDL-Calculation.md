# Algo-02 — NDL Calculation

> The code on this page is from [deco](https://github.com/matej-hron/deco), the Rust library that calculates everything on decotheory.eu since v0.6.350. The repository is private, so the parts that matter are quoted here. Depths, times and pressures are the types `Metres`, `Minutes` and `Bar`: thin wrappers around a number (`.0` takes it out) that stop the compiler from accepting one in place of another.

The **No-Decompression Limit** is the maximum bottom time at a given depth such that the diver can ascend directly to the surface without triggering a mandatory deco stop. The library finds it by binary search.

## Entry point

```rust
// src/algorithm.rs
/// The no-decompression limit.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Ndl {
    /// Whole minutes from leaving the surface, descent included, and the compartment that sets the limit.
    Limited { minutes: u32, compartment: usize },
    /// So shallow that the diver never needs a stop.
    Unlimited,
}

/// How long a diver can stay at `depth` and still ascend straight to the surface.
pub fn ndl(depth: Metres, n2: f64, start: &Tissues, settings: &Settings) -> Ndl {
    match exact_ndl(depth, n2, start, settings) {
        Some(limit) => limit.rounded(),
        None => Ndl::Unlimited,
    }
}

/// An NDL before rounding down, for deciding whether a dive exceeds it.
pub struct ExactNdl {
    /// Since leaving the surface.
    pub time: Minutes,
    pub compartment: usize,
}
```

`start` are the tissues on leaving the surface: a rested diver, or the nitrogen left from earlier dives (see
[`js/ndlPreview.js`](Module-Reference.md#jsndlpreviewjs)). The `Settings` say how the surface pressure and the
water differ from sea level.

On the site `calculateNDL()` (`js/deco/schedule.js`) returns more forms of the same answer:

```javascript
{
  ndl: 20,                    // minutes from leaving the surface, rounded down for display
  ndlExact: 20.54,            // before rounding: use this for comparisons
  ndlAtDepth: 19,             // the same limit counted from arrival at depth, rounded down
  ndlAtDepthExact: 19.04,     // exact time at depth
  controllingCompartment: 3,  // the compartment that sets the limit
  descentTime: 1.5            // minutes to reach the depth at 20 m/min
}
```

`ndl` follows the convention of published dive tables (PADI, US Navy): it is the maximum **bottom time measured from leaving the surface**, so the descent is already included and `ndlExact === descentTime + ndlAtDepthExact`. It can therefore be compared with — or assigned straight to — a bottom time, with no correction. Subtracting `descentTime` before such a comparison counts the descent twice.

Two rounding rules follow from this:

- **Display** uses `ndl` (whole minutes, rounded down) — that is what a diver would write into a plan.
- **Classification** (does this dive need decompression?) uses the exact limit. Using the floored value as a threshold would push the last fraction of a minute into the decompression branch, which then has no stop to schedule.

`ndlAtDepth` remains available for anything that genuinely reasons about the bottom phase alone.

## Why $GF_{high}$

NDL asks whether the diver can ascend directly to the surface without waiting.
There is no first decompression stop and therefore no anchor at which
$GF_{low}$ could apply. The ascent is simulated on the bottom gas and the
surfaced tissues are checked against $GF_{high}$, matching Decotengu's
`_ndl_ascent` path.

```rust
// src/algorithm.rs
/// The ceiling on reaching the surface without a stop. At 0 m the dive needs no decompression.
fn direct_ascent(&self, tissues: &Tissues, from: Metres) -> Ceiling {
    self.ceiling(&self.ascend(tissues, from, Metres(0.0)), self.settings.gf_high)
}
```

Only when this direct ascent fails does the decompression scheduler find a
$GF_{low}$ anchor and construct the ramp to $GF_{high}$.

## Method — binary search

```rust
// src/algorithm.rs
/// The NDL to a fraction of a second, or `None` when there is no limit.
pub fn exact_ndl(depth: Metres, n2: f64, start: &Tissues, settings: &Settings) -> Option<ExactNdl> {
    /// Minutes. Far finer than the whole minutes we report.
    const SEARCH_PRECISION: f64 = 0.001;

    if depth.0 <= 0.0 {
        return None;
    }
    let dive = Leg { n2, settings };
    let descent = Minutes(depth.0 / settings.policy.descent_speed);
    let arrived = dive.travel(start, Metres(0.0), depth, descent);
    let surfaced_after = |time: f64| dive.direct_ascent(&dive.stay(&arrived, depth, Minutes(time)), depth);
    let needs_stop = |time: f64| surfaced_after(time).depth.0 > 0.0;

    if needs_stop(0.0) {
        return Some(ExactNdl {
            time: Minutes(0.0),
            compartment: surfaced_after(0.0).compartment,
        });
    }
    let mut too_long = settings.policy.ndl_search_limit.0;
    if !needs_stop(too_long) {
        return None;
    }
    let mut allowed = 0.0;
    while too_long - allowed > SEARCH_PRECISION {
        let middle = (allowed + too_long) / 2.0;
        if needs_stop(middle) {
            too_long = middle;
        } else {
            allowed = middle;
        }
    }
    Some(ExactNdl {
        time: Minutes(descent.0 + allowed),
        compartment: surfaced_after(allowed).compartment,
    })
}
```

The descent at 20 m/min is simulated once with Schreiner (`travel`). That gives the tissues at the start of the
time at depth.

For each candidate $t$, apply Haldane at depth, simulate the complete ascent
with Schreiner, then check the surfaced tissues at $GF_{high}$. The search
stops at 0.001 min, so the exact limit and the decision whether a dive needs stops
cannot disagree. The upper bound is 300 min (5 h), `ndl_search_limit` in the policy.

Two early exits bracket the search:
- If the diver needs a stop right after the descent, the limit is 0 (very deep dive — descent alone triggers deco).
- If 5 h are still fine, there is no limit: `None`, which becomes `Ndl::Unlimited` and `Infinity` on the site (very shallow — NDL is effectively unbounded).

## Worked example

30 m on air:

- Descent: 30 m at 20 m/min = 1.5 min. Schreiner loads all 16 tissues.
- At every binary-search candidate, simulate the 3-minute ascent to surface.
- $GF_{high}=1.00$ gives `ndl = 20` min.
- $GF_{high}=0.85$ gives `ndl = 15` min.
- $GF_{high}=0.80$ gives `ndl = 13` min.

These whole-minute values match Decotengu 0.14.1 for the same profile.

## The limit decides the plan

```rust
// src/planner.rs
let rested = Tissues::surface_saturated(&settings.environment);
let limit = exact_ndl(dive.depth, dive.bottom_gas.n2, &rested, settings);
let ndl = limit.as_ref().map_or(Ndl::Unlimited, |limit| limit.rounded());
let within_ndl = limit.is_none_or(|limit| dive.bottom_time <= limit.time);
```

Bottom time and limit both run from leaving the surface, so they compare directly. The site makes the same
decision in `generateDecoProfile()` (`js/diveSetup.js`): within the limit, with one gas and a rested diver, it
draws a dive without stops. In every other case it asks for the full schedule, which checks the direct ascent at
$GF_{high}$ again before it looks for an anchor.

## Cross-references

- [Algo-03-First-Stop-Ramped-GF](Algo-03-First-Stop-Ramped-GF.md) — what happens when NDL is exceeded.
- [Model-04-M-Values](Model-04-M-Values.md) — the ceiling equation.
- [Model-05-Gradient-Factors](Model-05-Gradient-Factors.md) — what the two gradient factors mean.
