/** Dynamic facial metrics from MediaPipe's 52 blendshapes. Descriptive only. */

export interface BlendMap { [name: string]: number }

export interface DynamicMetrics {
  smileLeft: number;
  smileRight: number;
  smileSymmetry: number;
  commissureExcursion: number;
  browElevationLeft: number;
  browElevationRight: number;
  browSymmetry: number;
  lipPucker: number;
  jawOpen: number;
}

const g = (b: BlendMap, k: string) => b[k] ?? 0;

export function dynamicMetrics(b: BlendMap): DynamicMetrics {
  const smileLeft = g(b, "mouthSmileLeft");
  const smileRight = g(b, "mouthSmileRight");
  const browL = (g(b, "browOuterUpLeft") + g(b, "browInnerUp")) / 2;
  const browR = (g(b, "browOuterUpRight") + g(b, "browInnerUp")) / 2;
  const smileMax = Math.max(smileLeft, smileRight, 0.001);
  const browMax = Math.max(browL, browR, 0.001);
  return {
    smileLeft, smileRight,
    smileSymmetry: 1 - Math.abs(smileLeft - smileRight) / smileMax,
    commissureExcursion: (smileLeft + smileRight) / 2,
    browElevationLeft: browL, browElevationRight: browR,
    browSymmetry: 1 - Math.abs(browL - browR) / browMax,
    lipPucker: g(b, "mouthPucker"),
    jawOpen: g(b, "jawOpen"),
  };
}

export interface DynamicSimSliders {
  lipVolume: number;
  lipWidth: number;
  foreheadFill: number;
  browLift: number;
}

export const ZERO_DYNAMIC: DynamicSimSliders = { lipVolume: 0, lipWidth: 0, foreheadFill: 0, browLift: 0 };
