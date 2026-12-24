"""
Generate nitrox bottom-gas reference data with DecoTengu 0.14.1 (ZH-L16C).

The other references all use air as the bottom gas, so they cannot see how a
nitrox dive starts. DecoTengu saturates the tissues on air (START_P_N2 = 0.7902)
before every dive, whatever the bottom gas.

Sections:
  ndl    - longest whole-minute bottom time without a deco stop (descent included)
  deco   - deco stops for bottom times past that limit

Depths stay within ppO2 1.6 bar of the bottom gas.

Regenerate:
  python3 scripts/generate_decotengu_nitrox_reference.py > tests/decotengu-nitrox-reference.json
"""

import json
from importlib.metadata import version

from decotengu import create
from decotengu.model import ZH_L16C_GF

SURFACE_PRESSURE = 1.01325
GF_PRESETS = [(100, 100), (85, 85), (60, 90), (40, 80), (30, 70)]
# name: ([(switch depth, O2 %)], depths)
GAS_CONFIGS = {
    "ean28": ([(0, 28)], [24, 30, 36, 42]),
    "ean32": ([(0, 32)], [18, 21, 24, 27, 30, 33, 36, 39]),
    "ean36": ([(0, 36)], [18, 21, 24, 27, 30, 33]),
    "ean40": ([(0, 40)], [21, 24, 27, 30]),
    "ean28+ean50": ([(0, 28), (22, 50)], [30, 36, 42]),
    "ean32+ean50": ([(0, 32), (22, 50)], [27, 33, 39]),
    "ean32+o2": ([(0, 32), (6, 100)], [27, 33, 39]),
}
TIME_OFFSETS = [3, 10, 20, 30, 45]
MAX_BOTTOM_TIME = 180


def stops_for(depth, bottom_time, gf_low, gf_high, gases):
    """Deco stops of one dive, or None where DecoTengu contradicts itself.

    For a few dives right at the limit its direct-ascent check fails, yet its staged
    ascent reaches the surface without a stop, and it stops with an AssertionError.
    """
    engine = create()
    engine.model = ZH_L16C_GF()
    engine.model.gf_low = gf_low / 100
    engine.model.gf_high = gf_high / 100
    for switch_depth, oxygen_percent in gases:
        engine.add_gas(switch_depth, oxygen_percent)

    try:
        steps = list(engine.calculate(depth, bottom_time))
    except AssertionError:
        return None
    stops = []
    for previous, step in zip(steps, steps[1:]):
        if step.phase != "deco_stop":
            continue
        duration = round(step.time - previous.time)
        if duration > 0:
            stops.append({
                "depth": round((step.abs_p - SURFACE_PRESSURE) / 0.1),
                "time": duration,
            })
    return stops


def find_ndl(depth, gf_low, gf_high, gases):
    low, high = depth // 20 + 1, 400
    while low < high:
        middle = (low + high + 1) // 2
        if stops_for(depth, middle, gf_low, gf_high, gases) == []:
            low = middle
        else:
            high = middle - 1  # None: the direct ascent failed, so past the limit
    return low


def main():
    installed_version = version("decotengu")
    if installed_version != "0.14.1":
        raise RuntimeError(f"Expected decotengu 0.14.1, found {installed_version}")

    ndl_rows = []
    deco_rows = []
    skipped = 0
    for gf_low, gf_high in GF_PRESETS:
        for name, (gases, depths) in GAS_CONFIGS.items():
            for depth in depths:
                ndl = find_ndl(depth, gf_low, gf_high, gases)
                base = {"depth": depth, "gasConfig": name, "gfLow": gf_low, "gfHigh": gf_high}
                if len(gases) == 1:
                    ndl_rows.append({**base, "ndl": ndl})
                for offset in TIME_OFFSETS:
                    bottom_time = ndl + offset
                    if bottom_time > MAX_BOTTOM_TIME:
                        continue
                    stops = stops_for(depth, bottom_time, gf_low, gf_high, gases)
                    if not stops:
                        skipped += 1
                        continue
                    deco_rows.append({
                        **base,
                        "bottomTime": bottom_time,
                        "stops": stops,
                        "totalDeco": sum(stop["time"] for stop in stops),
                    })

    print(json.dumps({
        "generator": "decotengu 0.14.1",
        "model": "ZH-L16C",
        "surfacePressure": SURFACE_PRESSURE,
        "note": "Nitrox bottom gases, tissues saturated on air before the dive. "
                "Times in minutes, depths in metres.",
        "skipped": skipped,
        "ndl": ndl_rows,
        "deco": deco_rows,
    }, indent=1))


if __name__ == "__main__":
    main()
