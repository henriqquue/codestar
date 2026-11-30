interface CodeStarLogoProps {
  className?: string;
}

/** Marca CodeStar: sinais de código abraçam uma nota musical. */
export function CodeStarLogo({ className }: CodeStarLogoProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="codestar-logo-gradient" x1="5" y1="4" x2="44" y2="45" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3B82F6" />
          <stop offset="1" stopColor="#7C3AED" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="14" fill="url(#codestar-logo-gradient)" />
      <path d="M16 17L10.5 24L16 31M32 17L37.5 24L32 31" stroke="white" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24.5 14.5V27.7" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M24.5 14.8C27.8 14.5 29.1 15.8 28.5 17.8c-.3 1.2-1.1 2.2-2.1 2.8" stroke="white" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="21.5" cy="29" rx="3.4" ry="2.25" transform="rotate(-20 21.5 29)" fill="white" />
    </svg>
  );
}
