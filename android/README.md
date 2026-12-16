# Android / Google Play packaging

FaceMetrics Clinical is built as a Progressive Web App first. The same deployed site can be shipped to Google Play in two ways.

## Option A (recommended): Trusted Web Activity (TWA) with Bubblewrap

A TWA opens the deployed PWA full-screen inside Chrome, so camera, WebGL and the service worker behave exactly as on the web. Updates ship by redeploying the website.

1. Deploy to Cloudflare and note the HTTPS URL (e.g. `https://facemetrics.example.org`).
2. Install Bubblewrap: `npm i -g @bubblewrap/cli`
3. `bubblewrap init --manifest https://facemetrics.example.org/manifest.webmanifest`
   - Package id: `org.yenepoya.facemetrics` (placeholder – confirm)
   - Splash/theme colour: `#115e59`
4. `bubblewrap build` → produces `app-release-bundle.aab` and a signing key. **Keep the keystore safe**; losing it blocks future updates.
5. Digital Asset Links: copy the SHA-256 fingerprint printed by Bubblewrap into `public/.well-known/assetlinks.json` (template in this folder), redeploy, and verify with
   `https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://YOUR-DOMAIN&relation=delegate_permission/common.handle_all_urls`
6. Upload the `.aab` to the Google Play Console (internal testing track first).

Note: Cloudflare Access (the login layer) must allow the TWA. Use Access with an identity provider login page; the TWA shows it like a browser would.

## Option B: Capacitor

Use when native features are needed later (e.g. Camera2 manual focus/exposure lock, offline encrypted storage).

```bash
npm i @capacitor/core @capacitor/cli @capacitor/android
npx cap init "FaceMetrics Clinical" org.yenepoya.facemetrics --web-dir=out
npx cap add android
```

This app uses server API routes, so point Capacitor at the deployed site instead of bundling static files:

```json
// capacitor.config.json
{ "appId": "org.yenepoya.facemetrics", "appName": "FaceMetrics Clinical", "server": { "url": "https://facemetrics.example.org", "cleartext": false } }
```

Then add `<uses-permission android:name="android.permission.CAMERA" />` to `android/app/src/main/AndroidManifest.xml`, open in Android Studio (`npx cap open android`) and build a signed bundle.

## Store listing placeholders

| Field | Placeholder |
|---|---|
| App name | FaceMetrics Clinical |
| Short description (80) | Standardized facial photography and measurements for surgeons. |
| Full description | Guided clinical photography with real-time quality checks, automatic facial landmarks, calibrated anthropometric measurements, pre/post comparison and audit trail. For use by qualified clinicians. Not a diagnostic device. |
| Category | Medical |
| Developer / team | Dept. of ENT, Yenepoya Medical College — Dr Vijayalakshmi Subramaniam (Professor, ENT); technical support: Mr. Hemaraja Nayaka S |
| Contact e-mail | _to be provided_ |
| Privacy policy URL | _required by Play – to be written and hosted_ |
| Content rating | Complete the questionnaire (medical reference, no user-generated public content) |
| Data safety | Photos and health info collected, encrypted in transit, not shared with third parties, deletion on request |

Assets in `store-assets/`: 512×512 icon, 1024×500 feature graphic, splash image. Phone/tablet screenshots must be taken from the running app (use synthetic or consented images only).
