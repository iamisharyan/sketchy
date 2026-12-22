import React from 'react';

interface IconProps {
  className?: string;
}

export const PencilSketchIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
    <path d="m14.5 5.5 4 4" />
  </svg>
);

export const MechanicalPencilIcon: React.FC<IconProps> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="m18 4 2 2-9.5 9.5-3.5 1 1-3.5L18 4Z" />
    <path d="M7 16.5 3.5 20.5" />
    <path d="M15.5 6.5 19 3" />
    <path d="m13 7 3 3" />
  </svg>
);

export const CharcoalIcon: React.FC<IconProps> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M4 18.5c2.5-3 5-3 7.5 0s5 3 8.5-.5" />
    <path d="M5 13.5c2.5-2.5 5-2.5 7 0s4.5 2.5 7-1" strokeWidth="2.6" strokeOpacity="0.6" />
    <path d="M16 4l4 4-6 6-4-4 6-6Z" />
  </svg>
);

export const ColoredPencilIcon: React.FC<IconProps> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M18 2.5 21.5 6 8.5 19l-5 1.5L5 15.5 18 2.5Z" />
    <path d="M14.5 6 18 9.5" />
    <path d="M5.5 15.5 8.5 18.5" />
  </svg>
);

export const FountainPenIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="m12 19 7-7 3 3-7 7-3-3Z" />
    <path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18l5-5Z" />
    <path d="m2 2 7.586 7.586" />
    <circle cx="11" cy="11" r="2" />
  </svg>
);

export const FinelinerIcon: React.FC<IconProps> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M3 20c3-4 6-4 9 0s6 4 9-1" />
    <path d="M12 4v9" />
    <path d="M10 7h4" />
    <path d="m11 13 1 2 1-2" />
  </svg>
);

export const BrushCalligraphyIcon: React.FC<IconProps> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M9.06 11.9 19.2 2.75a1.5 1.5 0 0 1 2.05 2.05L12.1 14.94" />
    <path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02Z" />
  </svg>
);

export const HighlighterChiselIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="m9 11-6 6v3h9l3-3" />
    <path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" />
  </svg>
);

export const UnderlineMarkerIcon: React.FC<IconProps> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M6 4v6a6 6 0 0 0 12 0V4" />
    <path d="M4 20h16" strokeWidth="2.4" />
  </svg>
);
