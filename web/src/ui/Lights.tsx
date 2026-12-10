/** A string of twinkling Christmas lights (pure CSS), used as a festive divider. */
const COLORS = ["#ff3b4f", "#ffc857", "#5ad1ff", "#7dff9a", "#ff8ad8"];
export function Lights({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none flex w-full justify-between overflow-hidden ${className}`}>
      {Array.from({ length: 36 }, (_, i) => (
        <span key={i} className="xmas-bulb" style={{ background: COLORS[i % 5], color: COLORS[i % 5], animationDelay: `${(i % 7) * 0.35}s`, marginTop: i % 2 ? 6 : 0 }} />
      ))}
    </div>
  );
}
