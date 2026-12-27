# CityTherm — Questions for the client

These questions refer to the interface redesign specification dated 19 November 2026.

## 1. Underground map depths (§6.4)

Should the map labels and descriptions use the exact simulation depths, as the time-series
locations do, or are the current labels intentional nominal depths?

| Underground plane | Current and requested map label | Simulation and time-series depth |
| ----------------- | ------------------------------- | -------------------------------- |
| Shallow           | -0.2 m                          | -0.25 m                          |
| Deep              | -1 m                            | -1.25 m                          |

The map labels retain their current values pending confirmation.

## 2. Ground level (§6.4)

The ground-level map shows air sampled 0.2 m above the ground. The corresponding
time-series location includes that height in its name.

Should the map label read “Horizontal - Ground level” or “Horizontal - Ground level (0.2 m)”?

## 3. Comparisons across building heights (§§5.3 and 6.5)

When a selection includes both standard and tall buildings, the location selector and
summary line currently show the height for the first scenario only.

| Location          | Standard buildings | Tall buildings |
| ----------------- | ------------------ | -------------- |
| Canyon mid-height | 8 m                | 15 m           |
| Building roof     | 16 m               | 30 m           |
| Building canopy   | 17 m               | 31 m           |

For comparisons such as S0 and S1.1, should the interface show both heights, identify
the height for each scenario, or show only the relative location name?

Should users be able to subtract canopy maps sampled at different heights?

## 4. Roof surface sampling (§§6.5 and 6.6)

The roof surface labels show the physical roof height of 16 m or 30 m. The exporter
reads roof surface variables from the grid level at 17 m or 31 m, respectively.

Can you confirm that these grid levels represent the roof surface quantities and that
the labels should continue to show the physical roof height?

## 5. Depth profile axes (§5.2, Table 5.1)

The existing chart shows temperature on the horizontal axis and depth on the
vertical axis, with one curve per time step. Table 5.1 asks for one curve per depth
level and also specifies a control to limit the depth axis to 2 m.

Should we keep the current axes and curves, or plot temperature over time with one
curve per depth level? If time is on the horizontal axis, should the 2 m control
hide curves for deeper levels?

## 6. Shared colour scales for difference maps (§5.2, W-14 and Figure B.1)

Figure B.1 shows “Common to all maps” for PET and air temperature, both measured
in °C. What should happen if the selection also includes wind speed (m/s)?

Should PET and air temperature share one range while wind speed uses its own,
should all three maps use separate ranges, or should the same numerical range
apply across units? In all cases, the colour scales would remain centred on zero.

## 7. Thermal comfort at ground level (§§6.4 and 7, Table 7.1)

Table 7.1 indicates that PET and UTCI are available on above-ground maps but unavailable at 0.2 m time-series points.

The simulation contains PET and UTCI values at ground level (0.2 m) for all 22 scenarios. Currently, both variables are disabled on ground-level maps.

Are these values scientifically meaningful? Should PET and UTCI be available on ground-level maps, at 0.2 m time-series points, both, or neither?
