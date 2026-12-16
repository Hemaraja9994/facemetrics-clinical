# Rhinoplasty measures – conventions used (status: pending surgeon approval)

The Measurement Guide has no rhinoplasty section; the list of variables comes from the App Brief (Module 1). Conventions below are standard published definitions; each needs approval by the clinical team before clinical use.

| Measure | Landmarks | Formula / construction | Notes |
|---|---|---|---|
| Nasofrontal angle | G, N, Prn | ∠G–N–Prn | Profile |
| Nasolabial (columellolabial) angle | Cm, Sn, Ls | ∠Cm–Sn–Ls | Profile; Cm = most anterior columella point |
| Nasofacial angle | G, Pg, N, Prn | angle between G–Pg and N–Prn | Profile |
| Nasomental angle | N, Prn, Pg | ∠N–Prn–Pg | Profile |
| Goode ratio | N, Prn, Ac | ⟂ distance Prn to N–Ac ÷ N–Prn | Ac = alar crease, clinician placed |
| Tip rotation | Sn, Prn | angle of Sn→Prn above true horizontal | Requires natural head position / FH level |
| Supratip break | Sp, N, Prn | ⟂ depth of Sp behind N–Prn | |
| Alar / intercanthal | Al, En | (Al–Al)/(En–En) | Frontal |
| Nasal axis deviation | N, Sn, En | N→Sn vs perpendicular bisector of En–En | + = toward patient's left |
| Tip / dorsum offset | Prn / Rhi | ⟂ distance from facial midline | normalised by En–En |
| Alar flare | Al, Sbal | (Al–Al)/(Sbal–Sbal) | |
| Nasal index | Al, N, Sn | (Al–Al)/(N–Sn) × 100 | |
| Nostril shape, axis, symmetry | basal points | see code | Basal, clinician placed |

Not yet automated: dorsal aesthetic lines, radix/dorsal height, dorsal contour curve, columellar show, tip-defining points, columellar width.
Code: `src/lib/modules/rhinoplasty.ts` (PROTOCOL_VERSION in `src/lib/measure/engine.ts`).
