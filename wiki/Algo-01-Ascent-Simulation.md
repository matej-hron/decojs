# Algo-01 — Ascent Simulation

> **Since v0.6.350 the site runs this in the Rust library [deco](https://github.com/matej-hron/deco), compiled to WebAssembly.** The algorithm and its results are the same. The JavaScript shown here is the engine of v0.6.349, kept because it is easier to read; its line numbers refer to that version.

Replay a full dive waypoint array over all 16 ZH-L16 compartments and produce a time series of tissue pressures. This drives both chart rendering (the tissue-loading plot) and downstream ceiling computation.

## Entry point

```javascript
// js/deco/schedule.js:223 (signature)
export function calculateTissueLoading(profile, surfaceInterval = 60, options = {})
```

`options.surfacePressure` selects the local surface pressure. If omitted, the
entire calculation is identical to the historical sea-level path.
`options.pressurePerMeter` selects the EN 13319, freshwater, or seawater
depth-to-pressure conversion and is returned as `results.pressurePerMeter` so
ceilings, charts, and gas consumption reuse the same factor.

Returns:

```javascript
{
  timePoints: [...],          // minutes, at CALC_INTERVAL (10 s) resolution
  depthPoints: [...],         // meters, interpolated between waypoints
  ambientPressures: [...],    // bar
  pressurePerMeter: 0.1,      // bar/m, resolved from the selected water type
  alveolarN2Pressures: [...], // bar, post water-vapor correction
  n2Fractions: [...],         // reflects gas switches
  gasNames: [...],
  gasSwitches: [...],         // explicit {time, depth, fromGasName, gasName, gasId} events
  compartments: { 1: { pressures: [...], halfTime, label, color }, ..., 16: {...} }
}
```

`CALC_INTERVAL = 10` seconds (`js/deco/constants.js:9`); every 10 s a new row is pushed. Smaller steps do not meaningfully change the final tissue state — the Schreiner equation is exact for a constant rate, so the step only affects *where samples are taken for plotting*, not numerical accuracy.

## Initial tissue state

```javascript
// js/deco/constants.js:44-46
export function getInitialTissueN2(n2Fraction = N2_FRACTION) {
    return getAlveolarN2Pressure(SURFACE_PRESSURE, n2Fraction);
}
```

The dive always starts from tissues saturated on **air**, whatever the first gas: nobody breathes nitrox at the surface for days before a dive. This matches decotengu, whose `START_P_N2` is 0.7902 for every bottom gas.

This evaluates to $(1.01325 - 0.0627) \cdot 0.7902 \approx 0.7510$ bar. All 16 compartments are initialized to the same value — reasonable because an extended surface interval at constant breathing gas equilibrates every half-time ($6 T_{1/2}$ closes 98.4 % of the gradient; even TC16's 635 min half-time reaches near-equilibrium within a few days).

The actual seeding code (`js/deco/schedule.js:206–217`) checks for `options.initialTissuePressures` first:

```javascript
// js/deco/schedule.js:206-217
const seededPressures = options.initialTissuePressures || null;
COMPARTMENTS.forEach(comp => {
    currentPressures[comp.id] = seededPressures
        ? seededPressures[comp.id]
        : initialN2;
});
```

### Repetitive-dive seeding (`options.initialTissuePressures`)

For a repetitive dive the diver enters the water with residual nitrogen from the previous dive. Callers pass a `{ [compartmentId]: nitrogenPressureBar }` map in `options.initialTissuePressures` to seed every compartment from the prior-dive tissue state rather than surface equilibrium. This is how `js/tripPlanner.js` chains tissue loading across dives: the `endTissue` map from dive N is surface-off-gassed with `simulateDepthTime`, and the result is passed as `initialTissuePressures` to `calculateTissueLoading` (and to `generateDecoProfile`) for dive N+1. When the option is absent, behaviour is unchanged — surface equilibrium via `getInitialTissueN2`.

## Segment dispatch

Inside the main loop, DecoJS avoids calling Schreiner with `rate = 0` (a numerically bad idea — the Schreiner form divides by $k$ and reduces to Haldane only in the limit). It explicitly dispatches:

```javascript
// js/deco/schedule.js:358-380
const ambientRate = (nextAmbient - currentAmbient) / stepDuration;
const avgN2Fraction = (stepN2Fraction + nextN2Fraction) / 2;
const alveolarRate = ambientRate * avgN2Fraction;

COMPARTMENTS.forEach(comp => {
    if (Math.abs(alveolarRate) < 0.0001) {
        // Constant depth - use Haldane equation
        currentPressures[comp.id] = haldaneEquation(
            currentPressures[comp.id], currentAlveolar, stepDuration, comp.halfTime
        );
    } else {
        // Depth change - use Schreiner equation
        currentPressures[comp.id] = schreinerEquation(
            currentPressures[comp.id], currentAlveolar, alveolarRate, stepDuration, comp.halfTime
        );
    }
});
```

Threshold `0.0001 bar/min` is tight enough that stop segments (rate exactly 0) always hit the Haldane branch. For a 3 m ascent at 10 m/min the alveolar rate is ≈ 0.079 bar/min — safely in the Schreiner branch.

## Waypoint-aware stepping

The loop does not simply advance by 10 s — it snaps to the next waypoint time if a straight 10 s step would cross one:

```javascript
// js/deco/schedule.js:295-309
let nextTime = currentTime + intervalMinutes;
const nextWaypointTime = (waypointIndex < profile.length - 1)
    ? profile[waypointIndex + 1].time
    : totalTime + 1;
if (currentTime < nextWaypointTime && nextTime > nextWaypointTime) {
    nextTime = nextWaypointTime;
}
if (currentTime < lastWaypoint.time && nextTime > lastWaypoint.time) {
    nextTime = lastWaypoint.time;
}
```

This guarantees each segment is driven by exactly one `(wp_i, wp_{i+1})` pair — no half-step spans a descent/level boundary, which would blur the rate into something neither Haldane nor Schreiner models exactly.

## Gas switches

Each waypoint may carry an optional `gasId` field. `calculateTissueLoading` reads this via the `getN2FractionAtTime()` closure (`js/deco/schedule.js:279-299`) — the current gas sticks until a waypoint with a new `gasId` is seen. Tissue pressure is continuous across a switch; only the alveolar target $P_{alv}$ changes, so the Schreiner rate for the *next* segment picks up the new $f_{N_2}$. See [Algo-05-Multi-Gas-Switching](Algo-05-Multi-Gas-Switching.md) for how these waypoints are produced.

## Surface interval

The `surfaceInterval` parameter (default 60 min) appends depth = 0 time *after* the final waypoint, using air (`N2_FRACTION = 0.7902`) regardless of the final in-water gas:

```javascript
// js/deco/schedule.js:260-262
const currentN2Fraction = currentTime > lastWaypoint.time
    ? N2_FRACTION  // Surface interval uses air
    : getN2FractionAtTime(currentTime);
```

This lets unit tests chain dives, though the current chart layer renders only `dives[0]` (see CLAUDE.md — repetitive-dive UI is on the roadmap).

## Cross-references

- [Model-02-Haldane-Equation](Model-02-Haldane-Equation.md) and [Model-03-Schreiner-Equation](Model-03-Schreiner-Equation.md) — the equations being dispatched.
- [Algo-06-Ceiling-Time-Series](Algo-06-Ceiling-Time-Series.md) — consumes the `results` object from `calculateTissueLoading` to overlay ceilings.
- [Architecture](Architecture.md) — `calculateTissueLoading` is the main hot-path consumed by every chart component.
