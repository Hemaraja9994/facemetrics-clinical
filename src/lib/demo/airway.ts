import { ellipseContour } from "@/lib/scanner/airway";
import { DEMO_SIZE } from "./landmarks";

/** Guided demo nostril outlines matching `drawBasal`. Right is slightly narrower. */
export function demoBasalContours(width = DEMO_SIZE.width, height = DEMO_SIZE.height) {
  return {
    right: ellipseContour(width * 0.43, height * 0.44, 28, 38),
    left: ellipseContour(width * 0.575, height * 0.445, 22, 34),
    columellaTop: { x: width * 0.50, y: height * 0.30 },
    columellaBase: { x: width * 0.505, y: height * 0.52 },
  };
}
