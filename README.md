# FaceMetrics Clinical

Standardized facial photodocumentation, quantitative anthropometric analysis, preoperative documentation and longitudinal outcome tracking for facial plastic and reconstructive surgery.

> Outputs are descriptive measurements for clinician interpretation. The app makes no diagnosis or treatment recommendation. Millimetre values are reported **only** when a scale reference is recorded in the photograph.

**Team:** Dr Vijayalakshmi Subramaniam, Professor, Department of ENT, Yenepoya Medical College, Mangaluru · Dr. Drishti, primary clinical contact · Technical support: Mr. Hemaraja Nayaka S

---

## Features (phases 1 and 2)

| Area | Status |
|---|---|
| Guided photography with live quality gates (pose, Frankfort tilt, distance, centring, lighting, side shadow, blur, expression, eyes open, resolution) and on-screen instructions ("Raise chin slightly", "Move camera 10 cm backward") | Done |
| On-device landmark detection (MediaPipe Face Landmarker, 478 points) mapped to clinical landmarks, with confidence flags | Done |
| Clinician landmark correction (drag / place), versioned with a required reason | Done |
| Calibration by scale reference (ruler in the facial plane) | Done |
| Rhinoplasty measurement set: frontal, lateral and basal | Done (definitions pending surgeon approval) |
| Blepharoplasty & brow lift: fissure width/height, MRD1/MRD2, inferior scleral show, lid crease height, canthal tilt, brow heights (medial/central/lateral) and asymmetry, brow contour; clinical findings (levator function, Bell phenomenon, snap-back, distraction…) | Done |
| Face & neck lift: lower facial height and ratio, bigonial/facial width, jawline mirror asymmetry, jaw contour angles, cervicomental angle; complication flags for clinician review | Done |
| Otoplasty: auricular height, width and index (lateral views), helix-to-head distance at three levels with R–L difference (frontal) | Done |
| Lip: lip width, vermilion heights and ratio, Cupid's bow width/valley/peak asymmetry, philtral length, commissure offsets, lip-to-E-line (profile) | Done |
| Post-operative regional tracking: 18 facial regions (dorsum, tip, alae, perinasal, infra-/periorbital, cheeks, lips, chin, jawline, forehead) with colour change (Δa*, ΔL*) and contour-area change after registration | Done |
| Right/left summary across views of a session | Done |
| Clinician-entered reference values and population selector (Indian data by default) | Done |
| Pre/post comparison: landmark registration, displacement vectors, overlay, colour-change (Δa*) map, measurement change table | Done |
| Subjects (pseudonymous), sessions, timepoints, consent, retention, surgeon-entered findings | Done |
| Append-only audit trail, JSON / CSV / annotated-image export | Done |
| PWA (manifest, service worker, installable) + Android packaging notes | Done |
| Unit tests for geometry, all modules, quality gates, comparison and regions | 64 tests |

## How it works (plain-language overview)

1. **Capture.** The camera screen runs MediaPipe in the browser about 8 times a second. From the face mesh it estimates head rotation, tilt, side tilt, distance and centring; from the pixels it checks brightness, side shadow and blur. The *Capture* button turns green only when every required check passes. A photo that fails can still be taken, but a written reason is required and stored.
2. **Landmarks.** The full-resolution still is analysed again; mesh points are converted to named clinical landmarks (e.g. mesh vertex 4 → pronasale). Points the model does not cover well, and all profile/basal points (alar crease, supratip, nostril points), are placed by the clinician by clicking.
3. **Measurements.** A pure calculation layer turns coordinates into angles, ratios and normalised distances. Distances are converted to mm only if calibrated; otherwise they are shown relative to a stated normaliser (e.g. "0.94 × intercanthal distance").
4. **Review.** Low-confidence points are ringed in red. Every correction creates a new landmark version linked to the previous one, and measurements are recomputed on the server from the saved coordinates.
5. **Compare.** Follow-up images are aligned to baseline using landmarks that the operation should not move (canthi, glabella, nasion), then changes are shown as vectors, an overlay and a colour-change map. A poor alignment is reported instead of hidden.

## Project layout

```
src/lib/types.ts               Data model (Landmark, Measurement, Session, Review, Quality)
src/lib/landmarks/catalog.ts   Landmark atlas + MediaPipe index mapping (MAPPING_VERSION)
src/lib/landmarks/confidence.ts Heuristic confidence (documented, versioned)
src/lib/measure/geometry.ts    Angles, distances, midline, Procrustes registration
src/lib/measure/engine.ts      Measurement engine, calibration rule (PROTOCOL_VERSION)
src/lib/modules/               rhinoplasty, eyelid, lip, faceneck, otoplasty + registry
src/lib/compare/regions.ts     Post-op facial regions (generated from the canonical mesh)
src/lib/quality/gates.ts       Photo quality gates (QUALITY_VERSION)
src/lib/compare/change.ts      Serial comparison maths
src/lib/reference/india.ts     Indian reference data (cited, separate from code logic)
src/lib/server/context.ts      Auth (sessions; Access optional), audit, helpers
src/lib/server/auth.ts         Password hashing (PBKDF2), session cookies
src/app/api/...                REST API (D1 + photo storage)
src/app/...                    Pages (dashboard, subjects, sessions, capture, image review, compare, reference, about)
migrations/                    D1 SQL schema (audit_log is append-only via triggers)
reference/                     Versioned knowledge base (source documents, summaries, `npm run ref`)
android/                       Play Store packaging notes, store assets, assetlinks template
tests/                         Vitest unit tests
```

## Local development

Requirements: Node.js 20+.

```bash
npm install                     # also copies the MediaPipe wasm runtime into public/
npm test                        # unit tests
npm run db:migrate:local        # create the local D1 database (SQLite)
npm run dev                     # http://localhost:3000
```

Local sign-in: `.dev.vars` sets `ALLOW_DEV_AUTH=true` and `DEV_USER_EMAIL=dev.surgeon@example.org` (seeded as admin by migration 0002). The camera requires `localhost` or HTTPS.

To run the real Cloudflare runtime locally: `npm run preview`.

## Interface ("clinical glass")

- Design tokens are CSS variables in `src/app/globals.css` (`--ink`, `--glass`, `--teal`, `--gold`, `--paper`, …); Tailwind's neutral/status scales are re-mapped onto them so there is one palette.
- Glass primitives: `glass`, `glass-strong`, `card`, `paper` (measurement read-outs), `chip`, `btn-primary`, `btn-secondary`; 3D clinical icons in `src/components/Icon3D.tsx`; module slabs in `src/components/ModuleSlabs.tsx`.
- Fonts are self-hosted (Source Sans 3 for UI, IBM Plex Sans with tabular numerals for numbers).
- Ctrl/Cmd-K command palette; density toggle (Comfortable / Compact); arrow keys nudge the selected landmark (Shift = 5 px) and Ctrl/Cmd-Z undoes; `prefers-reduced-motion` freezes tilt.
- Print summary at `/sessions/:id/print` is black on white.
- Optional clinic name in the top bar: set `NEXT_PUBLIC_CLINIC_NAME` at build time.
- Landmark and formula reference: `docs/landmarks.md` (generated; `npm run docs:landmarks`, checked by the test suite).

## Deploying to Cloudflare (Workers + D1 + KV/R2)

1. Create a Cloudflare account and log in: `npx wrangler login`
2. Create the database: `npx wrangler d1 create facemetrics` and copy the database_id into wrangler.jsonc.
   Photographs are stored in Workers KV (`PHOTOS_KV`), which is created automatically on the first deploy and needs no payment method.
   Optional, later: enable R2, run `npx wrangler r2 bucket create facemetrics-photos` and add the `PHOTOS` R2 binding shown in wrangler.jsonc; the app then uses R2 for new photos. (Photos already in KV are not moved.)
3. Apply the schema: `npm run db:migrate:remote` (run again after each update that adds a file in `migrations/`)
4. Add users (roles: `admin`, `surgeon`, `staff`):
   ```bash
   npx wrangler d1 execute facemetrics --remote --command \
     "INSERT INTO users (email, display_name, role) VALUES ('surgeon@yourhospital.org','Dr X','surgeon')"
   ```
   Then deactivate the development user: `UPDATE users SET active = 0 WHERE email = 'dev.surgeon@example.org'`.
5. Deploy: `npm run deploy`. To deploy automatically from GitHub instead (Workers → Settings → Build), set **Build command** `npx opennextjs-cloudflare build` and **Deploy command** `npx opennextjs-cloudflare deploy`.
6. **Sign-in (built in, free).** The app has its own email + password login (`AUTH_MODE` = `"password"`).
   - Set a one-time setup code: `npx wrangler secret put SETUP_CODE` (12+ random characters).
   - Open the site → **Sign in → First-time setup**, enter the admin e-mail (must already be in `users`), the setup code and a new password.
   - Then remove the code: `npx wrangler secret delete SETUP_CODE`.
   - Add colleagues on the **Team** page with a temporary password; they must change it at first sign-in. Admins can reset passwords and deactivate accounts there.
   - Passwords are stored as salted PBKDF2-SHA256 hashes; sessions last 12 hours (HttpOnly, Secure cookie); 5 wrong attempts lock the account for 15 minutes; all sign-ins are in the audit log.
   - Optional: to use Cloudflare Access instead, set `AUTH_MODE` = `"access"`. Keep `ALLOW_DEV_AUTH` = `"false"` in production.
7. Optional: custom domain (Workers → your worker → Settings → Domains).

### Environment and bindings

| Name | Type | Purpose |
|---|---|---|
| `DB` | D1 binding | Patient records, landmarks, measurements, audit |
| `PHOTOS_KV` | KV binding | Photographs (private; served only through `/api/images/:id/file`) |
| `PHOTOS` | R2 binding (optional) | Used instead of KV for photographs when bound |
| `ALLOW_DEV_AUTH` | var | `"true"` only for local development |
| `DEV_USER_EMAIL` | var (`.dev.vars`) | Local development identity |
| `RETENTION_DAYS_DEFAULT` | var | Default retention period for new subjects |

Security headers (CSP, HSTS, no framing, camera allowed for this origin only) are set in `next.config.ts`. Photos are re-encoded from the camera canvas, so they carry no EXIF or GPS data. No image leaves the device for analysis; landmark detection runs locally.

## Android / Google Play

The app is a PWA first. See [android/README.md](android/README.md) for Trusted Web Activity (Bubblewrap) and Capacitor packaging, Digital Asset Links, and store listing placeholders. Store assets are in `android/store-assets/`.

## Clinical and data-protection notes

- **Pseudonymous IDs** (`FM-XXXXXX`) only. Do not enter names, phone numbers or hospital numbers; keep the key that links pseudonym to patient in hospital records.
- **Consent**: photography consent is required before a subject can be registered or photographed; research and publication consent are recorded separately.
- **Retention**: each subject has a retention date; deletion removes photos from storage and clears free-text history while keeping the audit trail.
- **Audit**: every capture, override, landmark correction, measurement computation, finding, export and deletion is logged in an append-only table.
- Designed with HIPAA-style safeguards and India's Digital Personal Data Protection Act, 2023 in mind; a formal compliance review and institutional ethics approval are still required before clinical use.

## Versioning

Every stored result carries the versions that produced it: `fm-protocol` (formulas), `fm-map` (mesh → landmark mapping), `fm-quality` (gates), `fm-heuristic-conf` (confidence), `fm-ref-india` (reference data) and the model version. Bump the relevant constant whenever a definition changes.

## Known limitations / next steps

- Landmark mapping and pose sign conventions were unit-tested with synthetic geometry; they must be checked on real consented photographs in the pilot (compare against expert annotation; report pixel and calibrated-mm error, intra-/inter-rater agreement).
- MediaPipe is a frontal-face model: profile and basal landmarks are clinician-placed in this phase. A dedicated profile landmark model is a candidate for phase 2.
- Indian reference values are from PubMed abstracts only; full-text extraction (with SDs) is pending clinician review (`reference/knowledge/indian-norms.md`).
- Rhinoplasty formulas follow standard published conventions and await approval by the surgical team; the Measurement Guide does not yet include a rhinoplasty section.
