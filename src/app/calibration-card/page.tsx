import Link from "next/link";
import { Download, Printer } from "lucide-react";
import { CalibrationCard } from "@/components/CalibrationCard";
import { PrintButton } from "./PrintButton";

export const metadata = { title: "Calibration card · FaceMetrics" };

export default function CalibrationCardPage() {
  return (
    <div className="space-y-4">
      <section className="card no-print space-y-3">
        <h1 className="h2">Printable calibration card</h1>
        <p className="text-sm">Hold this card beside the face in the photo and FaceMetrics finds it by itself and sets the millimetre scale, in live and uploaded photos alike.</p>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>Print this page at <b>100% / Actual size</b>, not &ldquo;Fit to page&rdquo;. Plain white paper is fine; card stock lasts longer.</li>
          <li>Check one card with a ruler: the ruler printed on it should measure exactly 50 mm. If it doesn&rsquo;t, the printer scaled the page.</li>
          <li>Cut out a card. Keep it flat and clean, and use a fresh one when the print fades or bends.</li>
          <li>In the photo, hold it flat, facing the camera, at the side of the face and level with the cheek, so it sits in the same plane as what you measure.</li>
        </ol>
        <p className="text-xs text-muted">If the card is tilted, the app warns you, because its two edges then shrink by different amounts. If no card is found, setting the scale by hand from any ruler in the photo still works.</p>
        <div className="flex flex-wrap gap-2">
          <PrintButton><Printer className="size-4" aria-hidden /> Print cards</PrintButton>
          <a className="btn-secondary" href="/facemetrics-calibration-card.pdf" download><Download className="size-4" aria-hidden /> Download PDF</a>
          <Link className="btn-secondary" href="/reference">Photography protocol</Link>
        </div>
      </section>
      <section className="cal-sheet" aria-label="Sheet of six calibration cards">
        {Array.from({ length: 6 }, (_, i) => <CalibrationCard key={i} />)}
      </section>
    </div>
  );
}
