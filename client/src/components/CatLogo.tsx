export function CatLogo({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`cat-logo ${className}`.trim()}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="60" cy="60" r="54" stroke="currentColor" strokeWidth="5" opacity="0.18" />
      <ellipse cx="60" cy="96" rx="20" ry="6" fill="currentColor" opacity="0.16" />
      <g className="logo-tail">
        <path
          d="M68 76C77 78 84 84 87 92C88 97 85 101 80 103"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </g>
      <path d="M45 32C45 26 48 20 53 18L58 28L45 32Z" fill="currentColor" />
      <path d="M75 32C75 26 72 20 67 18L62 28L75 32Z" fill="currentColor" />
      <circle cx="60" cy="35" r="15" fill="currentColor" />
      <path d="M42 58C42 47 50 40 60 40C70 40 78 47 78 58V72C78 83 70 92 60 92C50 92 42 83 42 72V58Z" fill="currentColor" />
      <path d="M49 91C49 83 53 78 60 78C67 78 71 83 71 91H49Z" fill="currentColor" />
      <circle cx="54" cy="35" r="2.5" fill="#eef3fb" />
      <circle cx="66" cy="35" r="2.5" fill="#eef3fb" />
      <circle cx="54" cy="35.5" r="1.1" fill="#0c1118" />
      <circle cx="66" cy="35.5" r="1.1" fill="#0c1118" />
      <path d="M60 39L57.5 42.5H62.5L60 39Z" fill="#eef3fb" />
      <path d="M56.5 45C58.5 46.8 61.5 46.8 63.5 45" stroke="#eef3fb" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M50 42L43 40" stroke="#eef3fb" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
      <path d="M70 42L77 40" stroke="#eef3fb" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}
