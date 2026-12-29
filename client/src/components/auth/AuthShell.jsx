import React from 'react';
import { Lock } from 'lucide-react';

/**
 * Shared rich FinTech background + centered executive single-card form container.
 * Fits cleanly inside a single desktop viewport (zero vertical scroll).
 */
export const AuthShell = ({ maxWidth = 'max-w-[440px]', scrollable = false, compact = false, children }) => {
  return (
    <div
      className={`relative flex-1 w-full flex flex-col items-center px-2.5 sm:px-6 bg-gradient-to-br from-[#DCE4F2] via-[#E8EDF5] to-[#D4DFEF] overflow-x-hidden ${
        scrollable
          ? `h-full overflow-y-auto ${compact ? 'pt-3 pb-6 sm:py-4' : 'py-5 sm:py-8'} justify-start`
          : `h-full ${compact ? 'py-2 sm:py-3' : 'py-2 sm:py-4'} justify-center overflow-hidden`
      }`}
    >
      
      {/* Layer 1: Architectural Coordinate Grid */}
      <div
        className="absolute inset-0 fintech-grid-bg pointer-events-none opacity-85"
        style={{
          maskImage: 'radial-gradient(ellipse 90% 85% at 50% 45%, black 35%, transparent 95%)',
          WebkitMaskImage: 'radial-gradient(ellipse 90% 85% at 50% 45%, black 35%, transparent 95%)',
        }}
      />

      {/* Layer 2: Dot Matrix Outer Accent */}
      <div
        className="absolute inset-0 fintech-dot-matrix pointer-events-none opacity-35"
        style={{
          maskImage: 'radial-gradient(circle at 50% 50%, transparent 30%, black 90%)',
          WebkitMaskImage: 'radial-gradient(circle at 50% 50%, transparent 30%, black 90%)',
        }}
      />

      {/* Layer 3: Soft Multi-Tone Ambient Aurora Glows */}
      <div
        className="absolute -top-24 -left-16 w-[480px] h-[460px] rounded-full pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(37, 99, 235, 0.16) 0%, transparent 70%)',
          filter: 'blur(70px)',
        }}
      />
      <div
        className="absolute -bottom-24 -right-12 w-[520px] h-[460px] rounded-full pointer-events-none"
        style={{
          background: 'radial-gradient(circle, rgba(16, 185, 129, 0.12) 0%, rgba(79, 70, 229, 0.08) 50%, transparent 75%)',
          filter: 'blur(75px)',
        }}
      />

      {/* Layer 4: Subtle Horizon Financial Contour Line */}
      <div className="absolute inset-x-0 bottom-0 h-44 pointer-events-none opacity-70">
        <svg viewBox="0 0 1440 220" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full" preserveAspectRatio="none">
          <defs>
            <linearGradient id="authWaveGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#D4DFEF" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M 0 160 L 140 130 L 280 150 L 420 105 L 580 125 L 740 85 L 900 135 L 1060 75 L 1220 115 L 1360 80 L 1440 105 L 1440 220 L 0 220 Z"
            fill="url(#authWaveGrad)"
          />
          <path
            d="M 0 160 L 140 130 L 280 150 L 420 105 L 580 125 L 740 85 L 900 135 L 1060 75 L 1220 115 L 1360 80 L 1440 105"
            stroke="#2563EB"
            strokeOpacity="0.32"
            strokeWidth="2"
          />
        </svg>
      </div>

      {/* Centered Executive Form Card */}
      <div className={`relative z-10 w-full shrink-0 ${maxWidth} transition-all duration-200 rounded-2xl sm:rounded-3xl overflow-hidden shadow-[0_24px_60px_-15px_rgba(15,23,42,0.16)] border border-white/80 bg-white/95 backdrop-blur-xl`}>
        {/* Crisp FinTech Top Accent Strip */}
        <div className="h-1 w-full bg-gradient-to-r from-navy-950 via-finblue-600 to-emerald-500" />

        <div className={compact ? 'p-3.5 sm:p-5' : 'p-4 sm:p-7'}>
          {children}
        </div>
      </div>

      {/* Subtle Trust Micro-Footer Below Card (Desktop) */}
      <div className={`hidden sm:flex relative z-10 ${compact ? 'mt-2' : 'mt-3'} items-center justify-center gap-1.5 text-center text-[11px] font-medium text-slate-500 px-2`}>
        <Lock className="w-3 h-3 text-finblue-600 shrink-0" />
        <span>Encrypted HttpOnly Session • Informational Discovery Portal</span>
      </div>

    </div>
  );
};
