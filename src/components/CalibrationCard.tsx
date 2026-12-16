import { CARD } from "@/lib/calibration/card";

/** One printable calibration card, drawn in millimetres so it prints at true size. 72 × 58 mm. */
export function CalibrationCard() {
  const o = { x: 10, y: 10 };
  const markers = [[0, 0], [CARD.edgeXMm, 0], [0, CARD.edgeYMm]].map(([x, y]) => ({ x: o.x + x, y: o.y + y }));
  const rulerY = 50;
  const ticks = Array.from({ length: CARD.edgeXMm + 1 }, (_, i) => i);
  return (
    <svg width="72mm" height="58mm" viewBox="0 0 72 58" xmlns="http://www.w3.org/2000/svg" className="cal-card" role="img" aria-label="FaceMetrics calibration card">
      <rect x="0.15" y="0.15" width="71.7" height="57.7" rx="3" fill="#fff" stroke="#9a92b8" strokeWidth="0.3" strokeDasharray="1.2 0.8" />
      {markers.map((m, i) => (
        <g key={i}>
          <circle cx={m.x} cy={m.y} r={(CARD.outerRadiusMm + CARD.ringInnerRadiusMm) / 2} fill="none" stroke="#000" strokeWidth={CARD.outerRadiusMm - CARD.ringInnerRadiusMm} />
          <circle cx={m.x} cy={m.y} r={CARD.dotRadiusMm} fill="#000" />
        </g>
      ))}
      <text x="21" y="22" fontSize="3.4" fontWeight="700" fill="#1b1530" fontFamily="Arial, sans-serif">FaceMetrics</text>
      <text x="21" y="26.4" fontSize="2.6" fill="#1b1530" fontFamily="Arial, sans-serif">Calibration card {CARD.version}</text>
      <text x="21" y="31.5" fontSize="2.1" fill="#5a5470" fontFamily="Arial, sans-serif">Hold flat, beside the face,</text>
      <text x="21" y="34.4" fontSize="2.1" fill="#5a5470" fontFamily="Arial, sans-serif">level with the cheek. Keep</text>
      <text x="21" y="37.3" fontSize="2.1" fill="#5a5470" fontFamily="Arial, sans-serif">all three rings in the photo.</text>
      <text x="21" y="42.4" fontSize="1.9" fill="#5b30d9" fontFamily="Arial, sans-serif">Ring centres: 50 mm across, 30 mm down</text>
      {/* 50 mm ruler: check it after printing */}
      <line x1={o.x} y1={rulerY} x2={o.x + CARD.edgeXMm} y2={rulerY} stroke="#000" strokeWidth="0.25" />
      {ticks.map((t) => <line key={t} x1={o.x + t} y1={rulerY} x2={o.x + t} y2={rulerY + (t % 10 === 0 ? 3 : t % 5 === 0 ? 2 : 1.2)} stroke="#000" strokeWidth={t % 10 === 0 ? 0.25 : 0.15} />)}
      {[0, 1, 2, 3, 4, 5].map((c) => <text key={c} x={o.x + c * 10} y={rulerY + 5.6} fontSize="2" textAnchor="middle" fill="#1b1530" fontFamily="Arial, sans-serif">{c}</text>)}
      <text x={o.x + CARD.edgeXMm + 2} y={rulerY + 3} fontSize="1.9" fill="#5a5470" fontFamily="Arial, sans-serif">cm</text>
    </svg>
  );
}
