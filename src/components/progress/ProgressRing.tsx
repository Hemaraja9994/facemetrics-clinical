/** A small completion ring: violet arc on a pale track, with the percentage or a tick in the middle. */
export default function ProgressRing({ value, size = 44, stroke = 5, label, done }: { value: number; size?: number; stroke?: number; label?: string; done?: boolean }) {
  const v = Math.max(0, Math.min(1, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.round(v * 100);
  const complete = done ?? pct >= 100;
  return (
    <span className="progress-ring" style={{ width: size, height: size }} role="img" aria-label={label ?? `${pct}% complete`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#ebe7f4" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={complete ? "#5b30d9" : "#7048f0"} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={`${c * v} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <span className="progress-ring-text" style={{ fontSize: Math.max(9, size * 0.26) }}>
        {complete ? <svg viewBox="0 0 16 16" width={size * 0.38} height={size * 0.38} aria-hidden><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="#5b30d9" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg> : `${pct}%`}
      </span>
    </span>
  );
}
