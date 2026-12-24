const WIDTHS = [62, 150, 84, 132, 66, 104];

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display font-extrabold leading-none ${className}`} role="img" aria-label="SONORA">
      {"SONORA".split("").map((c, i) => (
        <span key={i} aria-hidden style={{ fontStretch: `${WIDTHS[i]}%` }}>{c}</span>
      ))}
    </span>
  );
}
