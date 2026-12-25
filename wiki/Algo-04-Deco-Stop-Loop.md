# Algo-04 — Deco Stop Loop

> The code on this page is from [deco](https://github.com/matej-hron/deco), the Rust library that calculates everything on decotheory.eu since v0.6.350. The repository is private, so the parts that matter are quoted here. Depths, times and pressures are the types `Metres`, `Minutes` and `Bar`: thin wrappers around a number (`.0` takes it out) that stop the compiler from accepting one in place of another.

From the first stop inward to the surface, produce the list of mandatory stops: depth, duration, breathing gas.

## Entry point

```rust
// src/algorithm/schedule.rs
/// The ascent of a diver who leaves `depth` at `run_time` with these tissues, breathing `bottom_gas`.
pub fn schedule(
    tissues: &Tissues,
    depth: Metres,
    run_time: Minutes,
    bottom_gas: Gas,
    deco_gases: &[Gas],
    settings: &Settings,
) -> Result<Schedule, StopTooLong> {
    let switch_points = switch_points(deco_gases, settings);
    let mut decisions = Vec::new();
    let anchor = find_first_stop(tissues, depth, bottom_gas, &switch_points, settings, |kind| {
        decisions.push(Decision { run_time, kind });
    });
    let mut ascent = Ascent {
        settings,
        switch_points: &switch_points,
        tissues: *tissues,
        depth,
        run_time: run_time.0,
        gas: bottom_gas,
        done: Schedule {
            anchor,
            stops: Vec::new(),
            switches: Vec::new(),
            decisions,
        },
    };
    ascent.rise_to(anchor)?;
    while ascent.depth.0 > 0.0 {
        ascent.stop_and_rise()?;
    }
    Ok(ascent.done)
}

#[derive(Debug, Clone, PartialEq)]
pub struct Schedule {
    /// The first stop, where the gradient factor starts to grow from low to high. 0 m when the diver can
    /// go straight up.
    pub anchor: Metres,
    /// Deepest first. Without decompression these are only the holds for switching gas.
    pub stops: Vec<Stop>,
    pub switches: Vec<GasSwitch>,
    pub decisions: Vec<Decision>,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Stop {
    pub depth: Metres,
    pub time: Minutes,
    pub gas: Gas,
}
```

`Ascent` is the diver on the way up: tissues, depth, run time, gas and the schedule written so far. On the site
`generateDecoSchedule()` (`js/deco/schedule.js`) asks for this and adds `pAnchor`, `totalTime` and
`totalAscentTime`.

Everything that is a choice rather than a fact is a named field of the policy:

```rust
// src/algorithm.rs
/// The choices behind the numbers, as decotheory.eu makes them.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Policy {
    /// Metres per minute.
    pub descent_speed: f64,
    /// Metres per minute.
    pub ascent_speed: f64,
    /// A dive still within limits after this long at depth has no NDL.
    pub ndl_search_limit: Minutes,
    pub stop_style: StopStyle,
    /// A dive that needs longer than this at one stop is refused.
    pub longest_stop: Minutes,
    /// Oxygen pressure at which the diver may switch to a decompression gas.
    pub switch_pp_o2: Bar,
    /// Time spent at the switch depth for every gas switch.
    pub gas_switch_time: Minutes,
    pub safety_stop: Option<SafetyStop>,
    /// Leave every stop on a whole minute of run time. Only for [`StopStyle::Standard`].
    pub whole_minute_departures: bool,
}
```

The surface pressure and the water in `Settings` move the surface, the gradient factors, the switch depths and the
stop levels for dives at altitude. With `whole_minute_departures` the diver leaves every level only when the
ceiling is clear and the run time is a whole minute.

`StopStyle` has three values, `options.decoMode` on the site:

| Mode | Grid | Minimum stay | Purpose |
|---|---|---|---|
| `standard` | 3 m / 1 min | 1 min at every active level | Conventional staged schedule; default |
| `adaptive` | 3 m / 1 min | none | Study mode showing only mathematically required waits |
| `continuous` | 0.1 m / 0.1 min | none | Fine-grid study visualization |

The legacy `continuousDeco: true` input is still accepted and resolves to
`continuous`; missing or false legacy values resolve safely to `standard`.

## Decision audit

Every step is recorded as a `Decision` with the run time when it was made:

```rust
// src/algorithm/decisions.rs
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum DecisionKind {
    /// Can the diver go straight up? This is the ceiling on reaching the surface, 0 m if they can.
    DirectAscent {
        ceiling: Ceiling,
    },
    /// Where the search for the first stop begins: the level just below the ceiling at the bottom.
    FirstStopCandidate {
        ceiling: Ceiling,
        level: Metres,
    },
    FirstStopCheck(FirstStopCheck),
    GasSwitch {
        depth: Metres,
        gas: Gas,
        hold: Minutes,
        /// Switched on arriving at a stop level, not on the way to the first stop.
        at_stop_level: bool,
    },
    LeaveLevel(LeaveLevel),
}

/// The diver has waited long enough and goes up to `target`.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct LeaveLevel {
    pub depth: Metres,
    pub gas: Gas,
    pub target: Metres,
    /// Gradient factor allowed at `target`.
    pub target_gf: f64,
    pub waits: Waits,
    /// The ceiling when it was first checked, and the one that let the diver go.
    pub first_ceiling: Ceiling,
    pub last_ceiling: Ceiling,
}

/// What the time at one level was spent on.
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct Waits {
    pub gas_switch: f64,
    /// Up to the shortest stop.
    pub shortest_stop: f64,
    /// Until the ceiling cleared.
    pub ceiling: f64,
    /// Up to a whole minute of run time.
    pub whole_minute: f64,
    pub total: f64,
}
```

`Waits` says what the time at a level was spent on. The checks minute by minute are folded into one `LeaveLevel`
per level, so a long schedule doesn't bring a long list. `deco plan --explain` prints the decisions as sentences.
On the site `options.audit` adds them as `decisionAudit`, and the sandbox translates them when it draws them.

## High-level flow

```mermaid
flowchart TD
  A[Input: tissue state<br/>at bottom end] --> B[Compute gas switch points<br/>MOD, 3m grid, sorted deepest first]
  B --> C{Direct ascent<br/>passes GF High?}
  C -- yes --> E[Ascend direct,<br/>switch gases mid-ascent<br/>at their MODs]
  C -- no --> D[Find GF Low anchor<br/>for selected policy]
  D --> F[Ascend to first stop<br/>switching gases at MODs<br/>passed en route]
  F --> G[Stop loop: depth → 0<br/>one level at a time]
  G --> H[At each depth: check ceiling<br/>at destination GF]
  H -- ceiling ≤ next --> I[Record stop, ascend]
  H -- ceiling > next --> J[Haldane for<br/>one time step, recheck]
  J -- exceeds cap --> K[StopTooLong]
  I --> G
```

## Gas-switch points

```rust
// src/algorithm/schedule.rs
/// Deepest level where each decompression gas may be breathed, deepest first.
fn switch_points(gases: &[Gas], settings: &Settings) -> Vec<GasSwitch> {
    let spacing = settings.policy.stop_style.spacing();
    // A gas is rated with 1 bar at sea level, so only the difference from sea level counts
    let surface = 1.0 + (settings.environment.surface.0 - SEA_LEVEL.0);
    let mut points: Vec<GasSwitch> = gases
        .iter()
        .filter(|gas| gas.o2 > 0.0)
        .map(|gas| {
            let deepest =
                (settings.policy.switch_pp_o2.0 / gas.o2 - surface) / settings.environment.water.bar_per_metre();
            GasSwitch {
                depth: Metres(((deepest / spacing).floor() * spacing).max(0.0)),
                gas: *gas,
            }
        })
        .collect();
    points.sort_by(|a, b| b.depth.0.total_cmp(&a.depth.0));
    points
}
```

The result is every decompression gas with the deepest level of the stop grid where it may be breathed, deepest first. The search for the first stop and the stop loop both use it. The site leaves out gases with an impossible mix before it asks.

## Ascent to first stop, with mid-ascent switches

The ascent to the first stop is not a single Schreiner segment — it is split at every gas-switch depth between the bottom and the first stop. This matters for richer deco gases that may be breathed below the first stop; e.g., air bottom + EAN50, dive to 40 m, first stop at 18 m — EAN50 gets switched in at 21 m, so the 40 → 21 m and 21 → 18 m segments use different $f_{N_2}$.

```rust
// src/algorithm/schedule.rs
/// Goes up without decompression stops, switching gas on the way.
fn rise_to(&mut self, target: Metres) -> Result<(), StopTooLong> {
    for point in self.switch_points {
        if point.depth >= self.depth || point.depth < target {
            continue;
        }
        self.ascend(point.depth);
        if self.switch_to_better_gas(false) && self.settings.policy.gas_switch_time.0 > 0.0 {
            self.hold_after_switch(target)?;
        }
    }
    self.ascend(target);
    Ok(())
}
```

## First stop policy

Standard stops follow Decotengu's staged convention, adaptive and continuous stops look for the shallowest level that can be reached in one go. See [Algo-03-First-Stop-Ramped-GF](Algo-03-First-Stop-Ramped-GF.md#the-search).

## The stop loop

```rust
// src/algorithm/schedule.rs
/// Waits at this level until the ceiling clears the next one, then goes there.
fn stop_and_rise(&mut self) -> Result<(), StopTooLong> {
    let policy = &self.settings.policy;
    let style = policy.stop_style;
    let next = Metres(to_tenths(self.depth.0 - style.spacing()).max(0.0));
    let gf = self.gradient_factor(next);

    let mut waits = Waits::default();
    let mut first_ceiling = None;
    let last_ceiling = loop {
        if self.switch_to_better_gas(true) && policy.gas_switch_time.0 > 0.0 {
            self.wait(policy.gas_switch_time.0);
            waits.gas_switch += policy.gas_switch_time.0;
            waits.total += policy.gas_switch_time.0;
        }
        if waits.total < style.shortest_stop() {
            let missing = style.shortest_stop() - waits.total;
            self.wait(missing);
            waits.shortest_stop += missing;
            waits.total = style.shortest_stop();
        }
        let ceiling = self.ceiling(gf);
        first_ceiling.get_or_insert(ceiling);
        if ceiling.depth <= next {
            let missing = self.to_whole_minute();
            if missing == 0.0 {
                break ceiling;
            }
            self.wait(missing);
            waits.whole_minute = to_tenths(waits.whole_minute + missing);
            waits.total = to_tenths(waits.total + missing);
            // The extra time can load slow tissues, so check the ceiling again
            continue;
        }
        self.wait(style.time_step());
        waits.ceiling = to_tenths(waits.ceiling + style.time_step());
        waits.total = to_tenths(waits.total + style.time_step());
        if waits.total > policy.longest_stop.0 {
            return Err(self.too_long());
        }
    };
    self.record(DecisionKind::LeaveLevel(LeaveLevel {
        depth: self.depth,
        gas: self.gas,
        target: next,
        target_gf: gf,
        waits,
        first_ceiling: first_ceiling.unwrap_or(last_ceiling),
        last_ceiling,
    }));
    if waits.total > 0.0 {
        self.add_stop(waits.total);
    }
    self.ascend(next);
    Ok(())
}
```

At every level:

- The gradient factor is the one allowed at the **next** level, not here. It grows towards the surface, and the question is "may I go there now?".
- A better gas is taken first. The time it takes counts towards the shortest stop; it is not added twice.
- With standard stops the diver then stays until one minute has passed.
- If the ceiling at that gradient factor is at or above the next level, the diver goes up. Off-gassing during the short ascent is not counted in advance. Otherwise they wait one step (1 min, or 0.1 min for continuous stops) and look again.
- With whole-minute departures the wait goes on to the next whole minute, and the ceiling is checked once more: extra time at depth can load slow tissues.
- With adaptive and continuous stops a level is written down only if the diver waited there. The first stop in the list can therefore be shallower than the anchor.

## Safety cap

```rust
// src/algorithm/schedule.rs
/// One stop would take longer than the policy allows: the gases or gradient factors don't suit the dive.
#[derive(Debug, Clone, PartialEq)]
pub struct StopTooLong {
    pub depth: Metres,
    pub limit: Minutes,
    pub stops_so_far: Vec<Stop>,
}
```

If a single stop exceeds 300 min (`longest_stop`), the answer is this error instead of a schedule. The site turns it into a `DecoCapExceededError`. This is the algorithm's way of flagging "this profile is outside the usable domain" — typically the GF is too aggressive for the exposure, or the chosen gas cannot off-gas this tissue fast enough. Callers should surface the error rather than present a silently-truncated plan.

## Worked example

40 m air + EAN50 deco, 25 min bottom, $GF = 30/85$.

- Gas switch points: EAN50 at $\mathrm{ppO_2} = 1.6$ → 22 m → 21 m on the grid.
- First stop at 18 m, `pAnchor = 2.81 bar`.
- Ascent 40 → 21 m on air, switch to EAN50, 21 → 18 m on EAN50.
- Stops on EAN50: 18 m/1, 15 m/1, 12 m/1, 9 m/1, 6 m/4, 3 m/9.
- 17 min of stops and 4 min of ascent: at the surface 21 min after leaving the bottom.

`deco plan 40 25 --gf 30/85 --deco ean50 --explain` prints it with every decision.

Stop durations commonly grow toward the surface as the controlling compartment
shifts toward slower tissues, but monotonic growth is not an algorithmic
invariant. Gas changes, compartment changes, and one-minute rounding can produce
an equal or locally shorter shallower stop.

With whole-minute departures a stop may include a fractional
alignment wait (for example 1.7 min after arriving at a stop at runtime 34.3).
The Sandbox instead keeps the legacy whole-minute model stops and applies a
presentation-only practical runtime convention: moves after a stop at the
planner's `ASCENT_SPEED` (10 m/min, 18 seconds per 3 m, as in the profile chart),
with ascent runtimes rounded UP to whole minutes so a printed departure is never
earlier than the model's. Adaptive and
Continuous study modes do not use departure alignment.

## Cross-references

- [Algo-03-First-Stop-Ramped-GF](Algo-03-First-Stop-Ramped-GF.md) — how the first stop is found.
- [Algo-05-Multi-Gas-Switching](Algo-05-Multi-Gas-Switching.md) — how a gas is chosen.
- [Model-05-Gradient-Factors](Model-05-Gradient-Factors.md) — the ramp the loop asks at every level.
- [References](References.md#41-decotengu-primary-reference-implementation) — stop-termination follows decotengu's convention; the 3900-scenario cross-check passes 100 % within ±5 min, mean diff 0.6 min.
