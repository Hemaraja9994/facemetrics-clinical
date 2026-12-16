import { PROTOCOL_VERSION } from "@/lib/measure/engine";
import { MAPPING_VERSION } from "@/lib/landmarks/catalog";
import { QUALITY_VERSION } from "@/lib/quality/gates";
import { REFERENCE_VERSION } from "@/lib/reference/india";
import { MODEL_VERSION } from "@/lib/landmarks/fromMesh";
import { CONFIDENCE_METHOD } from "@/lib/landmarks/confidence";

export default function About() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 text-sm leading-6">
      <h1 className="h1">About FaceMetrics Clinical</h1>
      <p>FaceMetrics Clinical supports standardized facial photodocumentation, quantitative anthropometric analysis, preoperative documentation and longitudinal outcome tracking in facial plastic and reconstructive surgery. It relies on established computer-vision landmark detection, published measurement conventions and clinician review.</p>
      <section className="card">
        <h2 className="h2 mb-2">Team</h2>
        <ul className="space-y-1">
          <li><b>Dr Vijayalakshmi Subramaniam</b> — Professor, Department of ENT, Yenepoya Medical College, Mangaluru</li>
          <li><b>Dr. Drishti</b> — Primary clinical contact</li>
          <li><b>Mr. Hemaraja Nayaka S</b> — Technical support</li>
        </ul>
      </section>
      <section className="card">
        <h2 className="h2 mb-2">Intended use and limitations</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Outputs are descriptive measurements for clinician interpretation. The app makes no diagnosis or treatment recommendation.</li>
          <li>Millimetre values are reported only when a scale reference is recorded in the photograph. Otherwise ratios, angles and normalised distances are shown.</li>
          <li>Landmark confidence is a documented heuristic, not a validated accuracy estimate. Low-confidence points are flagged for review and every point can be corrected; corrections are versioned and audited.</li>
          <li>Reference values vary by population, age, sex and protocol and are shown for context only, never as an aesthetic target.</li>
          <li>Validation (landmark error, intra- and inter-rater reliability) is required before any clinical decision use.</li>
        </ul>
      </section>
      <section className="card">
        <h2 className="h2 mb-2">Versions</h2>
        <dl className="grid grid-cols-[180px_1fr] gap-y-1 font-mono text-xs">
          <dt>Measurement protocol</dt><dd>{PROTOCOL_VERSION}</dd>
          <dt>Landmark mapping</dt><dd>{MAPPING_VERSION}</dd>
          <dt>Landmark model</dt><dd>{MODEL_VERSION}</dd>
          <dt>Confidence method</dt><dd>{CONFIDENCE_METHOD}</dd>
          <dt>Quality gates</dt><dd>{QUALITY_VERSION}</dd>
          <dt>Reference data</dt><dd>{REFERENCE_VERSION}</dd>
        </dl>
      </section>
      <p className="text-xs text-slate-500">Landmark detection: Google MediaPipe Face Landmarker (Apache License 2.0), run entirely on the device.</p>
    </div>
  );
}
