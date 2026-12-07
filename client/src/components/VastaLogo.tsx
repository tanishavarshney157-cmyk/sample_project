export function VastaLogo({
  variant = 'dark',
  compact = false,
}: {
  variant?: 'dark' | 'light';
  compact?: boolean;
}) {
  const primary = variant === 'light' ? '#FAF7EF' : '#063D30';
  const accent = '#C9A45C';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={compact ? 28 : 34}
        height={compact ? 28 : 34}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="4"
          fill={variant === 'light' ? 'rgba(6, 61, 48, 0.5)' : '#063D30'}
          stroke={accent}
          strokeWidth="1.5"
        />
        <path
          d="M32 10L37 16L32 22L27 16L32 10Z"
          stroke="#E8D5AD"
          strokeWidth="1.3"
          fill={accent}
          fillOpacity="0.28"
        />
        <path d="M18 25L32 51L46 25" stroke={accent} strokeWidth="2.5" strokeLinecap="square" />
        <path d="M23.5 25L32 41L40.5 25" stroke="#E8D5AD" strokeWidth="1.2" strokeLinecap="square" />
      </svg>
      <span className="flex flex-col leading-none">
        <span
          className="font-display text-xl font-semibold tracking-[0.26em] md:text-2xl"
          style={{ color: primary }}
        >
          VASTA
        </span>
        {!compact && (
          <span className="mt-0.5 text-[9px] font-medium uppercase tracking-[0.3em] text-[#C9A45C]">
            Fine Jewellery
          </span>
        )}
      </span>
    </span>
  );
}
