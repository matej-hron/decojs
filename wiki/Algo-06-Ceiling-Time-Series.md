# Algo-06 — Ceiling Time Series

> The code on this page is from [deco](https://github.com/matej-hron/deco), the Rust library that calculates everything on decotheory.eu since v0.6.350. The repository is private, so the parts that matter are quoted here. Depths, times and pressures are the types `Metres`, `Minutes` and `Bar`: thin wrappers around a number (`.0` takes it out) that stop the compiler from accepting one in place of another.

A per-timepoint ceiling overlay for chart rendering. This is separate from deco scheduling — the scheduler computes stops, this computes what the ceiling *looks like* moment-by-moment so the chart can draw it as a red line approaching zero as deco proceeds.

## Entry point

```rust
// src/simulation.rs
/// The ceiling at every moment, with the gradient factor allowed there.
pub fn ceilings(moments: &[Moment], anchor: Metres, settings: &Settings) -> Vec<Metres> {
    moments
        .iter()
        .zip(gradient_factors(moments, anchor, settings))
        .map(|(moment, gf)| {
            let ceiling = moment.tissues.ceiling(settings.variant, gf, &settings.environment);
            ceiling.depth
        })
        .collect()
}
```

`moments` come from [Algo-01-Ascent-Simulation](Algo-01-Ascent-Simulation.md). 0 m is always the surface of the dive
site, also at altitude.

On the site the loop over the moments is still JavaScript: `calculateCeilingTimeSeriesDetailed()`
(`js/deco/ceiling.js`) asks the library for the formulas at every point, because the M-value chart also needs the
ceiling of every compartment. It returns `ceilingDepths`, `compartmentCeilings`, `gfValues` and the `pAnchor` it
used. The answers are the same as from the functions shown here; tests compare them.

## Algorithm

### 1. Find the anchor once

```rust
// src/simulation.rs
/// Where the gradient factor of a finished dive starts to grow, 0 m if it needed no decompression.
///
/// The schedule is worked out again from the end of the bottom phase. If the diver's stops don't follow it,
/// the last level they held counts instead. `gases` starts with the bottom gas.
pub fn anchor_of(
    moments: &[Moment],
    waypoints: &[Waypoint],
    gases: &[Gas],
    settings: &Settings,
) -> Result<Metres, StopTooLong> {
    /// Metres. This close to the deepest point still counts as the bottom.
    const BOTTOM: f64 = 0.5;
    const SAME: f64 = 1e-9;

    let deepest = moments
        .iter()
        .map(|moment| moment.depth.0)
        .fold(f64::NEG_INFINITY, f64::max);
    let Some(leaving) = moments.iter().rfind(|moment| (moment.depth.0 - deepest).abs() < BOTTOM) else {
        return Ok(Metres(0.0));
    };
    let schedule_from = |depth: Metres, moment: &Moment| {
        let deco_gases = gases.get(1..).unwrap_or_default();
        schedule(&moment.tissues, depth, moment.time, moment.gas, deco_gases, settings)
    };
    let planned = schedule_from(Metres(deepest), leaving)?;

    let holds: Vec<(Metres, Minutes)> = waypoints
        .windows(2)
        .filter(|pair| {
            let (arrival, departure) = (pair[0], pair[1]);
            arrival.time.0 >= leaving.time.0 - SAME
                && arrival.depth.0 > 0.0
                && (arrival.depth.0 - departure.depth.0).abs() <= SAME
                && departure.time > arrival.time
        })
        .map(|pair| (pair[0].depth, pair[1].time))
        .collect();
    let mut held: Vec<Metres> = holds.iter().map(|(depth, _)| *depth).collect();
    held.dedup();
    let mut stops: Vec<Metres> = planned.stops.iter().map(|stop| stop.depth).collect();
    stops.dedup();
    let Some((depth, left)) = holds.last().filter(|_| held != stops) else {
        return Ok(planned.anchor);
    };
    let distance = |moment: &&Moment| (moment.time.0 - left.0).abs();
    let nearest = moments.iter().min_by(|a, b| distance(a).total_cmp(&distance(b)));
    Ok(schedule_from(*depth, nearest.unwrap_or(leaving))?.anchor)
}
```

The anchor belongs to the ascent, to the tissues right before the diver starts up. If every moment looked for its
own, the drawn ceiling would disagree with the schedule. So the schedule is worked out once more from the **last**
moment near the deepest point, and its anchor counts for the whole dive.

A diver who held other stops than the calculated ones, for example in a profile drawn by hand, gets the anchor
from the last level they held.

### 2. The gradient factor at every moment

```rust
// src/simulation.rs
/// The gradient factor allowed at every moment: low until the ascent, then growing from the anchor up.
pub fn gradient_factors(moments: &[Moment], anchor: Metres, settings: &Settings) -> Vec<f64> {
    let Settings {
        environment,
        gf_low,
        gf_high,
        ..
    } = *settings;
    let mut ascending = false;
    let mut previous: Option<Metres> = None;
    moments
        .iter()
        .map(|moment| {
            ascending |= previous.is_some_and(|previous| moment.depth < previous);
            previous = Some(moment.depth);
            if anchor.0 == 0.0 {
                gf_high
            } else if !ascending {
                gf_low
            } else {
                let ambient = environment.ambient(moment.depth);
                gradient_factor_at(
                    ambient,
                    environment.ambient(anchor),
                    gf_low,
                    gf_high,
                    environment.surface,
                )
            }
        })
        .collect()
}
```

- A dive without an anchor uses $GF_{high}$ from start to end.
- Otherwise $GF_{low}$ counts until the ascent begins, and at the anchor and below it. Above the anchor the factor grows towards $GF_{high}$.

### 3. The ceiling

`Tissues::ceiling` takes the deepest ceiling of the 16 compartments at that gradient factor, see
[Model-04-M-Values](Model-04-M-Values.md#ceiling--the-shallowest-safe-ambient-pressure).

## Three different ceilings, and why they disagree

This is the single most common source of confusion in the codebase, so it is
documented here rather than rediscovered. Three places in DecoJS compute
something called "the ceiling", and they deliberately do **not** agree.

| # | Where | GF evaluated at | Answers |
|---|---|---|---|
| 1 | `ceilings` (profile + tissue-loading chart) | the **diver's own** ambient pressure | "how shallow could I be *right now*?" |
| 2 | The stop loop (`stop_and_rise`) | the **next stop's** ambient pressure | "may I leave this stop for the next one?" |
| 3 | The M-value / GF corridor in the P–P plane | every pressure along the ramp at once | "where does my tissue point cross the corridor line?" |

### 1 vs 2 — the same convention, one step apart

Both take a GF *from a depth* and then ask for the plain ceiling at that GF:

```rust
// src/algorithm/schedule.rs
let next = Metres(to_tenths(self.depth.0 - style.spacing()).max(0.0));
let gf = self.gradient_factor(next);
// …
let ceiling = self.ceiling(gf);
if ceiling.depth <= next { /* go up */ }
```

The only difference is *which* depth. The chart uses where the diver is; the
scheduler uses where the diver wants to go — one stop shallower, hence a
slightly higher GF, hence a slightly shallower ceiling. **The chart is therefore
one stop-step more conservative than the scheduler during ascent.**

Consequences, measured on nine profiles (31/29, 30/30, 45/25, 40/20, 18/60,
50/20, 20/40, 30/20, 55/15, GF 20/80 to 40/85):

- During descent and bottom time there is no ramp yet — both sit at $GF_{low}$,
  so the two agree exactly.
- Leaving a stop, the drawn ceiling steps up by 1.0 to 1.6 m in one sample.
  That step is the GF changing, not the tissues.
- On two of the nine profiles the drawn ceiling briefly sits *below* the
  diver's own scheduled stop — 0.17 m on 30 m / 30 min GF 30/80 and 0.01 m on
  50 m / 20 min GF 20/80. This is the same one-step offset, not a violation of
  the schedule.

These are known and accepted. Do not "fix" them by moving the chart onto the
scheduler's next-stop GF: the chart would then draw a ceiling for a depth the
diver has not reached.

### 1 vs 3 — a definition difference, not a bug

The corridor in the P–P plane is the straight line from
$(p_{anchor}, GF_{low})$ to $(p_{surface}, GF_{high})$. Reading a ceiling off it
means solving for the pressure where the tissue's tolerance curve meets that
line — i.e. applying the ramp at *every* pressure, including pressures the diver
never ascended to.

This function does not do that. Until ascent begins it holds $GF_{low}$ flat
(`!ascending` above). On the reference dive
31 m / 29 min, air, GF 30/80 at the end of the bottom phase:

| | ceiling at t = 29 min |
|---|---|
| this function (flat $GF_{low}$) | 13.02 m |
| corridor intersection (ramp applied everywhere) | 10.06 m |

Roughly 3 m apart, and the corridor value is the *shallower*, more liberal one.

The flat-$GF_{low}$ reading is kept because the corridor reading is
retro-causal: `pAnchor` exists only because of an ascent that has not happened
yet, so at t = 9.9 min the corridor would show a 0.00 m ceiling while the
diver's actual obligation under their own $GF_{low}$ is 7.27 m. A ceiling line
that drops when you add bottom time is worse than one that disagrees with a
second chart.

If you are comparing the profile chart against the M-value chart and the numbers
differ by a couple of metres during the bottom phase, this is why. It is
expected.

## Pre-ascent behavior

For a decompression profile with a real anchor, descent and bottom time use
$GF_{low}$. For a direct-ascent profile there is no GF ramp, so the complete
time series uses $GF_{high}$. The displayed value is an instantaneous ceiling
for the tissue state at that sample; it does not predict the additional
on/off-gassing that will occur during a future ascent.

## Visual output

- **DiveProfileChart** (`js/charts/DiveProfileChart.js`) takes `ceilingDepths` and draws a red line. Above the depth curve = safe; crossing the depth curve = violation.
- **MValueChart** (`js/charts/MValueChart.js`) uses `compartmentCeilings[compId]` to color-code each compartment's ceiling individually, so the user can see which tissue is leading.

## Consistency with the scheduler

`DiveProfileChart` gets the anchor from the schedule through
`calculateChartGFAnchor` and passes it on as `providedPAnchor`, so the profile overlay, M-value chart, GF chart, and audit
all agree about **whether a ramp exists and where it is anchored**.

They do not all produce the same ceiling *value* — see
[Three different ceilings](#three-different-ceilings-and-why-they-disagree)
above. Shared anchor, different readings off it.


## Cross-references

- [Algo-01-Ascent-Simulation](Algo-01-Ascent-Simulation.md) — where the moments come from.
- [Algo-03-First-Stop-Ramped-GF](Algo-03-First-Stop-Ramped-GF.md) — how the anchor is found.
- [Algo-04-Deco-Stop-Loop](Algo-04-Deco-Stop-Loop.md) — the schedule the anchor belongs to.
- [Model-05-Gradient-Factors](Model-05-Gradient-Factors.md) — the ramp between both gradient factors.
