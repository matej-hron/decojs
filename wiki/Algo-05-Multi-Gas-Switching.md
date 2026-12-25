# Algo-05 — Multi-Gas Switching

> The code on this page is from [deco](https://github.com/matej-hron/deco), the Rust library that calculates everything on decotheory.eu since v0.6.350. The repository is private, so the parts that matter are quoted here. Depths, times and pressures are the types `Metres`, `Minutes` and `Bar`: thin wrappers around a number (`.0` takes it out) that stop the compiler from accepting one in place of another.

Real technical dives carry one bottom gas plus one or more deco gases — EAN50 for shallow stops, pure O₂ for the last 6 m. This takes three steps: the maximum depth of every gas, the choice of a gas on the way up, and the waypoints that show the switches in the charts.

## MOD calculation

```rust
// src/physics.rs
/// Maximum operating depth in whole metres. Gases are usually rated with 1 bar at the surface.
pub fn max_operating_depth(o2: f64, max_pp_o2: Bar, surface: Bar, water: Water) -> Metres {
    let depth = (max_pp_o2.0 / o2 - surface.0) / water.bar_per_metre();
    // 1.6 / 0.5 gives 21.999…, which must still count as 22 m
    let nearest = depth.round();
    let tolerance = f64::EPSILON * depth.abs().max(1.0) * 4.0;
    Metres(if (depth - nearest).abs() <= tolerance {
        nearest
    } else {
        depth.floor()
    })
}
```

$$MOD = \left\lfloor \frac{p_{\mathrm{O_2,max}}/f_{\mathrm{O_2}} - p_{\mathrm{surface}}}{\rho g / 10^5} \right\rfloor \mathrm{m}$$

The site uses 1.4 bar for the bottom gas and 1.6 bar for decompression (relaxed because the diver is resting at a stop, not working). Non-integer depths round toward shallower. Values within floating-point tolerance of an exact integer remain at that integer, so EAN50 correctly reports 18 m at 1.4 bar rather than 17 m.
Gases are usually rated with `surface` 1 bar at sea level; the altitude planner shifts this reference by the local atmospheric
pressure difference.
The editor passes the selected water conversion, so the same oxygen-pressure
limit corresponds to a slightly deeper indicated MOD in freshwater and a
slightly shallower one in seawater.

The schedule moves the switch up to the 3 m stop grid.

See `switch_points` in [Algo-04-Deco-Stop-Loop](Algo-04-Deco-Stop-Loop.md#gas-switch-points).

Examples at $ppO_2 = 1.6$:

| Gas | $f_{O_2}$ | MOD (m) | Switch depth (3 m grid) |
|-----|-----------|---------|------------------------|
| EAN50 | 0.50 | 22 | 21 |
| EAN80 | 0.80 | 10 | 9 |
| Pure O₂ | 1.00 | 6 | 6 |

The editor presents all three values for a deco gas: working MOD, deco MOD,
and the recommended switch depth snapped down to the 3 m stop grid.

The partial-pressure chart still plots the exact physical value using
`SURFACE_PRESSURE = 1.01325` at sea level, so pure O₂ at 6&nbsp;m is displayed as
approximately 1.61&nbsp;bar. Operational limit warnings use the same nominal
surface-pressure convention as MOD and therefore do not flag the recommended
6&nbsp;m O₂ switch as an exceedance. Actual exposures deeper than the conventional
MOD continue to trigger the warning.

## Gas priority in the deco loop

When multiple deco gases are eligible at a depth (within their MOD and with less nitrogen than the current gas), the diver takes the one with the **deepest** switch point. This enforces sequential switching: EAN50 at 21 m before O₂ at 6 m, never the other way around.

```rust
// src/algorithm/schedule.rs
/// Takes the gas with the deepest switch point that has less nitrogen than the current one.
fn switch_to_better_gas(&mut self, at_stop_level: bool) -> bool {
    let better = self
        .switch_points
        .iter()
        .find(|point| self.depth <= point.depth && point.gas.n2 < self.gas.n2);
    let Some(point) = better else { return false };
    self.gas = point.gas;
    self.done.switches.push(GasSwitch {
        depth: self.depth,
        gas: self.gas,
    });
    self.record(DecisionKind::GasSwitch {
        depth: self.depth,
        gas: self.gas,
        hold: self.settings.policy.gas_switch_time,
        at_stop_level,
    });
    true
}
```

The points are sorted deepest first, so `find` returns the deepest one that fits. The nitrogen of the current gas falls with every switch, so the diver never goes back to a gas they already left.

## Where switches are handled — three layers

### 1. Search for the first stop

The simulated ascents of the search change gas at every switch point they pass (`rise_through_switches`). Without this the first stop would come out too deep. See [Algo-03-First-Stop-Ramped-GF](Algo-03-First-Stop-Ramped-GF.md#gas-switches).

### 2. Schedule

The diver changes gas:

- **On the way to the first stop**, at every switch point between the bottom and that stop (`rise_to`).
- **On arrival at a stop level** (`stop_and_rise`).
- **On the way to the surface without stops**, if the dive is within its NDL but the diver carries decompression gases. This is `rise_to` with the surface as its target.

### 3. Waypoints (`insertGasSwitchWaypoints`)

This part draws the profile and stays in JavaScript.

```javascript
// js/diveSetup.js (signature)
export function insertGasSwitchWaypoints(waypoints, gases, ascentRate = 10, maxPpO2 = 1.6, gasSwitchTime = DEFAULT_GAS_SWITCH_TIME)
```

Post-processes a complete waypoint array to add explicit switch waypoints at the correct depth/time. Pre-scans for existing stops to avoid inserting redundant waypoints where a deco stop is already scheduled at the switch depth:

```javascript
// js/diveSetup.js
const existingStopDepths = new Set();
for (let i = 0; i < waypoints.length - 1; i++) {
    if (waypoints[i].depth === waypoints[i + 1].depth && waypoints[i].depth > 0) {
        existingStopDepths.add(waypoints[i].depth);
    }
}
```

When inserting, the function:
- Rounds switch depth to 3 m grid with `Math.floor(decoGas.mod / 3) * 3`.
- If there is no existing stop at that depth, inserts an arrival waypoint and a departure waypoint separated by `gasSwitchTime` minutes.
- If there is an existing stop, merges: updates the stop's `gasId` rather than inserting a parallel row.
- Marks every waypoint on the way up with its gas so downstream consumers (chart, tissue simulation) pick up the correct $f_{N_2}$.

`generateDecoProfile` uses the full scheduler path whenever one or more deco
gases are configured, even if the bottom time is within NDL. This keeps the
profile waypoints, MOD rounding, optional switch time, decision audit, and
tissue-loading input identical to a decompression profile. The fast
`generateSimpleProfile` early return is reserved for fresh NDL dives carrying
only the bottom gas. A timed gas-switch hold does not turn an NDL profile into
a decompression profile or contribute to `totalDecoTime`. If it coincides with
a configured safety-stop depth, the combined hold lasts at least as long as
the safety stop.

### Gas-switch time

```javascript
// js/diveSetup.js (constant)
export const DEFAULT_GAS_SWITCH_TIME = 0;
```

Configurable 0–5 min. In the library it is `gas_switch_time` in the policy. Zero matches decotengu (an instantaneous switch) — the diver is conceptually assumed to verify the regulator + clear O₂ windows within the natural stop duration. Conventions that add a minute or two at the switch as a safety margin are accommodated by setting `gasSwitchTime > 0` — the time is added to the stop at the switch depth, and tissue loading is simulated for that time on the *new* gas (`hold_after_switch` and `stop_and_rise`).

## Gas fraction across a switch

Tissue pressure is continuous across a switch. What changes is the alveolar target $P_{alv}$ = $(P_{amb} - P_{H_2O}) \cdot f_{N_2,\text{new}}$, which drives the Schreiner / Haldane equations for subsequent segments. Because the new gas typically has a lower $f_{N_2}$, off-gassing accelerates immediately after the switch — the whole point of carrying deco gases.

## Worked example

40 m on air + EAN50 + O₂, 25 min bottom, $GF = 30/85$:

1. Descent to 40 m on **air**; bottom time 25 min on **air**.
2. Ascent 40 → 21 m on air. At 21 m, switch to **EAN50**.
3. Ascent 21 → 18 m, the first stop, on EAN50. Stops at 18, 15, 12 and 9 m on EAN50, 1 min each.
4. At 6 m, switch to **O₂**.
5. Stops at 6 m (3 min) and 3 m (5 min) on O₂.
6. Ascent 3 → 0 m on O₂.

On the site each switch is recorded in `gasSwitches: [{depth: 21, gas: 'EAN50', gasId: 2}, {depth: 6, gas: 'O2', gasId: 3}]` for chart annotation.

## Regression — gas switch at time 0

`tests/gasSwitchTime-zero-regression.test.mjs` guards a subtle case: a 0-minute gas switch waypoint at `time = 0` used to drift tissue state by one 10-second step. The fix ensures consecutive same-time waypoints are consumed without advancing the integration clock.

## Cross-references

- [Algo-03-First-Stop-Ramped-GF](Algo-03-First-Stop-Ramped-GF.md) — the first use of the switch points.
- [Algo-04-Deco-Stop-Loop](Algo-04-Deco-Stop-Loop.md) — the switch points and the stop loop.
- [Algo-06-Ceiling-Time-Series](Algo-06-Ceiling-Time-Series.md) — how gas changes propagate through the ceiling overlay.
