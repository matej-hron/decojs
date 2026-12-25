# Algo-03 — First Stop and the GF Ramp Anchor

> The code on this page is from [deco](https://github.com/matej-hron/deco), the Rust library that calculates everything on decotheory.eu since v0.6.350. The repository is private, so the parts that matter are quoted here. Depths, times and pressures are the types `Metres`, `Minutes` and `Bar`: thin wrappers around a number (`.0` takes it out) that stop the compiler from accepting one in place of another.

Before looking for an anchor, the library tries a direct ascent to the surface on
the bottom gas and checks the surfaced tissues at $GF_{high}$. A successful
ascent is an NDL dive and has `anchorDepth = 0`.

If that ascent fails, the algorithm finds the first **decompression level** and
uses it as the GF-ramp anchor. Standard mode uses Decotengu-style iterative
3 m ceiling steps and therefore holds at the anchor for at least one minute.
Adaptive and continuous study modes can assign zero waiting time to the anchor;
their first recorded stop can therefore be shallower.

## Convention

The library follows the standard Baker GF convention:

> The first stop is the shallowest stop-grid depth at which the dive ceiling at $GF_{low}$ — the maximum ceiling across all 16 compartments — is satisfied after a simulated ascent from current depth.

`pAnchor` is the ambient pressure at that level. Below it the active GF is clamped at $GF_{low}$; above it the GF ramps linearly to $GF_{high}$ at the surface (see [Model-05-Gradient-Factors](Model-05-Gradient-Factors.md)).

## The search

```rust
// src/algorithm/schedule.rs
/// Depth of the first stop, or 0 m when the diver can go straight up at the high gradient factor.
fn find_first_stop(
    tissues: &Tissues,
    from: Metres,
    gas: Gas,
    switch_points: &[GasSwitch],
    settings: &Settings,
    mut record: impl FnMut(DecisionKind),
) -> Metres {
    let bottom = Leg { n2: gas.n2, settings };
    let ceiling = bottom.direct_ascent(tissues, from);
    record(DecisionKind::DirectAscent { ceiling });
    if ceiling.depth.0 == 0.0 {
        return Metres(0.0);
    }
    let spacing = settings.policy.stop_style.spacing();
    let level_below = |ceiling: Ceiling| ((ceiling.depth.0 - SAME_DEPTH) / spacing).ceil() * spacing;
    let ceiling_on_reaching = |level: f64| {
        let arrived = rise_through_switches(tissues, from, Metres(level), gas, switch_points, settings);
        bottom.ceiling(&arrived, settings.gf_low)
    };

    if settings.policy.stop_style == StopStyle::Standard {
        // Go up from level to level until the ceiling no longer allows a shallower one
        let level_below = |ceiling: Ceiling| level_below(ceiling).min(from.0).max(0.0);
        let ceiling = bottom.ceiling(tissues, settings.gf_low);
        let mut level = level_below(ceiling);
        record(DecisionKind::FirstStopCandidate {
            ceiling,
            level: Metres(level),
        });
        while level > 0.0 {
            let ceiling = ceiling_on_reaching(level);
            let next = level_below(ceiling);
            let accepted = next >= level - SAME_DEPTH;
            record(DecisionKind::FirstStopCheck(FirstStopCheck {
                level: Metres(level),
                ceiling,
                ceiling_level: Metres(next),
                next: Metres(next),
                accepted,
            }));
            if accepted {
                break;
            }
            level = next;
        }
        return Metres(level);
    }
    // The shallowest level that can be reached in one go
    let mut level = 0.0;
    while level <= from.0 + SAME_DEPTH {
        let ceiling = ceiling_on_reaching(level);
        let accepted = ceiling.depth.0 <= level + SAME_DEPTH;
        let next = level + spacing;
        record(DecisionKind::FirstStopCheck(FirstStopCheck {
            level: Metres(level),
            ceiling,
            ceiling_level: Metres(level_below(ceiling)),
            next: Metres(next.min(from.0)),
            accepted,
        }));
        if accepted {
            return Metres(level);
        }
        level = next;
    }
    from
}
```

`record` keeps every step for the decision audit on the site and for `deco plan --explain`.

### Standard stops

Start from the ceiling at $GF_{low}$ on leaving the bottom, rounded down to the 3 m grid. Simulate the ascent to
that level and look at the ceiling again. Off-gassing on the way may allow a shallower level; then go on from
there. The first level where the rounded ceiling doesn't get shallower is the anchor, and the diver stays there at
least one minute.

### Adaptive and continuous stops

Go through the grid from the surface down. The first level that the diver can reach in one go with the ceiling at
$GF_{low}$ at or above it is the anchor.

The grid (`spacing`) is 3 m, and 0.1 m for continuous stops.

### Why "dive ceiling" and not "leading-compartment ceiling"

`Tissues::ceiling` takes the maximum across all 16 compartments. The compartment with the highest *instantaneous* GF is not always the same as the compartment with the deepest GF_low ceiling — the two can disagree, especially after a gas switch shifts which compartment is loading vs off-gassing. The convention takes the deepest of all per-compartment ceilings, so the diver isn't sent shallower than safe.

### Gas switches

The simulated ascents change gas on the way. A richer mix changes $f_{N_2}$ and with it the off-gassing, so an anchor computed on the bottom gas alone would be too deep.

```rust
// src/algorithm/schedule.rs
/// Tissues after an ascent without stops, changing gas at every switch point on the way.
fn rise_through_switches(
    tissues: &Tissues,
    from: Metres,
    to: Metres,
    gas: Gas,
    switch_points: &[GasSwitch],
    settings: &Settings,
) -> Tissues {
    let mut tissues = *tissues;
    let mut depth = from;
    let mut leg = Leg { n2: gas.n2, settings };
    for point in switch_points
        .iter()
        .filter(|point| point.depth < from && point.depth >= to)
    {
        tissues = leg.ascend(&tissues, depth, point.depth);
        depth = point.depth;
        leg.n2 = point.gas.n2;
    }
    leg.ascend(&tissues, depth, to)
}
```

### NDL pre-check

`bottom.direct_ascent` at the top checks the way to the surface at $GF_{high}$ before
either search. This prevents a non-zero GF Low anchor from being created
for a dive that can surface without any mandatory stop.

## Worked example

40 m on air, 25 min bottom time, $GF = 30/85$, standard stops. `deco plan 40 25 --gf 30/85 --explain` prints:

```text
Straight to the surface: not allowed, ceiling 6.3 m (compartment 3) there.
First stop, starting guess 18 m: ceiling 17.7 m (compartment 1) on leaving the bottom.
First stop at 18 m? ceiling 16.8 m (compartment 2) on arrival, the first stop is here.
```

- 16.8 m rounds to 18 m again, so the diver can't skip that level.
- $pAnchor = 1.01325 + 1.8 = 2.81$ bar.
- The stop loop then runs from 18 m, with the gradient factor rising from 0.30 there to 0.85 at the surface.

## Cross-references

- [Model-05-Gradient-Factors](Model-05-Gradient-Factors.md) — what $pAnchor$ does once it's been found.
- [Algo-04-Deco-Stop-Loop](Algo-04-Deco-Stop-Loop.md) — what happens from the first stop up.
- [Algo-05-Multi-Gas-Switching](Algo-05-Multi-Gas-Switching.md) — where the switch points come from.
