import React, { useId } from 'react';

interface LogoProps {
  compact?: boolean;
  size?: number;
  className?: string;
}

export const Logo: React.FC<LogoProps> = ({ compact = false, size = 28, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const gradTopS = `sf-s-top-${uid}`;
  const gradTopFold = `sf-s-top-fold-${uid}`;
  const gradBotS = `sf-s-bot-${uid}`;
  const gradBotFold = `sf-s-bot-fold-${uid}`;
  const gradShaft = `sf-shaft-${uid}`;
  const gradTail = `sf-tail-${uid}`;
  const gradNibL = `sf-nib-l-${uid}`;
  const gradNibR = `sf-nib-r-${uid}`;
  const maskRibbon = `sf-mask-ribbon-${uid}`;
  const maskNib = `sf-mask-nib-${uid}`;

  return (
    <div className={`inline-flex items-center gap-2 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id={gradTopS} x1="36" y1="11" x2="17" y2="27" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6345f8" />
            <stop offset="55%" stopColor="#4652f5" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
          <linearGradient id={gradTopFold} x1="17" y1="21" x2="32" y2="31" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2563eb" />
            <stop offset="45%" stopColor="#2d3dc8" />
            <stop offset="100%" stopColor="#1e3a8a" />
          </linearGradient>
          <linearGradient id={gradBotS} x1="28" y1="53" x2="47" y2="37" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="55%" stopColor="#0ea5e9" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
          <linearGradient id={gradBotFold} x1="47" y1="43" x2="32" y2="33" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0ea5e9" />
            <stop offset="45%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
          <linearGradient id={gradShaft} x1="51" y1="13" x2="37" y2="27" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#5b46f6" />
            <stop offset="100%" stopColor="#2563eb" />
          </linearGradient>
          <linearGradient id={gradTail} x1="24" y1="40" x2="13" y2="51" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3b45ea" />
            <stop offset="100%" stopColor="#6345f8" />
          </linearGradient>
          <linearGradient id={gradNibL} x1="0" y1="-13" x2="7" y2="9" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#e2e8f0" />
          </linearGradient>
          <linearGradient id={gradNibR} x1="-7" y1="-13" x2="0" y2="9" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#cbd5e1" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>

          <mask id={maskRibbon} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
            <rect x="0" y="0" width="64" height="64" fill="white" />
            <g transform="translate(31.5 32.5) rotate(225)">
              <path
                d="M-6.4,9.5 L-9.4,2.2 L0,-13.2 L9.4,2.2 L6.4,9.5 Z"
                fill="black"
                stroke="black"
                strokeWidth="3.6"
                strokeLinejoin="round"
              />
            </g>
            <line
              x1="50"
              y1="14"
              x2="38.5"
              y2="25.5"
              stroke="black"
              strokeWidth="12.8"
              strokeLinecap="round"
            />
            <line
              x1="18.2"
              y1="45.8"
              x2="13.5"
              y2="50.5"
              stroke="black"
              strokeWidth="12.8"
              strokeLinecap="round"
            />
          </mask>

          <mask id={maskNib} maskUnits="userSpaceOnUse" x="0" y="0" width="64" height="64">
            <rect x="0" y="0" width="64" height="64" fill="white" />
            <g transform="translate(31.5 32.5) rotate(225)">
              <circle cx="0" cy="-0.5" r="2.1" fill="black" />
              <line x1="0" y1="-0.5" x2="0" y2="-13.6" stroke="black" strokeWidth="1.7" />
            </g>
          </mask>
        </defs>

        {/* S-Ribbon smooth arcs */}
        <g mask={`url(#${maskRibbon})`}>
          <path
            d="M35.5 12 C24 10.5 17 16.5 17 23 C17 29.5 24 31.8 32 32.2"
            stroke={`url(#${gradTopFold})`}
            strokeWidth="9.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M35.5 12 C24 10.5 17 16.5 17 23 C17 24.6 17.6 26 18.7 27.2"
            stroke={`url(#${gradTopS})`}
            strokeWidth="9.2"
            strokeLinecap="round"
            fill="none"
          />

          <path
            d="M28.5 52 C40 53.5 47 47.5 47 41 C47 34.5 40 32.2 32 31.8"
            stroke={`url(#${gradBotFold})`}
            strokeWidth="9.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M28.5 52 C40 53.5 47 47.5 47 41 C47 39.4 46.4 38 45.3 36.8"
            stroke={`url(#${gradBotS})`}
            strokeWidth="9.2"
            strokeLinecap="round"
            fill="none"
          />
        </g>

        {/* Top-right pen barrel & bottom-left handle */}
        <line
          x1="50"
          y1="14"
          x2="38.5"
          y2="25.5"
          stroke={`url(#${gradShaft})`}
          strokeWidth="9.2"
          strokeLinecap="round"
        />
        <line
          x1="18.2"
          y1="45.8"
          x2="13.5"
          y2="50.5"
          stroke={`url(#${gradTail})`}
          strokeWidth="9.2"
          strokeLinecap="round"
        />

        {/* Fountain pen nib wrapped so mask evaluates in root (0..64) space */}
        <g mask={`url(#${maskNib})`}>
          <g transform="translate(31.5 32.5) rotate(225)">
            <path d="M0,8.5 L5.6,8.5 L8.8,2.2 L0,-12.5 Z" fill={`url(#${gradNibL})`} />
            <path d="M0,8.5 L0,-12.5 L-8.8,2.2 L-5.6,8.5 Z" fill={`url(#${gradNibR})`} />
            <path
              d="M-5.6,8.5 L-8.8,2.2 L0,-12.5 L8.8,2.2 L5.6,8.5 Z"
              stroke="#1e293b"
              strokeWidth="0.65"
              strokeOpacity="0.35"
              strokeLinejoin="round"
              fill="none"
            />
          </g>
        </g>
      </svg>
      {!compact && (
        <span className="text-sm font-bold tracking-tight text-[var(--sf-text)]">
          Sketch<span className="text-[var(--sf-accent)]">y</span>
        </span>
      )}
    </div>
  );
};
