import React, { useEffect, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';

export const SplashScreen: React.FC = () => {
  const reducedMotion = useAppStore((s) => s.reducedMotion);
  const [fading, setFading] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const prefersReduced =
      reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    const fadeDelay = prefersReduced ? 120 : 1180;
    const hideDelay = prefersReduced ? 260 : 1500;

    const t1 = window.setTimeout(() => setFading(true), fadeDelay);
    const t2 = window.setTimeout(() => setVisible(false), hideDelay);

    const handleDismiss = () => {
      setFading(true);
      window.setTimeout(() => setVisible(false), 180);
    };
    window.addEventListener('keydown', handleDismiss, { once: true });

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('keydown', handleDismiss);
    };
  }, [reducedMotion]);

  if (!visible) return null;

  return (
    <div
      data-testid="splash-screen"
      role="status"
      aria-label="Loading Sketchy"
      onClick={() => {
        setFading(true);
        window.setTimeout(() => setVisible(false), 200);
      }}
      className={`fixed inset-0 z-[90] flex flex-col items-center justify-center overflow-hidden bg-white transition-opacity duration-300 select-none ${
        fading ? 'pointer-events-none opacity-0' : 'pointer-events-auto opacity-100'
      }`}
    >
      {/* Soft sky-blue halo on clean white canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.14)_0%,rgba(255,255,255,0)_60%)]"
      />

      <div className="relative flex w-full max-w-[min(90vw,380px)] flex-col items-center justify-center overflow-visible px-6 py-8">
        {/* Handwritten sky-blue wordmark revealed left-to-right without clipping ascenders/descenders */}
        <span className="sf-splash-word inline-block bg-gradient-to-r from-sky-500 via-sky-400 to-cyan-500 bg-clip-text px-3 pb-2 text-center text-[clamp(3.2rem,11vw,5.75rem)] leading-[1.18] font-bold tracking-tight whitespace-nowrap text-transparent">
          Sketchy
        </span>

        {/* Sweeping sky-blue flourish drawn beneath the wordmark */}
        <svg
          className="-mt-2 h-7 w-[min(76vw,300px)] overflow-visible text-sky-400"
          viewBox="0 0 320 24"
          aria-hidden="true"
        >
          <path
            className="sf-splash-flourish-path"
            d="M7 18C65 2 104 24 164 13S261 2 313 9"
          />
        </svg>
      </div>
    </div>
  );
};
