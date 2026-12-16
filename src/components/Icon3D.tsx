/**
 * Clinical icon set: simple geometric glyphs drawn as two stacked planes
 * (a darker back plane offset down-right, a lit front plane) on a round glass
 * plinth with a soft contact shadow, tilted ~10° so each reads as an object on
 * the surface. Static: icons never spin, bounce or pulse.
 */
export type IconName =
  | "camera" | "face" | "calipers" | "split" | "droplet" | "bruise"
  | "ear" | "eye" | "nose" | "lip" | "neck" | "shield" | "clipboard";

const GLYPHS: Record<IconName, React.ReactNode> = {
  camera: <><rect x="14" y="22" width="36" height="24" rx="6" /><path d="M24 22l3-5h10l3 5z" /><circle cx="32" cy="34" r="7" className="cut" /></>,
  face: <><ellipse cx="32" cy="32" rx="15" ry="19" /><path d="M32 13v38" className="line" /><path d="M23 29h6M35 29h6" className="line" /></>,
  calipers: <><path d="M16 16h32v7H16z" /><path d="M18 23h7v24l-3.5 5-3.5-5z" /><path d="M39 23h7v24l-3.5 5-3.5-5z" /></>,
  split: <><rect x="12" y="16" width="19" height="32" rx="4" /><rect x="33" y="16" width="19" height="32" rx="4" className="alt" /></>,
  droplet: <path d="M32 12c8 11 14 18 14 26a14 14 0 0 1-28 0c0-8 6-15 14-26z" />,
  bruise: <><ellipse cx="30" cy="33" rx="16" ry="12" /><ellipse cx="36" cy="30" rx="7" ry="5" className="alt" /></>,
  ear: <path d="M36 12c9 0 14 7 14 15 0 9-8 11-9 18-1 6-5 9-10 9-4 0-7-3-7-6h6c0 1 1 2 2 2 2 0 3-2 3-5 1-8 9-10 9-18 0-5-3-9-8-9-6 0-9 4-9 9h-6c0-9 6-15 15-15z" />,
  eye: <><path d="M10 32c6-9 14-13 22-13s16 4 22 13c-6 9-14 13-22 13S16 41 10 32z" /><circle cx="32" cy="32" r="7" className="alt" /></>,
  nose: <path d="M30 12h6l6 26c4 2 6 5 6 8 0 4-4 6-9 6-3 0-5-1-7-3-2 2-4 3-7 3-5 0-9-2-9-6 0-3 2-6 6-8z" />,
  lip: <><path d="M10 31c6-6 12-9 16-7 3 1 4 3 6 3s3-2 6-3c4-2 10 1 16 7H10z" /><path d="M10 33h44c-6 9-14 12-22 12s-16-3-22-12z" className="alt" /></>,
  neck: <><path d="M20 12h24v10c0 6-3 9-3 14v16H23V36c0-5-3-8-3-14z" /><path d="M23 40c5 3 13 3 18 0" className="line" /></>,
  shield: <><path d="M32 10l18 6v14c0 12-8 20-18 24-10-4-18-12-18-24V16z" /><path d="M25 32l5 5 10-11" className="line" /></>,
  clipboard: <><rect x="16" y="14" width="32" height="40" rx="5" /><rect x="25" y="10" width="14" height="8" rx="3" className="alt" /><path d="M23 30h18M23 37h18M23 44h11" className="line" /></>,
};

export default function Icon3D({ name, size = 56, label }: { name: IconName; size?: number; label?: string }) {
  const id = `g-${name}`;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {/* plinth */}
      <span className="absolute inset-0 rounded-full" style={{ background: "radial-gradient(circle at 50% 30%, rgba(255,255,255,0.22), rgba(255,255,255,0.05) 70%)", border: "1px solid var(--stroke)", boxShadow: "inset 0 1px 0 var(--highlight), 0 10px 18px rgba(0,0,0,0.45)" }} />
      <svg viewBox="0 0 64 64" width={size * 0.72} height={size * 0.72} style={{ transform: "rotate(-10deg) skewX(-4deg)", overflow: "visible" }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9ff0ec" />
            <stop offset="1" stopColor="#1f8a8a" />
          </linearGradient>
        </defs>
        <ellipse cx="34" cy="58" rx="18" ry="3" fill="rgba(0,0,0,0.45)" />
        {/* back plane */}
        <g transform="translate(2.5 3.5)" fill="#0b3b44" stroke="#0b3b44" strokeWidth="1" className="[&_.line]:fill-none [&_.line]:stroke-[3] [&_.cut]:fill-[#0b3b44]">{GLYPHS[name]}</g>
        {/* front plane */}
        <g fill={`url(#${id})`} stroke="rgba(255,255,255,0.75)" strokeWidth="0.8" strokeLinejoin="round"
          className="[&_.line]:fill-none [&_.line]:stroke-[#07131c] [&_.line]:stroke-[2.5] [&_.line]:[stroke-linecap:round] [&_.alt]:fill-[#e4b15a] [&_.cut]:fill-[#07131c]">{GLYPHS[name]}</g>
      </svg>
    </span>
  );
}

export const MODULE_ICON: Record<string, IconName> = {
  rhinoplasty: "nose",
  blepharoplasty_brow: "eye",
  face_neck_lift: "neck",
  otoplasty: "ear",
  lip: "lip",
};
