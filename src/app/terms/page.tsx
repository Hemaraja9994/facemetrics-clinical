import { PageHero } from "@/components/ui";
import { DEVICE_DISCLAIMER } from "@/lib/legal";

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 text-sm leading-6">
      <PageHero title="Terms of use" subtitle={DEVICE_DISCLAIMER} />
      <section className="card space-y-2">
        <p>FaceMetrics Clinical is licensed for use by qualified clinicians and their authorised staff. Users must keep sign-in details private and must not enter unnecessary identifiers.</p>
        <p>Outputs are descriptive measurements and visual counselling aids for clinician interpretation. They are not a diagnosis, a treatment recommendation or a prediction of surgical results.</p>
        <p>Clinics are responsible for consent, ethics approval, device security and any local regulatory filings before clinical use.</p>
      </section>
    </div>
  );
}
