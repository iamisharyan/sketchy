import React from 'react';

interface LogoProps {
  compact?: boolean;
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({ compact = false, className = '' }) => {
  return (
    <div className={`inline-flex items-center gap-2 select-none ${className}`}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="sf-brand-grad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4f46e5" />
            <stop offset="100%" stopColor="#0ea5e9" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="56" height="56" rx="14" fill="url(#sf-brand-grad)" />
        <path
          d="M18 42 L26 20 L38 24 L46 16 M22 46 H42 C44 46 46 44 46 42 V34"
          stroke="#ffffff"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="46" cy="16" r="3.5" fill="#fbbf24" />
      </svg>
      {!compact && (
        <span className="text-sm font-bold tracking-tight text-[var(--sf-text)]">
          Sketch<span className="text-[var(--sf-accent)]">Forge</span>
        </span>
      )}
    </div>
  );
};
