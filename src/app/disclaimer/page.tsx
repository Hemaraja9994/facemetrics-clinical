import { PageHero } from "@/components/ui";
import { DEVICE_DISCLAIMER, SIMULATION_WATERMARK } from "@/lib/legal";

export default function DisclaimerPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 text-sm leading-6">
      <PageHero title="Clinical decision support disclaimer" subtitle={DEVICE_DISCLAIMER} />
      <section className="card space-y-2">
        <p>{DEVICE_DISCLAIMER}</p>
        <p>Millimetre values appear only when a scale is recorded. Estimated scales show an error margin. Simulations carry the label “{SIMULATION_WATERMARK}”.</p>
        <p>3D views and skeletal overlays are relative drawings from a 2D photograph. They are not CT or CBCT reconstructions.</p>
      </section>
    </div>
  );
}
