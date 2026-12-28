"use client";

/** Side-by-side inward-facing profile comparison for counselling or publication export. */
export default function MirroredProfiles({
  leftSrc, rightSrc, width, height,
}: { leftSrc: string; rightSrc: string; width: number; height: number }) {
  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-black">
      <figure className="relative m-0">
        <svg viewBox={`0 0 ${width} ${height}`} className="block w-full" role="img" aria-label="Left profile, facing inward">
          <g transform={`translate(${width},0) scale(-1,1)`}>
            <image href={leftSrc} width={width} height={height} />
          </g>
        </svg>
        <figcaption className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white">Left profile</figcaption>
      </figure>
      <figure className="relative m-0">
        <svg viewBox={`0 0 ${width} ${height}`} className="block w-full" role="img" aria-label="Right profile, facing inward">
          <image href={rightSrc} width={width} height={height} />
        </svg>
        <figcaption className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white">Right profile</figcaption>
      </figure>
    </div>
  );
}
