# Landmarks and measurement formulas

Generated from `src/lib/landmarks/catalog.ts` and `src/lib/modules/*`. Do not edit by hand; run `npm run docs:landmarks`.

Mapping version `fm-map-1.1.0` · protocol version `fm-protocol-1.0.0`.

## Conventions

- **Patient right / left**: `_R` and `_L` always mean the patient's own side. In an un-mirrored frontal photograph the patient's right is on the image left. Offsets are signed **+ toward the patient's left**.
- **Coordinates** are stored in image pixels; every measurement is a pure function of those coordinates.
- **Millimetres** are reported only when the image carries a calibration (scale reference in the facial plane). Otherwise the value is suppressed, a normalised value is given and the flag `uncalibrated_mm_suppressed` is set.
- **Low confidence** (< 0.60) or occluded points are flagged for clinician review and never hidden. Clinician corrections override the model and are kept in the audit trail.
- Mesh indices refer to the 478-point MediaPipe Face Landmarker topology. Points without an index are placed by the clinician.

## Landmarks

| id | Name | Abbr. | Side | Views | Mesh index | Quality | Definition |
|---|---|---|---|---|---|---|---|
| `tr` | Trichion (mesh top, approximate) | Tr* | midline | frontal, frontal_smile, right_oblique, left_oblique, right_lateral, left_lateral | 10 | approximate | Upper forehead mesh boundary. The true hairline must be placed by the clinician. |
| `g` | Glabella | G | midline | frontal, frontal_smile, right_oblique, left_oblique, right_lateral, left_lateral | 9 | good | Most prominent midline point between the eyebrows. |
| `n` | Nasion (soft tissue) | N | midline | frontal, frontal_smile, right_oblique, left_oblique, right_lateral, left_lateral | 168 | good | Deepest point of the soft-tissue concavity overlying the frontonasal suture. |
| `rhi` | Rhinion (approximate) | Rhi | midline | frontal, frontal_smile, right_oblique, left_oblique, right_lateral, left_lateral | 195 | approximate | Junction of bony and cartilaginous dorsum, mid-dorsum surrogate. |
| `prn` | Pronasale | Prn | midline | frontal, frontal_smile, right_oblique, left_oblique, right_lateral, left_lateral, basal | 4 | good | Most anterior (projected) point of the nasal tip. |
| `cm` | Columella point | Cm | midline | frontal, frontal_smile, right_oblique, left_oblique, right_lateral, left_lateral, basal | 94 | approximate | Most anterior point of the columella, used for the columellolabial (nasolabial) angle. |
| `sn` | Subnasale | Sn | midline | frontal, frontal_smile, right_oblique, left_oblique, right_lateral, left_lateral, basal | 2 | good | Midline junction of columella base and upper lip. |
| `ls` | Labrale superius | Ls | midline | frontal, frontal_smile, right_oblique, left_oblique, right_lateral, left_lateral | 0 | good | Most anterior point of the upper vermilion (profile); central upper vermilion border (frontal). |
| `sto` | Stomion | Sto | midline | frontal, frontal_smile, right_oblique, left_oblique, right_lateral, left_lateral | avg(13, 14) | good | Midline point where the gently closed lips meet. |
| `li` | Labrale inferius | Li | midline | frontal, frontal_smile, right_oblique, left_oblique, right_lateral, left_lateral | 17 | good | Most anterior point of the lower vermilion (profile); central lower vermilion border (frontal). |
| `pg` | Pogonion (soft tissue) | Pg | midline | frontal, frontal_smile, right_oblique, left_oblique, right_lateral, left_lateral | 199 | approximate | Most anterior midline point of the soft-tissue chin. |
| `me` | Menton (soft tissue) | Me | midline | frontal, frontal_smile, right_oblique, left_oblique, right_lateral, left_lateral | 152 | good | Lowest midline point of the chin. |
| `ac_R` | Alar crease (right) | Ac | R | right_lateral | clinician | — | Deepest point of the alar-facial groove in profile (Goode projection). |
| `ac_L` | Alar crease (left) | Ac | L | left_lateral | clinician | — | Deepest point of the alar-facial groove in profile (Goode projection). |
| `sp` | Supratip point | Sp | midline | right_lateral, left_lateral | clinician | — | Deepest point of the supratip break in profile. |
| `cs` | Cervicomental point | C | midline | right_lateral, left_lateral | clinician | — | Deepest point of the cervicomental junction (profile). |
| `en_R` | Endocanthion (right) | En | R | frontal, frontal_smile, right_oblique, left_oblique | 133 | good | Medial canthus. |
| `en_L` | Endocanthion (left) | En | L | frontal, frontal_smile, right_oblique, left_oblique | 362 | good | Medial canthus. |
| `ex_R` | Exocanthion (right) | Ex | R | frontal, frontal_smile, right_oblique, left_oblique | 33 | good | Lateral canthus. |
| `ex_L` | Exocanthion (left) | Ex | L | frontal, frontal_smile, right_oblique, left_oblique | 263 | good | Lateral canthus. |
| `pupil_R` | Pupil centre (right) | P | R | frontal, frontal_smile, right_oblique, left_oblique | 468 | approximate | Iris-centre estimate; corneal reflex protocol to be confirmed by clinician. |
| `pupil_L` | Pupil centre (left) | P | L | frontal, frontal_smile, right_oblique, left_oblique | 473 | approximate | Iris-centre estimate; corneal reflex protocol to be confirmed by clinician. |
| `ulm_R` | Upper lid margin (right) | ULM | R | frontal, frontal_smile, right_oblique, left_oblique | 159 | approximate | Upper eyelid margin at the pupil axis. |
| `ulm_L` | Upper lid margin (left) | ULM | L | frontal, frontal_smile, right_oblique, left_oblique | 386 | approximate | Upper eyelid margin at the pupil axis. |
| `llm_R` | Lower lid margin (right) | LLM | R | frontal, frontal_smile, right_oblique, left_oblique | 145 | approximate | Lower eyelid margin at the pupil axis. |
| `llm_L` | Lower lid margin (left) | LLM | L | frontal, frontal_smile, right_oblique, left_oblique | 374 | approximate | Lower eyelid margin at the pupil axis. |
| `brm_R` | Brow medial (right) | Br-m | R | frontal, frontal_smile, right_oblique, left_oblique | 107 | approximate | Medial brow sample point. |
| `brm_L` | Brow medial (left) | Br-m | L | frontal, frontal_smile, right_oblique, left_oblique | 336 | approximate | Medial brow sample point. |
| `brc_R` | Brow central (right) | Br-c | R | frontal, frontal_smile, right_oblique, left_oblique | 105 | approximate | Central brow sample point. |
| `brc_L` | Brow central (left) | Br-c | L | frontal, frontal_smile, right_oblique, left_oblique | 334 | approximate | Central brow sample point. |
| `brl_R` | Brow lateral (right) | Br-l | R | frontal, frontal_smile, right_oblique, left_oblique | 70 | approximate | Lateral brow sample point. |
| `brl_L` | Brow lateral (left) | Br-l | L | frontal, frontal_smile, right_oblique, left_oblique | 300 | approximate | Lateral brow sample point. |
| `al_R` | Alare (right) | Al | R | frontal, frontal_smile, right_oblique, left_oblique, basal | 129 | approximate | Most lateral point of the alar contour. |
| `al_L` | Alare (left) | Al | L | frontal, frontal_smile, right_oblique, left_oblique, basal | 358 | approximate | Most lateral point of the alar contour. |
| `sbal_R` | Alar base / subalare (right) | Sbal | R | frontal, frontal_smile, right_oblique, left_oblique, basal | 64 | approximate | Point where the alar base meets the upper lip. |
| `sbal_L` | Alar base / subalare (left) | Sbal | L | frontal, frontal_smile, right_oblique, left_oblique, basal | 294 | approximate | Point where the alar base meets the upper lip. |
| `ch_R` | Cheilion (right) | Ch | R | frontal, frontal_smile, right_oblique, left_oblique | 61 | good | Oral commissure. |
| `ch_L` | Cheilion (left) | Ch | L | frontal, frontal_smile, right_oblique, left_oblique | 291 | good | Oral commissure. |
| `cph_R` | Cupid's bow peak (right) | Cph | R | frontal, frontal_smile, right_oblique, left_oblique | 37 | approximate | Peak of the upper vermilion. |
| `cph_L` | Cupid's bow peak (left) | Cph | L | frontal, frontal_smile, right_oblique, left_oblique | 267 | approximate | Peak of the upper vermilion. |
| `zy_R` | Lateral face point (right) | Zy* | R | frontal, frontal_smile, right_oblique, left_oblique | 234 | approximate | Lateral facial contour at cheek level (bizygomatic surrogate). |
| `zy_L` | Lateral face point (left) | Zy* | L | frontal, frontal_smile, right_oblique, left_oblique | 454 | approximate | Lateral facial contour at cheek level (bizygomatic surrogate). |
| `nos_R_lat` | Nostril lateral point (right) | Nos-l | R | basal | clinician | — | Most lateral point of the nostril aperture (basal view). |
| `nos_R_med` | Nostril medial point (right) | Nos-m | R | basal | clinician | — | Most medial point of the nostril aperture (basal view). |
| `nos_R_ap` | Nostril apex (right) | Nos-a | R | basal | clinician | — | Apex (anterior end) of the nostril long axis. |
| `nos_R_base` | Nostril base (right) | Nos-b | R | basal | clinician | — | Posterior end of the nostril long axis. |
| `nos_L_lat` | Nostril lateral point (left) | Nos-l | L | basal | clinician | — | Most lateral point of the nostril aperture (basal view). |
| `nos_L_med` | Nostril medial point (left) | Nos-m | L | basal | clinician | — | Most medial point of the nostril aperture (basal view). |
| `nos_L_ap` | Nostril apex (left) | Nos-a | L | basal | clinician | — | Apex (anterior end) of the nostril long axis. |
| `nos_L_base` | Nostril base (left) | Nos-b | L | basal | clinician | — | Posterior end of the nostril long axis. |
| `il_R` | Inferior limbus (right) | IL | R | frontal, frontal_smile, right_oblique, left_oblique | 472 | approximate | Lowest point of the corneal limbus (iris edge) in primary gaze. |
| `il_L` | Inferior limbus (left) | IL | L | frontal, frontal_smile, right_oblique, left_oblique | 477 | approximate | Lowest point of the corneal limbus (iris edge) in primary gaze. |
| `crease_R` | Upper lid crease (right) | LC | R | frontal, frontal_smile, right_oblique, left_oblique | clinician | — | Upper eyelid skin crease at the pupil axis (clinician placed). |
| `crease_L` | Upper lid crease (left) | LC | L | frontal, frontal_smile, right_oblique, left_oblique | clinician | — | Upper eyelid skin crease at the pupil axis (clinician placed). |
| `go_R` | Gonion region (right) | Go* | R | frontal, frontal_smile, right_oblique, left_oblique | 172 | approximate | Soft-tissue mandibular angle region (mesh surrogate; contour-defined). |
| `go_L` | Gonion region (left) | Go* | L | frontal, frontal_smile, right_oblique, left_oblique | 397 | approximate | Soft-tissue mandibular angle region (mesh surrogate; contour-defined). |
| `jaw1_R` | Jawline contour 1 (right) | J1 | R | frontal, frontal_smile, right_oblique, left_oblique | 136 | approximate | Mandibular border contour sample. |
| `jaw2_R` | Jawline contour 2 (right) | J2 | R | frontal, frontal_smile, right_oblique, left_oblique | 150 | approximate | Mandibular border contour sample (pre-jowl). |
| `jaw3_R` | Jawline contour 3 (right) | J3 | R | frontal, frontal_smile, right_oblique, left_oblique | 176 | approximate | Mandibular border contour sample (prejowl sulcus region). |
| `jaw1_L` | Jawline contour 1 (left) | J1 | L | frontal, frontal_smile, right_oblique, left_oblique | 365 | approximate | Mandibular border contour sample. |
| `jaw2_L` | Jawline contour 2 (left) | J2 | L | frontal, frontal_smile, right_oblique, left_oblique | 379 | approximate | Mandibular border contour sample (pre-jowl). |
| `jaw3_L` | Jawline contour 3 (left) | J3 | L | frontal, frontal_smile, right_oblique, left_oblique | 400 | approximate | Mandibular border contour sample (prejowl sulcus region). |
| `smt` | Submental tangent point | Smt | midline | right_lateral, left_lateral | clinician | — | Point on the submental skin line between menton and the cervicomental point (profile). |
| `nk` | Anterior neck point | Nk | midline | right_lateral, left_lateral | clinician | — | Point on the anterior neck tangent below the cervicomental point (profile). |
| `sa_R` | Superaurale (right) | Sa | R | right_lateral, right_oblique | clinician | — | Highest point of the helix. |
| `sa_L` | Superaurale (left) | Sa | L | left_lateral, left_oblique | clinician | — | Highest point of the helix. |
| `lob_R` | Subaurale (right) | Lob | R | right_lateral, right_oblique | clinician | — | Lowest point of the soft-tissue lobule. |
| `lob_L` | Subaurale (left) | Lob | L | left_lateral, left_oblique | clinician | — | Lowest point of the soft-tissue lobule. |
| `pra_R` | Preaurale (right) | Pra | R | right_lateral | clinician | — | Most anterior point of the pinna (ear base). |
| `pra_L` | Preaurale (left) | Pra | L | left_lateral | clinician | — | Most anterior point of the pinna (ear base). |
| `pa_R` | Postaurale (right) | Pa | R | right_lateral | clinician | — | Most posterior point of the helix. |
| `pa_L` | Postaurale (left) | Pa | L | left_lateral | clinician | — | Most posterior point of the helix. |
| `t_R` | Tragion (right) | Tr | R | right_lateral | clinician | — | Notch at the superior margin of the tragus (fixed convention). |
| `t_L` | Tragion (left) | Tr | L | left_lateral | clinician | — | Notch at the superior margin of the tragus (fixed convention). |
| `hx_up_R` | Helix rim, upper third (right) | Hx-u | R | frontal | clinician | — | Most lateral helical rim point at this level (frontal view). |
| `hd_up_R` | Head surface, upper third (right) | Hd-u | R | frontal | clinician | — | Adjacent head (temporal/mastoid) surface at the same level (frontal view). |
| `hx_mid_R` | Helix rim, middle third (right) | Hx-m | R | frontal | clinician | — | Most lateral helical rim point at this level (frontal view). |
| `hd_mid_R` | Head surface, middle third (right) | Hd-m | R | frontal | clinician | — | Adjacent head (temporal/mastoid) surface at the same level (frontal view). |
| `hx_low_R` | Helix rim, lower third (right) | Hx-l | R | frontal | clinician | — | Most lateral helical rim point at this level (frontal view). |
| `hd_low_R` | Head surface, lower third (right) | Hd-l | R | frontal | clinician | — | Adjacent head (temporal/mastoid) surface at the same level (frontal view). |
| `hx_up_L` | Helix rim, upper third (left) | Hx-u | L | frontal | clinician | — | Most lateral helical rim point at this level (frontal view). |
| `hd_up_L` | Head surface, upper third (left) | Hd-u | L | frontal | clinician | — | Adjacent head (temporal/mastoid) surface at the same level (frontal view). |
| `hx_mid_L` | Helix rim, middle third (left) | Hx-m | L | frontal | clinician | — | Most lateral helical rim point at this level (frontal view). |
| `hd_mid_L` | Head surface, middle third (left) | Hd-m | L | frontal | clinician | — | Adjacent head (temporal/mastoid) surface at the same level (frontal view). |
| `hx_low_L` | Helix rim, lower third (left) | Hx-l | L | frontal | clinician | — | Most lateral helical rim point at this level (frontal view). |
| `hd_low_L` | Head surface, lower third (left) | Hd-l | L | frontal | clinician | — | Adjacent head (temporal/mastoid) surface at the same level (frontal view). |

## Rhinoplasty

Required views: frontal, frontal_smile, right_lateral, left_lateral, right_oblique, left_oblique, basal.

| id | Measurement | Kind | Side | Views | Endpoints | Formula |
|---|---|---|---|---|---|---|
| `intercanthal` | Intercanthal distance | distance | bilateral | frontal, frontal_smile | `en_R`, `en_L` | En(R)–En(L) |
| `nasal_width` | Nasal (alar) width | distance | bilateral | frontal, frontal_smile | `al_R`, `al_L` | Al(R)–Al(L) |
| `alar_base_width` | Alar base width | distance | bilateral | frontal, frontal_smile | `sbal_R`, `sbal_L` | Sbal(R)–Sbal(L) |
| `alar_intercanthal_ratio` | Alar width / intercanthal distance | ratio | bilateral | frontal, frontal_smile | `al_R`, `al_L`, `en_R`, `en_L` | (Al–Al) / (En–En) |
| `nasal_facial_width_ratio` | Nasal width / facial width | ratio | bilateral | frontal, frontal_smile | `al_R`, `al_L`, `zy_R`, `zy_L` | (Al–Al) / (Zy*–Zy*) |
| `nasal_mouth_ratio` | Nasal width / mouth width | ratio | bilateral | frontal, frontal_smile | `al_R`, `al_L`, `ch_R`, `ch_L` | (Al–Al) / (Ch–Ch) |
| `alar_flare_ratio` | Alar flare (alar width / alar base width) | ratio | bilateral | frontal, frontal_smile | `al_R`, `al_L`, `sbal_R`, `sbal_L` | (Al–Al) / (Sbal–Sbal) |
| `nasal_axis_deviation` | Nasal axis deviation (N→Sn vs facial midline) | angle | midline | frontal, frontal_smile | `n`, `sn`, `en_R`, `en_L` | angle between N→Sn and the perpendicular bisector of En–En; sign + = toward patient's left |
| `tip_midline_offset` | Tip (Prn) offset from facial midline | offset | midline | frontal, frontal_smile | `prn`, `en_R`, `en_L` | signed ⟂ distance of Prn from En–En bisector; + = patient's left |
| `dorsum_midline_offset` | Mid-dorsum (Rhi) offset from facial midline | offset | midline | frontal, frontal_smile | `rhi`, `en_R`, `en_L` | signed ⟂ distance of Rhi from En–En bisector; + = patient's left |
| `alar_asymmetry` | Alar asymmetry (Al distance from midline, R vs L) | index | bilateral | frontal, frontal_smile | `al_R`, `al_L`, `en_R`, `en_L` | \|d(Al R) − d(Al L)\| / mean × 100 |
| `alar_base_asymmetry` | Alar base position asymmetry (R vs L) | index | bilateral | frontal, frontal_smile | `sbal_R`, `sbal_L`, `en_R`, `en_L` | \|d(Sbal R) − d(Sbal L)\| / mean × 100 |
| `third_upper` | Upper facial third (Tr*–G) share | index | midline | frontal, frontal_smile | `tr`, `g`, `sn`, `me` | (Tr–G)/(Tr–Me) × 100 |
| `third_middle` | Middle facial third (G–Sn) share | index | midline | frontal, frontal_smile | `tr`, `g`, `sn`, `me` | (G–Sn)/(Tr–Me) × 100 |
| `third_lower` | Lower facial third (Sn–Me) share | index | midline | frontal, frontal_smile | `tr`, `g`, `sn`, `me` | (Sn–Me)/(Tr–Me) × 100 |
| `lower_third_split` | Upper lip / lower lip-chin (Sn–Sto : Sto–Me) | ratio | midline | frontal, frontal_smile | `sn`, `sto`, `me` | (Sn–Sto) / (Sto–Me) |
| `fifth_eye_R` | Eye fissure width R / intercanthal | ratio | R | frontal, frontal_smile | `ex_R`, `en_R`, `en_L` | (Ex R–En R) / (En–En) |
| `fifth_eye_L` | Eye fissure width L / intercanthal | ratio | L | frontal, frontal_smile | `ex_L`, `en_L`, `en_R` | (Ex L–En L) / (En–En) |
| `nasal_length_frontal` | Nasal height (N–Sn, frontal) | distance | midline | frontal, frontal_smile | `n`, `sn` | N–Sn |
| `nasal_index_frontal` | Nasal index (Al–Al / N–Sn × 100) | index | midline | frontal, frontal_smile | `al_R`, `al_L`, `n`, `sn` | (Al–Al)/(N–Sn) × 100 |
| `nasofrontal_angle` | Nasofrontal angle | angle | midline | right_lateral, left_lateral | `g`, `n`, `prn` | ∠ G–N–Prn (tangent convention: G–N and N–Prn lines) |
| `nasolabial_angle` | Nasolabial (columellolabial) angle | angle | midline | right_lateral, left_lateral | `cm`, `sn`, `ls` | ∠ Cm–Sn–Ls |
| `nasofacial_angle` | Nasofacial angle | angle | midline | right_lateral, left_lateral | `g`, `pg`, `n`, `prn` | angle between facial plane G–Pg and nasal dorsum line N–Prn |
| `nasomental_angle` | Nasomental angle | angle | midline | right_lateral, left_lateral | `n`, `prn`, `pg` | ∠ N–Prn–Pg |
| `nasal_length` | Nasal length (N–Prn) | distance | midline | right_lateral, left_lateral | `n`, `prn` | N–Prn |
| `nasal_length_midface_ratio` | Nasal length / midface height | ratio | midline | right_lateral, left_lateral | `n`, `prn`, `g`, `sn` | (N–Prn) / (G–Sn) |
| `goode_ratio` | Tip projection / nasal length (Goode) | ratio | midline | right_lateral, left_lateral | `n`, `prn`, `ac_R`, `ac_L` | ⟂ distance Prn to line N–Ac  ÷  N–Prn |
| `tip_projection` | Tip projection (Ac–Prn, Goode construction) | distance | midline | right_lateral, left_lateral | `n`, `prn`, `ac_R`, `ac_L` | ⟂ distance Prn to line N–Ac |
| `tip_rotation_horizontal` | Tip rotation (Sn→Prn vs image horizontal) | angle | midline | right_lateral, left_lateral | `sn`, `prn` | angle of Sn→Prn above true horizontal |
| `supratip_break` | Supratip break depth | offset | midline | right_lateral, left_lateral | `sp`, `n`, `prn` | ⟂ distance of Sp behind line N–Prn |
| `nasal_base_width` | Nasal base width (basal) | distance | bilateral | basal | `al_R`, `al_L` | Al(R)–Al(L) on basal view |
| `nostril_shape_R` | Nostril width/length R | ratio | R | basal | `nos_R_lat`, `nos_R_med`, `nos_R_ap`, `nos_R_base` | (lat–med) / (apex–base) |
| `nostril_shape_L` | Nostril width/length L | ratio | L | basal | `nos_L_lat`, `nos_L_med`, `nos_L_ap`, `nos_L_base` | (lat–med) / (apex–base) |
| `nostril_length_asymmetry` | Nostril length asymmetry | index | bilateral | basal | `nos_R_ap`, `nos_R_base`, `nos_L_ap`, `nos_L_base` | \|len R − len L\| / mean × 100 |
| `nostril_axis_R` | Nostril axis angle R (to columella line) | angle | R | basal | `nos_R_ap`, `nos_R_base`, `prn`, `sn` | angle between nostril long axis (base→apex) and Sn→Prn |
| `nostril_axis_L` | Nostril axis angle L (to columella line) | angle | L | basal | `nos_L_ap`, `nos_L_base`, `prn`, `sn` | angle between nostril long axis (base→apex) and Sn→Prn |
| `basal_tip_deviation` | Tip deviation on basal view | offset | midline | basal | `prn`, `al_R`, `al_L`, `sn` | offset of Prn from Sn along the Al(R)→Al(L) axis; + = patient's left |

## Blepharoplasty & brow lift

Required views: frontal, right_oblique, left_oblique, right_lateral, left_lateral.

| id | Measurement | Kind | Side | Views | Endpoints | Formula |
|---|---|---|---|---|---|---|
| `pfw_R` | Palpebral fissure width R | distance | R | frontal | `en_R`, `ex_R` | En–Ex |
| `pfh_R` | Palpebral fissure height R | distance | R | frontal | `ulm_R`, `llm_R` | ULM–LLM at pupil axis (direct) |
| `mrd1_R` | MRD1 R | distance | R | frontal | `pupil_R`, `ulm_R`, `en_R`, `en_L` | pupil centre → ULM (vertical, face-aligned); + = lid above centre |
| `mrd2_R` | MRD2 R | distance | R | frontal | `pupil_R`, `llm_R`, `en_R`, `en_L` | pupil centre → LLM (vertical, face-aligned) |
| `scleral_show_R` | Inferior scleral show R | offset | R | frontal | `il_R`, `llm_R`, `en_R`, `en_L` | LLM − inferior limbus (vertical); > 0 = sclera visible below the iris |
| `crease_R` | Upper lid crease height R | distance | R | frontal | `crease_R`, `ulm_R`, `en_R`, `en_L` | ULM → lid crease (vertical) |
| `canthal_tilt_R` | Canthal tilt R | angle | R | frontal | `en_R`, `ex_R`, `en_L` | angle of En→Ex above the intercanthal line; + = lateral canthus higher |
| `brow_m_R` | Brow medial height R | distance | R | frontal | `brm_R`, `pupil_R`, `pupil_L`, `en_R`, `en_L` | height above the interpupillary line (face-aligned) |
| `brow_c_R` | Brow central height R | distance | R | frontal | `brc_R`, `pupil_R`, `pupil_L`, `en_R`, `en_L` | height above the interpupillary line (face-aligned) |
| `brow_l_R` | Brow lateral height R | distance | R | frontal | `brl_R`, `pupil_R`, `pupil_L`, `en_R`, `en_L` | height above the interpupillary line (face-aligned) |
| `pfw_L` | Palpebral fissure width L | distance | L | frontal | `en_L`, `ex_L` | En–Ex |
| `pfh_L` | Palpebral fissure height L | distance | L | frontal | `ulm_L`, `llm_L` | ULM–LLM at pupil axis (direct) |
| `mrd1_L` | MRD1 L | distance | L | frontal | `pupil_L`, `ulm_L`, `en_R`, `en_L` | pupil centre → ULM (vertical, face-aligned); + = lid above centre |
| `mrd2_L` | MRD2 L | distance | L | frontal | `pupil_L`, `llm_L`, `en_R`, `en_L` | pupil centre → LLM (vertical, face-aligned) |
| `scleral_show_L` | Inferior scleral show L | offset | L | frontal | `il_L`, `llm_L`, `en_R`, `en_L` | LLM − inferior limbus (vertical); > 0 = sclera visible below the iris |
| `crease_L` | Upper lid crease height L | distance | L | frontal | `crease_L`, `ulm_L`, `en_R`, `en_L` | ULM → lid crease (vertical) |
| `canthal_tilt_L` | Canthal tilt L | angle | L | frontal | `en_L`, `ex_L`, `en_R` | angle of En→Ex above the intercanthal line; + = lateral canthus higher |
| `brow_m_L` | Brow medial height L | distance | L | frontal | `brm_L`, `pupil_R`, `pupil_L`, `en_R`, `en_L` | height above the interpupillary line (face-aligned) |
| `brow_c_L` | Brow central height L | distance | L | frontal | `brc_L`, `pupil_R`, `pupil_L`, `en_R`, `en_L` | height above the interpupillary line (face-aligned) |
| `brow_l_L` | Brow lateral height L | distance | L | frontal | `brl_L`, `pupil_R`, `pupil_L`, `en_R`, `en_L` | height above the interpupillary line (face-aligned) |
| `pf_height_asym` | Fissure height asymmetry R vs L | index | bilateral | frontal | `ulm_R`, `llm_R`, `ulm_L`, `llm_L`, `en_R`, `en_L` | \|h R − h L\| / mean × 100 |
| `brow_m_asym` | Brow medial height asymmetry | index | bilateral | frontal | `brm_R`, `brm_L`, `pupil_R`, `pupil_L`, `en_R`, `en_L` | \|h R − h L\| / mean × 100 |
| `brow_c_asym` | Brow central height asymmetry | index | bilateral | frontal | `brc_R`, `brc_L`, `pupil_R`, `pupil_L`, `en_R`, `en_L` | \|h R − h L\| / mean × 100 |
| `brow_l_asym` | Brow lateral height asymmetry | index | bilateral | frontal | `brl_R`, `brl_L`, `pupil_R`, `pupil_L`, `en_R`, `en_L` | \|h R − h L\| / mean × 100 |
| `brow_peak_R` | Brow contour angle R (medial–central–lateral) | angle | R | frontal | `brm_R`, `brc_R`, `brl_R` | ∠ Br-m–Br-c–Br-l (180° = flat) |
| `brow_peak_L` | Brow contour angle L (medial–central–lateral) | angle | L | frontal | `brm_L`, `brc_L`, `brl_L` | ∠ Br-m–Br-c–Br-l (180° = flat) |

## Face & neck lift

Required views: frontal, right_oblique, left_oblique, right_lateral, left_lateral.

| id | Measurement | Kind | Side | Views | Endpoints | Formula |
|---|---|---|---|---|---|---|
| `lower_face_height` | Lower facial height (Sn–Me) | distance | midline | frontal, right_lateral, left_lateral | `sn`, `me` | Sn → Me |
| `lower_face_ratio` | Lower / total facial height | ratio | midline | frontal, right_lateral, left_lateral | `sn`, `me`, `n` | (Sn–Me) / (N–Me) |
| `bigonial_bizygomatic` | Bigonial / facial width | ratio | bilateral | frontal | `go_R`, `go_L`, `zy_R`, `zy_L` | (Go*–Go*) / (Zy*–Zy*) |
| `jaw_mirror_asym` | Jawline contour mirror asymmetry | index | bilateral | frontal | `go_R`, `go_L`, `jaw1_R`, `jaw1_L`, `jaw2_R`, `jaw2_L`, `jaw3_R`, `jaw3_L`, `en_R`, `en_L` | mean \|reflect(R) − L\| / bigonial width (0 = symmetric) |
| `mandibular_angle_R` | Jaw contour angle R (Go–J2–Me) | angle | R | frontal | `go_R`, `jaw2_R`, `me` | ∠ Go*–J2–Me (frontal contour descriptor) |
| `mandibular_angle_L` | Jaw contour angle L (Go–J2–Me) | angle | L | frontal | `go_L`, `jaw2_L`, `me` | ∠ Go*–J2–Me (frontal contour descriptor) |
| `cervicomental_angle` | Cervicomental angle | angle | midline | right_lateral, left_lateral | `smt`, `cs`, `nk` | ∠ Smt–C–Nk: submental tangent vs anterior neck tangent, vertex at the cervicomental point |

## Otoplasty

Required views: frontal, right_oblique, left_oblique, right_lateral, left_lateral.

| id | Measurement | Kind | Side | Views | Endpoints | Formula |
|---|---|---|---|---|---|---|
| `aur_height_R` | Auricular height R | distance | R | right_lateral | `sa_R`, `lob_R` | Sa → Lob (maximum height) |
| `aur_width_R` | Auricular width R | distance | R | right_lateral | `pra_R`, `pa_R` | Pra → Pa |
| `aur_index_R` | Auricular index R (width/height) | index | R | right_lateral | `sa_R`, `lob_R`, `pra_R`, `pa_R` | (Pra–Pa)/(Sa–Lob) × 100 |
| `helix_head_up_R` | Helix-to-head distance, upper third R | distance | R | frontal | `hx_up_R`, `hd_up_R` | helical rim → adjacent head surface (frontal) |
| `helix_head_mid_R` | Helix-to-head distance, middle third R | distance | R | frontal | `hx_mid_R`, `hd_mid_R` | helical rim → adjacent head surface (frontal) |
| `helix_head_low_R` | Helix-to-head distance, lower third R | distance | R | frontal | `hx_low_R`, `hd_low_R` | helical rim → adjacent head surface (frontal) |
| `aur_height_L` | Auricular height L | distance | L | left_lateral | `sa_L`, `lob_L` | Sa → Lob (maximum height) |
| `aur_width_L` | Auricular width L | distance | L | left_lateral | `pra_L`, `pa_L` | Pra → Pa |
| `aur_index_L` | Auricular index L (width/height) | index | L | left_lateral | `sa_L`, `lob_L`, `pra_L`, `pa_L` | (Pra–Pa)/(Sa–Lob) × 100 |
| `helix_head_up_L` | Helix-to-head distance, upper third L | distance | L | frontal | `hx_up_L`, `hd_up_L` | helical rim → adjacent head surface (frontal) |
| `helix_head_mid_L` | Helix-to-head distance, middle third L | distance | L | frontal | `hx_mid_L`, `hd_mid_L` | helical rim → adjacent head surface (frontal) |
| `helix_head_low_L` | Helix-to-head distance, lower third L | distance | L | frontal | `hx_low_L`, `hd_low_L` | helical rim → adjacent head surface (frontal) |
| `helix_head_up_asym` | Helix-to-head R–L difference, upper third | index | bilateral | frontal | `hx_up_R`, `hd_up_R`, `hx_up_L`, `hd_up_L` | \|R − L\| / mean × 100 (natural asymmetry exists) |
| `helix_head_mid_asym` | Helix-to-head R–L difference, middle third | index | bilateral | frontal | `hx_mid_R`, `hd_mid_R`, `hx_mid_L`, `hd_mid_L` | \|R − L\| / mean × 100 (natural asymmetry exists) |
| `helix_head_low_asym` | Helix-to-head R–L difference, lower third | index | bilateral | frontal | `hx_low_R`, `hd_low_R`, `hx_low_L`, `hd_low_L` | \|R − L\| / mean × 100 (natural asymmetry exists) |

## Lip augmentation / reduction

Required views: frontal, frontal_smile, right_lateral, left_lateral, right_oblique, left_oblique.

| id | Measurement | Kind | Side | Views | Endpoints | Formula |
|---|---|---|---|---|---|---|
| `lip_width` | Lip width | distance | bilateral | frontal, frontal_smile | `ch_R`, `ch_L` | Ch(R)–Ch(L) |
| `upper_vermilion` | Upper vermilion height (central) | distance | midline | frontal, frontal_smile | `ls`, `sto`, `en_R`, `en_L` | Ls → Sto (vertical) |
| `lower_vermilion` | Lower vermilion height (central) | distance | midline | frontal, frontal_smile | `sto`, `li`, `en_R`, `en_L` | Sto → Li (vertical) |
| `upper_lower_ratio` | Upper : lower vermilion ratio | ratio | midline | frontal, frontal_smile | `ls`, `sto`, `li`, `en_R`, `en_L` | (Ls–Sto) / (Sto–Li) — descriptive, not an ideal |
| `cupid_width` | Cupid's bow peak-to-peak width | distance | bilateral | frontal, frontal_smile | `cph_R`, `cph_L` | Cph(R)–Cph(L) |
| `cupid_valley_depth` | Cupid's bow central valley depth | offset | midline | frontal, frontal_smile | `cph_R`, `cph_L`, `ls`, `en_R`, `en_L` | Ls below the peak-to-peak line (vertical) |
| `cupid_peak_asym` | Cupid's bow peak height asymmetry | offset | bilateral | frontal, frontal_smile | `cph_R`, `cph_L`, `en_R`, `en_L` | vertical offset Cph L − Cph R; + = left peak lower |
| `philtral_length` | Philtral length | distance | midline | frontal, frontal_smile, right_lateral, left_lateral | `sn`, `ls` | Sn → Ls |
| `commissure_vertical` | Commissure vertical offset (L − R) | offset | bilateral | frontal, frontal_smile | `ch_R`, `ch_L`, `en_R`, `en_L` | face-aligned vertical offset; + = left commissure lower |
| `commissure_horizontal_asym` | Commissure distance from midline, R vs L | index | bilateral | frontal, frontal_smile | `ch_R`, `ch_L`, `en_R`, `en_L` | \|d R − d L\| / mean × 100 |
| `lip_midline_offset` | Stomion offset from facial midline | offset | midline | frontal, frontal_smile | `sto`, `en_R`, `en_L` | + = toward patient's left |
| `upper_lip_eline` | Upper lip to E-line (Prn–Pg) | offset | midline | right_lateral, left_lateral | `ls`, `prn`, `pg`, `sn` | ⟂ distance of Ls from Prn–Pg; + = in front of the line |
| `lower_lip_eline` | Lower lip to E-line (Prn–Pg) | offset | midline | right_lateral, left_lateral | `li`, `prn`, `pg`, `sn` | ⟂ distance of Li from Prn–Pg; + = in front of the line |
