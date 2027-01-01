# Algo-01 — Ascent Simulation

> The code on this page is from [deco](https://github.com/matej-hron/deco), the Rust library that calculates everything on decotheory.eu since v0.6.350. The repository is private, so the parts that matter are quoted here. Depths, times and pressures are the types `Metres`, `Minutes` and `Bar`: thin wrappers around a number (`.0` takes it out) that stop the compiler from accepting one in place of another.

Replay a full dive waypoint array over all 16 ZH-L16 compartments and produce a time series of tissue pressures. This drives both chart rendering (the tissue-loading plot) and downstream ceiling computation.

## Entry point

```rust
// src/simulation.rs
/// A bend in the line of depth over time.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Waypoint {
    pub time: Minutes,
    pub depth: Metres,
    /// The gas breathed from here on. `None` means no change.
    pub gas: Option<Gas>,
}

/// The diver at one point in time.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Moment {
    pub time: Minutes,
    pub depth: Metres,
    pub gas: Gas,
    pub tissues: Tissues,
}

/// The dive every 10 seconds and at every waypoint, then the same for `surface_interval` on air.
///
/// Waypoints must be in time order.
pub fn simulate(
    waypoints: &[Waypoint],
    first_gas: Gas,
    surface_interval: Minutes,
    start: &Tissues,
    settings: &Settings,
) -> Vec<Moment> {
    let Some(last) = waypoints.last() else {
        return Vec::new();
    };
    let line = Line { waypoints, first_gas };
    let end = last.time.0 + surface_interval.0;
    let mut moments = Vec::new();
    let mut tissues = *start;
    let mut time = 0.0;
    while time <= end {
        let now = Moment {
            time: Minutes(time),
            depth: line.depth_at(time),
            gas: line.gas_at(time),
            tissues,
        };
        moments.push(now);

        let next = line.next_waypoint_after(time).min(time + STEP);
        tissues = step(
            &now,
            line.depth_at(next),
            line.gas_at(next),
            Minutes(next - time),
            settings,
        );
        time = next;
    }
    moments
}
```

`Settings` carry the air pressure at the surface and the water, so the same function serves sea level and
altitude, fresh and sea water.

The site calls it through `calculateTissueLoading()` (`js/deco/profile.js`), which asks the library for `loading`
and gives the charts curves by name: `timePoints`, `depthPoints`, `ambientPressures`, `alveolarN2Pressures`,
`n2Fractions`, `gasNames`, `gasSwitches` and `compartments[1..16].pressures`.

`STEP` is 10 seconds: that often a new `Moment` is added. Smaller steps do not meaningfully change the final tissue state — the Schreiner equation is exact for a constant rate, so the step only affects *where samples are taken for plotting*, not numerical accuracy.

## Initial tissue state

```rust
// src/model.rs
/// A rested diver. Always saturated on air: nobody breathes nitrox at the surface for days.
pub fn surface_saturated(environment: &Environment) -> Tissues {
    Tissues([alveolar_n2(environment.surface, AIR_N2); COMPARTMENT_COUNT])
}
```

The dive always starts from tissues saturated on **air**, whatever the first gas: nobody breathes nitrox at the surface for days before a dive. This matches decotengu, whose `START_P_N2` is 0.7902 for every bottom gas.

At sea level this evaluates to $(1.01325 - 0.0627) \cdot 0.7902 \approx 0.7510$ bar. All 16 compartments are initialized to the same value — reasonable because an extended surface interval at constant breathing gas equilibrates every half-time ($6 T_{1/2}$ closes 98.4 % of the gradient; even TC16's 635 min half-time reaches near-equilibrium within a few days).

### Repetitive dives

`simulate` starts from the tissues it is given. For a rested diver those are `Tissues::surface_saturated`, for a
repetitive dive the tissues left from the dive before, after the surface interval on air. `js/tripPlanner.js`
chains dives this way with `options.initialTissuePressures`, and `src/trip.rs` in the library does the same.

## Segment dispatch

A step without a depth change uses Haldane, every other step Schreiner. With a rate of exactly 0 both give the same result; the separate branch keeps the simple case simple.

```rust
// src/simulation.rs
fn step(from: &Moment, depth: Metres, gas: Gas, time: Minutes, settings: &Settings) -> Tissues {
    /// Bar per minute. Slower than this counts as staying at one depth.
    const STANDING_STILL: f64 = 0.0001;

    let leg = Leg {
        n2: from.gas.n2,
        settings,
    };
    let alveolar = leg.alveolar(from.depth);
    let ambient = |depth| settings.environment.ambient(depth).0;
    // On a step that ends with a gas switch, the average of both gases
    let n2 = (from.gas.n2 + gas.n2) / 2.0;
    let rate = (ambient(depth) - ambient(from.depth)) / time.0 * n2;
    leg.each(&from.tissues, |tissue, half_time| {
        if rate.abs() < STANDING_STILL {
            haldane(tissue, alveolar, time, half_time)
        } else {
            schreiner(tissue, alveolar, rate, time, half_time)
        }
    })
}
```

The threshold of `0.0001 bar/min` is tight enough that stop segments (rate exactly 0) always hit the Haldane branch. For an ascent at 10 m/min on air the alveolar rate is ≈ 0.79 bar/min — safely in the Schreiner branch.

## Waypoint-aware stepping

The loop does not simply advance by 10 s — it stops at the next waypoint if that comes sooner:

```rust
// src/simulation.rs
let next = line.next_waypoint_after(time).min(time + STEP);
tissues = step(
    &now,
    line.depth_at(next),
    line.gas_at(next),
    Minutes(next - time),
    settings,
);
time = next;

// …

pub(crate) fn next_waypoint_after(&self, time: f64) -> f64 {
    self.waypoints
        .get(self.reached(time))
        .map_or(f64::INFINITY, |waypoint| waypoint.time.0)
}

/// How many waypoints the diver has reached by `time`.
fn reached(&self, time: f64) -> usize {
    self.waypoints.partition_point(|waypoint| waypoint.time.0 <= time)
}
```

This guarantees each segment is driven by exactly one `(wp_i, wp_{i+1})` pair — no half-step spans a descent/level boundary, which would blur the rate into something neither Haldane nor Schreiner models exactly.

## Gas switches

A waypoint may name a gas, which is breathed from there on; without one nothing changes:

```rust
// src/simulation.rs
pub(crate) fn gas_at(&self, time: f64) -> Gas {
    if self.is_over(time) {
        return Gas::AIR;
    }
    let reached = &self.waypoints[..self.reached(time)];
    reached
        .iter()
        .rev()
        .find_map(|waypoint| waypoint.gas)
        .unwrap_or(self.first_gas)
}
```

Tissue pressure is continuous across a switch; only the alveolar target $P_{alv}$ changes. On the step that ends with the switch, `step` takes the average of both nitrogen fractions for the rate. See [Algo-05-Multi-Gas-Switching](Algo-05-Multi-Gas-Switching.md) for how these waypoints are produced.

## Surface interval

`surface_interval` adds time at 0 m *after* the final waypoint. The diver breathes air there whatever the last gas in the water: `is_over` in `gas_at` above, and `depth_at` returns 0 m in the same way. The site asks for 60 minutes unless told otherwise.

## Cross-references

- [Model-02-Haldane-Equation](Model-02-Haldane-Equation.md) and [Model-03-Schreiner-Equation](Model-03-Schreiner-Equation.md) — the equations being dispatched.
- [Algo-06-Ceiling-Time-Series](Algo-06-Ceiling-Time-Series.md) — puts a ceiling on every moment.
- [Architecture](Architecture.md) — `calculateTissueLoading` is the main hot-path consumed by every chart component.
