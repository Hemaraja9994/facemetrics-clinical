import { PageHero } from "@/components/ui";
import { DEVICE_DISCLAIMER, PATIENT_CONSENT_NOTICE } from "@/lib/legal";

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 text-sm leading-6">
      <PageHero title="Privacy, DPDP and HIPAA notice" subtitle={DEVICE_DISCLAIMER} />
      <section className="card space-y-2">
        <h2 className="h2">What this clinic system stores</h2>
        <p>FaceMetrics Clinical stores coded subject IDs, photographs, landmarks, measurements, questionnaires, counselling simulations and uploaded records. Direct identifiers such as names and phone numbers are not required in the app.</p>
        <p>India’s Digital Personal Data Protection Act, 2023 and HIPAA-style safeguards expect purpose limitation, access control, audit logs, retention limits and a way to fulfil access and erasure requests. This notice describes the product controls; the clinic remains the data fiduciary / covered entity.</p>
      </section>
      <section className="card space-y-2">
        <h2 className="h2">Patient notice</h2>
        <p className="whitespace-pre-wrap">{PATIENT_CONSENT_NOTICE}</p>
      </section>
      <section className="card space-y-2">
        <h2 className="h2">Controls in the app</h2>
        <ul className="list-disc pl-5">
          <li>Role-based sign-in, idle log-off and an append-only audit trail, including photo views.</li>
          <li>Optional local-only photo mode that keeps identifiable face photos in the browser.</li>
          <li>Admin erasure of a coded subject, including uploaded files.</li>
          <li>One-click export of records held for one coded patient.</li>
        </ul>
      </section>
    </div>
  );
}
