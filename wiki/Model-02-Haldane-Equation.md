# Model-02 — Haldane Equation

> The code on this page is from [deco](https://github.com/matej-hron/deco), the Rust library that calculates everything on decotheory.eu since v0.6.350. The repository is private, so the parts that matter are quoted here. Depths, times and pressures are the types `Metres`, `Minutes` and `Bar`: thin wrappers around a number (`.0` takes it out) that stop the compiler from accepting one in place of another.

## Fixed target versus moving target

Haldane and Schreiner describe the same exponential tissue response under two
different input conditions:

| Model | Alveolar target | Tissue response |
|---|---|---|
| **Haldane** | Set to a new value at $t = 0$, then constant | Exponentially approaches the fixed target |
| **Schreiner** | Changes linearly throughout the segment | Follows the moving target with a delay |

The vertical change shown in the Haldane sandbox is an **idealized change of the
input alveolar pressure**, not a claim that physical depth changes instantaneously.
A real descent or ascent takes time and is modeled by the
[Schreiner equation](Model-03-Schreiner-Equation.md).

## Mental model

Imagine a horizontal target line at $p_{\mathrm{alv}}$. At $t = 0$, that line is
placed at its new constant value. The tissue starts at $p_{\mathrm{t},0}$ and follows
a smooth exponential curve toward the line. A faster compartment bends toward it
more quickly; a slower compartment takes longer.

## Teaching form

This model applies to **constant-depth segments**. The interactive sandbox presents
the completed-change form first because it reads naturally during both on-gassing
and off-gassing:

$$
p_{\mathrm{t}}(t)
= p_{\mathrm{t},0}
+ \left(p_{\mathrm{alv}} - p_{\mathrm{t},0}\right)
  \left(1 - e^{-k t}\right)
$$

In words:

> current pressure = starting pressure + total change toward equilibrium ×
> completed fraction of the change

The total change $p_{\mathrm{alv}} - p_{\mathrm{t},0}$ is positive during
on-gassing and negative during off-gassing. The completed fraction
$1 - e^{-k t}$ starts at 0 and approaches 1, so the same interpretation works
without changing signs or rules.

## Canonical form as coded

The implementation uses the algebraically equivalent canonical form:

$$
p_{\mathrm{t}}(t)
= p_{\mathrm{alv}}
+ \left(p_{\mathrm{t},0} - p_{\mathrm{alv}}\right)e^{-k t}
$$

```rust
// src/physics.rs
/// Tissue pressure after `time` at a constant depth.
pub fn haldane(start: Bar, alveolar: Bar, time: Minutes, half_time: Minutes) -> Bar {
    let k = rate_constant(half_time);
    Bar(alveolar.0 + (start.0 - alveolar.0) * (-k * time.0).exp())
}
```

The canonical form naturally tracks the remaining deviation from equilibrium:

$$
p_{\mathrm{t}}(t) - p_{\mathrm{alv}}
= \left(p_{\mathrm{t},0} - p_{\mathrm{alv}}\right)e^{-k t}
$$

Where $k = \ln(2)/t_{1/2}$ (see
[Model-01-Compartments](Model-01-Compartments.md#rate-constant)). At $t = 0$,
the completed fraction is 0 and $p_{\mathrm{t}}(0) = p_{\mathrm{t},0}$. As
$t \to \infty$, the exponential term approaches 0, the completed fraction
approaches 1, and $p_{\mathrm{t}} \to p_{\mathrm{alv}}$. After one half-time,
50% of the total change has been completed; after two half-times, 75%; after
six, approximately 98.4%.

## Alveolar pressure

$p_{\mathrm{alv}}$ is not the raw ambient partial pressure of the inert gas — a
water-vapor correction is applied at body temperature:

$$
p_{\mathrm{alv}}
= \left(p_{\mathrm{amb}} - p_{\mathrm{H_2O}}\right)f_{\mathrm{N_2}}
$$

```rust
// src/physics.rs
/// Nitrogen pressure in the lungs, the value every tissue moves towards.
pub fn alveolar_n2(ambient: Bar, n2: f64) -> Bar {
    Bar((ambient.0 - WATER_VAPOUR.0) * n2)
}
```

With $p_{\mathrm{H_2O}} = 0.0627\ \mathrm{bar}$ at $37\ ^\circ\mathrm{C}$
and $f_{\mathrm{N_2}} = 0.7902$ for air (see
[Decompression-Model](Decompression-Model.md#unit-constants)). On a gas switch,
`n2` changes to the nitrogen fraction of the new gas. Helium is not loaded into
the tissues yet, so a trimix dive is calculated with its nitrogen alone.

## Worked example

Compartment TC1 (variant C, $t_{1/2} = 5.0\ \mathrm{min}$), 10 minutes at
20 m on air, starting from surface-equilibrated tissue.

Rate constant:
$$k = \frac{\ln 2}{5.0} = 0.13863\ \mathrm{min}^{-1}$$

Ambient pressure at 20 m:
$$p_{\mathrm{amb}} = 1.01325 + 20 \cdot 0.1 = 3.01325\ \mathrm{bar}$$

Alveolar N₂ at depth:
$$p_{\mathrm{alv}} = (3.01325 - 0.0627) \cdot 0.7902 = 2.3347\ \mathrm{bar}$$

Initial tissue N₂ (surface saturation on air):
$$p_{\mathrm{t},0} = (1.01325 - 0.0627) \cdot 0.7902 = 0.7510\ \mathrm{bar}$$

Tissue pressure after 10 min (two half-times):
Using the primary teaching form:

$$
p_{\mathrm{t}}(10)
= 0.7510 + (2.3347 - 0.7510)\left(1 - e^{-0.13863 \cdot 10}\right)
$$
$$= 0.7510 + 1.5837 \cdot (1 - 0.25)$$
$$= 0.7510 + 1.1878 = 1.9388\ \mathrm{bar}$$

Verification with the canonical form gives the same result:

$$
2.3347 + (0.7510 - 2.3347)e^{-0.13863 \cdot 10}
= 2.3347 - 1.5837 \cdot 0.25
= 1.9388\ \mathrm{bar}
$$

## Entry point

```rust
// src/algorithm.rs
pub fn stay(&self, tissues: &Tissues, depth: Metres, time: Minutes) -> Tissues {
    let alveolar = self.alveolar(depth);
    self.each(tissues, |tissue, half_time| haldane(tissue, alveolar, time, half_time))
}

pub fn each(&self, tissues: &Tissues, load: impl Fn(Bar, Minutes) -> Bar) -> Tissues {
    let compartments = self.settings.variant.compartments();
    Tissues(std::array::from_fn::<_, COMPARTMENT_COUNT, _>(|i| {
        load(tissues.0[i], compartments[i].half_time)
    }))
}
```

A `Leg` is a part of the dive on one gas. `stay` applies the Haldane equation to all
16 compartments (`each`) and returns new `Tissues`; the old ones stay as they were.
The replay of a whole dive does the same for every step without a depth change, see
[Algo-01-Ascent-Simulation](Algo-01-Ascent-Simulation.md#segment-dispatch).

`Settings` carry the environment: the air pressure at the surface and the water, which
decide the ambient pressure at every depth. At sea level in "standard" water that is
1.01325 bar plus 0.1 bar per metre.

## Cross-references

- [Model-03-Schreiner-Equation](Model-03-Schreiner-Equation.md) — the generalization for when depth changes linearly. Haldane is the degenerate case with $R = 0$.
- [Algo-01-Ascent-Simulation](Algo-01-Ascent-Simulation.md) — how Haldane drives level-segment tissue loading inside the full simulation loop.
- [References](References.md#21-b%C3%BChlmann--zh-l16--keller-b%C3%BChlmann) — original Bühlmann sources.
