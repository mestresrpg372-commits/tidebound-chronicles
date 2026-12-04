export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2 ${className}`}>
      <svg viewBox="0 0 32 32" className="size-7 shrink-0 text-primary" aria-hidden="true">
        <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M16 4 L19 16 L16 28 L13 16 Z" fill="currentColor" />
        <path d="M4 16 L16 13.5 L28 16 L16 18.5 Z" fill="currentColor" opacity="0.5" />
      </svg>
      <span className="font-display text-lg font-bold tracking-wider">GRAND LINE</span>
    </span>
  );
}
