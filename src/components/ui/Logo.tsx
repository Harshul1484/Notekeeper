/** The app mark (public/logo.png, trimmed to the artwork on a transparent background); sized by the caller's className. */
export function Logo({ className = "" }: { className?: string }) {
  return <img src="/logo.png" alt="" draggable={false} className={`select-none ${className}`} />;
}
