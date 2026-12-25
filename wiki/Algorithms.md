# Algorithms

> The code on this page is from [deco](https://github.com/matej-hron/deco), the Rust library that calculates everything on decotheory.eu since v0.6.350. The repository is private, so the parts that matter are quoted here. Depths, times and pressures are the types `Metres`, `Minutes` and `Bar`: thin wrappers around a number (`.0` takes it out) that stop the compiler from accepting one in place of another.

The orchestration layer that strings together the Haldane / Schreiner equations, Bühlmann M-values, and the Baker gradient-factor ramp into a working dive simulator. The [Decompression-Model](Decompression-Model.md) chapters cover the underlying equations; this section is about how those equations are *called* to produce a dive plan.

## Pipeline

1. The user provides a dive setup: bottom gas + optional deco gases, $GF_{low}$ / $GF_{high}$, and either a full waypoint array or just `{maxDepth, bottomTime}`.
2. `generateDecoProfile()` (`js/diveSetup.js`) is the entry point on the site. It asks the library for the NDL first; a dive within it gets a simple profile without stops. Otherwise it simulates descent and bottom time to get the tissues and asks for the schedule. The library does all of this in one call too: `plan` in `src/planner.rs`, used by the command line version.
3. `schedule` (`src/algorithm/schedule.rs`) works out the switch depths, finds the first stop, which is also the anchor of the gradient factors, and then goes up level by level.
4. Output is a waypoint array (embedded stops + gas switches) plus metadata (total deco time, controlling compartment, `pAnchor`, `anchorDepth`).
5. The charts replay the waypoints every 10 seconds with `simulate` (`src/simulation.rs`) and draw the ceiling at every moment.

```mermaid
flowchart TD
  A[generateDecoProfile<br/>js/diveSetup.js] --> B{bottom time<br/>vs ndl}
  B -- "t ≤ NDL" --> C[profile without stops]
  B -- "t > NDL" --> D[tissues at the bottom<br/>travel, stay]
  D --> E[schedule<br/>src/algorithm/schedule.rs]
  E --> F[find_first_stop<br/>first stop = anchor]
  F --> H[stop_and_rise<br/>level by level]
  H --> I[waypoints + stops]
  I --> J[simulate<br/>src/simulation.rs]
  J --> K[ceilings<br/>src/simulation.rs]
```

The pipeline is single-pass per dive setup: tissue state flows forward from surface, `pAnchor` is computed once at ascent start and passed downstream to every function that needs a GF-ramp reference.

## Chapter TOC

1. [Algo-01-Ascent-Simulation](Algo-01-Ascent-Simulation.md) — replay a waypoint array over all 16 compartments; segment dispatch between Haldane (level) and Schreiner (slope).
2. [Algo-02-NDL-Calculation](Algo-02-NDL-Calculation.md) — binary search for no-decompression limit at a given depth and gas.
3. [Algo-03-First-Stop-Ramped-GF](Algo-03-First-Stop-Ramped-GF.md) — how the first stop and the anchor are found. The subtlest chapter.
4. [Algo-04-Deco-Stop-Loop](Algo-04-Deco-Stop-Loop.md) — from first stop to surface, generate the stop list; the safety cap of 5 h per stop.
5. [Algo-05-Multi-Gas-Switching](Algo-05-Multi-Gas-Switching.md) — MOD calculation, sequential switching, gas-switch waypoint insertion.
6. [Algo-06-Ceiling-Time-Series](Algo-06-Ceiling-Time-Series.md) — per-timepoint ceiling overlay for chart rendering.

Cross-cutting: [Architecture](Architecture.md) for the module/function index; [Decompression-Model](Decompression-Model.md) for the equations themselves; [References](References.md#11-decotengu-documentation--structure-and-rigor-to-match) for the prior-art decotengu docs whose structure these chapters mirror.
