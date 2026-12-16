# Photographic standardisation (summary for implementation)

Sources: IMI National Guidelines for rhinoplasty/septorhinoplasty photography; published standards for photographic documentation in aesthetic surgery; Measurement Guide p.2 "Global image acquisition".
(Summarised principles – obtain the official IMI document for exact wording.)

- Views: frontal (neutral), right & left lateral (true profile), right & left oblique (≈45°), basal; add frontal smile for dynamic tip assessment.
- Head position: Frankfort horizontal parallel to the floor; no roll; for profile, the far-side eyelashes should not be visible.
- Camera: same lens/focal length and distance every visit; avoid wide-angle "selfie" distance (perspective distortion enlarges the nose); camera at subject eye level; tripod recommended.
- Lighting: diffuse, even, bilateral; no strong side shadow or specular glare; plain non-reflective background.
- Subject: spectacles removed, hair off forehead and ears, no make-up/jewellery where possible, neutral expression, lips relaxed, primary gaze.
- Reproduction ratio / scale: include a scale reference (ruler or sticker in the facial plane) when absolute measurement is required.

Implementation: `src/lib/quality/gates.ts` (QUALITY_VERSION). Thresholds are pilot values to be tuned against clinician acceptance.
