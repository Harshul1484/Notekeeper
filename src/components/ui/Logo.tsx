/** The app mark (public/logo.png). Rounded like an app icon; sized by the caller's className. */
export function Logo({ className = "" }: { className?: string }) {
  return <img src="/logo.png" alt="" draggable={false} className={`select-none ${className}`} />;
}
