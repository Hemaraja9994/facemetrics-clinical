import { PROTOCOL_VERSION } from "@/lib/measure/engine";
import { MAPPING_VERSION } from "@/lib/landmarks/catalog";
import { QUALITY_VERSION } from "@/lib/quality/gates";
import { REFERENCE_VERSION } from "@/lib/reference/india";
import { MODEL_VERSION } from "@/lib/landmarks/fromMesh";
import { CONFIDENCE_METHOD } from "@/lib/landmarks/confidence";
import { PageHero } from "@/components/ui";

export default function About() {
  return (
    <div className="mx-auto max-w-3xl space-y-5 text-sm leading-6">
      <PageHero title="About FaceMetrics Clinical" subtitle="FaceMetrics Clinical supports standardized facial photodocumentation, quantitative anthropometric analysis, preoperative documentation and longitudinal outcome tracking in facial plastic and reconstructive surgery. It relies on established computer-vision landmark detection, published measurement conventions and clinician review." />
      <section className="card">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-brand">Yenepoya Medical College</p>
        <h2 className="h2 mb-2 mt-1">Team</h2>
        <ul className="space-y-2">
          <li className="list-row"><span className="icon-tile icon-violet" aria-hidden>YS</span><span><b>Dr Vijayalakshmi Subramaniam</b> — Professor, Department of ENT, Yenepoya Medical College, Mangaluru</span></li>
          <li className="list-row"><span className="icon-tile icon-coral" aria-hidden>D</span><span><b>Dr. Drishti</b> — Primary clinical contact</span></li>
          <li className="list-row"><span className="icon-tile icon-blue" aria-hidden>HN</span><span><b>Mr. Hemaraja Nayaka S</b> — Technical support</span></li>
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
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-2xl bg-[#f6f3fc] px-3 py-2"><dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">Measurement protocol</dt><dd className="font-mono text-xs">{PROTOCOL_VERSION}</dd></div>
          <div className="rounded-2xl bg-[#f6f3fc] px-3 py-2"><dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">Landmark mapping</dt><dd className="font-mono text-xs">{MAPPING_VERSION}</dd></div>
          <div className="rounded-2xl bg-[#f6f3fc] px-3 py-2"><dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">Landmark model</dt><dd className="font-mono text-xs">{MODEL_VERSION}</dd></div>
          <div className="rounded-2xl bg-[#f6f3fc] px-3 py-2"><dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">Confidence method</dt><dd className="font-mono text-xs">{CONFIDENCE_METHOD}</dd></div>
          <div className="rounded-2xl bg-[#f6f3fc] px-3 py-2"><dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">Quality gates</dt><dd className="font-mono text-xs">{QUALITY_VERSION}</dd></div>
          <div className="rounded-2xl bg-[#f6f3fc] px-3 py-2"><dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">Reference data</dt><dd className="font-mono text-xs">{REFERENCE_VERSION}</dd></div>
        </dl>
      </section>
      <p className="text-xs text-muted">Landmark detection: Google MediaPipe Face Landmarker (Apache License 2.0), run entirely on the device.</p>
    </div>
  );
}
